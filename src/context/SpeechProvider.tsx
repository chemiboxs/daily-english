import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Accent, DEFAULT_VOICE, RecordedVoice, getRecordedVoice, loadRecording } from '../utils/recordings';
import { stopSound } from '../utils/sounds';
import { readStorage, removeStorage, writeStorage } from '../utils/storage';

type SpeakOptions = {
  lang?: string;
  rate?: number;
  /** Reads this text instead of the voice chosen in Settings. */
  voice?: RecordedVoice;
  /** For "Play slowly": three quarters of the usual speed. */
  isSlow?: boolean;
  /** Called when the text was read to the end, not when it was stopped. */
  onHeard?: () => void;
};
const STORAGE_KEY = 'speech.selectedVoiceURI';
const SLOW = 0.75;

/** Chrome on Android writes "en_US" instead of "en-US". */
const getLang = (v: SpeechSynthesisVoice): string => (v.lang || '').toLowerCase().replace('_', '-');

function isEnglishVoiceCandidate(v: SpeechSynthesisVoice) {
  const lang = (v.lang || '').toLowerCase();
  const name = (v.name || '').toLowerCase();
  if (lang.startsWith('en')) return true;
  // Some environments omit lang, infer from name tokens
  return ['english','en-us','en-gb','alex','samantha','daniel','siri'].some(t => name.includes(t));
}

// WHITELIST: only keep voices containing these tokens (case-insensitive)
const WHITELIST_TOKENS = [
  'google us english',
  'google uk english',
  'samantha',
];

// Natural Apple voices. They are listed only after they have been downloaded in the settings of the Mac
const NATURAL_APPLE_VOICE = /^(ava|evan|jamie|serena)\b/i;

// Android lists accents instead of voices; the phone decides which voice reads them
const isAndroid = typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent);
const ANDROID_ACCENTS: Record<string, string> = { 'en-us': 'American', 'en-gb': 'British' };

/** Name of a voice in Settings. */
export const getVoiceLabel = (v: SpeechSynthesisVoice): string => {
  const accent = ANDROID_ACCENTS[getLang(v)];
  return isAndroid && accent ? `${accent} (${v.name})` : `${v.name} (${v.lang})`;
};

function isWhitelistedVoice(v: SpeechSynthesisVoice) {
  if (NATURAL_APPLE_VOICE.test(v.name || '') || (isAndroid && getLang(v) in ANDROID_ACCENTS)) return true;
  const name = (v.name || '').toLowerCase();
  const uri = (v.voiceURI || '').toLowerCase();
  return WHITELIST_TOKENS.some(token => name.includes(token) || uri.includes(token));
}

function isSeriousEnglishVoice(v: SpeechSynthesisVoice) {
  // English-like and on the explicit whitelist
  return isEnglishVoiceCandidate(v) && isWhitelistedVoice(v);
}

function scoreVoice(v: SpeechSynthesisVoice, preferredLang?: string) {
  let score = 0;
  const name = (v.name || '').toLowerCase();
  const uri = (v.voiceURI || '').toLowerCase();
  const lang = getLang(v);
  if (preferredLang && lang.startsWith(preferredLang.toLowerCase())) score += 120;
  if (!preferredLang && lang.startsWith('en')) score += 60;
  if (uri.includes('com.apple') || name.includes('apple')) score += 50;
  if (name.includes('neural') || name.includes('enhanced') || name.includes('premium')) score += 80;
  if (['alex','samantha','siri'].some(n => name.includes(n))) score += 70;
  // @ts-ignore
  if ((v as any).default) score += 10;
  return score;
}

type SpeechState = {
  seriousVoices: SpeechSynthesisVoice[];     // english & whitelisted
  /** False if the device has no English voice and no recorded one is chosen. */
  canSpeak: boolean;
  /** The text that is being read, so that its button can show "Stop". */
  speakingText: string | null;
  /** The accent it is read with, so that the right flag shows "Stop". */
  speakingAccent: Accent;
  selectedVoiceURI: string;
  setSelectedVoice: (uri: string) => void;
  speak: (text: string, opts?: SpeakOptions) => void;
  cancel: () => void;
};

const SpeechContext = createContext<SpeechState | undefined>(undefined);

export const SpeechProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const utterRef = useRef<SpeechSynthesisUtterance | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  /** Changes with every sound, so that a recording that loads too late is not played. */
  const turnRef = useRef(0);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [speakingText, setSpeakingText] = useState<string | null>(null);
  const [speakingAccent, setSpeakingAccent] = useState<Accent>('us');
  // An empty value was saved by the earlier choice "Automatic"
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string>(() => readStorage(STORAGE_KEY) || DEFAULT_VOICE);

  // load voices
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    const update = () => {
      const v = synth.getVoices() || [];
      setVoices(v);
    };
    update();
    synth.addEventListener('voiceschanged', update);
    return () => synth.removeEventListener('voiceschanged', update);
  }, []);

  const getVoiceByURI = (uri?: string) => {
    if (!uri) return undefined;
    const u = uri.toLowerCase();
    return voices.find(v => (v.voiceURI || '').toLowerCase() === u || (v.name || '').toLowerCase() === u);
  };

  // Pure function: pick best voice from current voices (no state updates)
  const pickBestVoice = (preferredLang?: string) => {
    const all = voices.length ? voices : (typeof window !== 'undefined' ? window.speechSynthesis.getVoices() : []);
    if (!all || all.length === 0) return undefined;

    // Build english-like list
    const englishAll = all.filter(isEnglishVoiceCandidate);
    // Build whitelist candidates (only whitelisted English voices)
    const whitelisted = englishAll.filter(isWhitelistedVoice);

    // Whitelisted voices first; without them any English voice
    const candidates = whitelisted.length > 0 ? whitelisted : (englishAll.length > 0 ? englishAll : all);

    // optional additional filtering by preferredLang
    let shortlist = candidates;
    if (preferredLang) {
      const pref = preferredLang.toLowerCase();
      const matched = candidates.filter(v => getLang(v).startsWith(pref));
      if (matched.length > 0) shortlist = matched;
    }

    const scored = shortlist.map(v => ({ v, score: scoreVoice(v, preferredLang) }));
    scored.sort((a, b) => b.score - a.score);

    return scored[0]?.v;
  };

  const setSelectedVoice = (uri: string) => {
    if (!getRecordedVoice(uri)) {
      const v = getVoiceByURI(uri);
      if (!v || !isSeriousEnglishVoice(v)) {
        console.warn('[SpeechProvider] attempted to set invalid/non-serious voice - ignored', uri);
        return;
      }
    }
    setSelectedVoiceURI(uri);
    writeStorage(STORAGE_KEY, uri);
  };

  const cancel = () => {
    turnRef.current++;
    audioRef.current?.pause();
    try {
      if (utterRef.current) {
        utterRef.current.onend = null;
        utterRef.current.onerror = null;
      }
    } catch {}
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    utterRef.current = null;
    setSpeakingText(null);
  };

  // A sound that was cut off by a closed laptop would go on when it is opened again
  useEffect(() => {
    const handle = () => {
      if (document.visibilityState === 'hidden') cancel();
    };
    document.addEventListener('visibilitychange', handle);
    return () => document.removeEventListener('visibilitychange', handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Without a recording (a new sentence, or no internet) a voice of the device reads the text. */
  const playRecording = async (text: string, voice: RecordedVoice, opts: SpeakOptions) => {
    cancel();
    const turn = turnRef.current;
    const isCurrent = () => turn === turnRef.current;
    setSpeakingText(text);
    setSpeakingAccent(voice.accent);
    let url = '';
    const finish = () => {
      URL.revokeObjectURL(url);
      if (!isCurrent()) return;
      setSpeakingText(null);
    };
    try {
      const recording = await loadRecording(text, voice);
      if (!isCurrent()) return;
      url = URL.createObjectURL(recording);
      const audio = (audioRef.current ??= new Audio());
      audio.onended = () => {
        if (isCurrent()) opts.onHeard?.();
        finish();
      };
      audio.src = url;
      // A new address sets the speed back to the default
      audio.playbackRate = opts.isSlow ? SLOW : 1;
      await audio.play();
    } catch {
      const wasCurrent = isCurrent();
      finish();
      if (wasCurrent) speakWithDevice(text, opts);
    }
  };

  const speak = (text: string, opts: SpeakOptions = {}) => {
    if (!text || !text.trim()) return;
    stopSound();
    const recorded = opts.voice ?? getRecordedVoice(selectedVoiceURI);
    if (recorded) void playRecording(text, recorded, opts);
    else speakWithDevice(text, opts);
  };

  const speakWithDevice = (text: string, opts: SpeakOptions) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    cancel();
    const u = new SpeechSynthesisUtterance(text);
    utterRef.current = u;
    u.rate = (opts.rate ?? 1) * (opts.isSlow ? SLOW : 1);
    const lang = opts.voice ? (opts.voice.accent === 'uk' ? 'en-GB' : 'en-US') : opts.lang;
    if (lang) u.lang = lang;

    const userVoice = selectedVoiceURI && !opts.voice ? getVoiceByURI(selectedVoiceURI) : undefined;
    const best = pickBestVoice(lang);
    // Without a chosen British voice the UK flag would sound American. Daniel is on every Mac and iPhone
    const isWrongAccent = opts.voice?.accent === 'uk' && !(best && getLang(best).startsWith('en-gb'));
    const british = isWrongAccent ? voices.find(v => getLang(v) === 'en-gb' && /^daniel\b/i.test(v.name)) : undefined;
    const chosen = userVoice || british || best;
    if (chosen) u.voice = chosen;

    u.onend = () => { opts.onHeard?.(); setSpeakingText(null); utterRef.current = null; };
    u.onerror = () => { setSpeakingText(null); utterRef.current = null; };
    try {
      window.speechSynthesis.speak(u);
      setSpeakingText(text);
      setSpeakingAccent(opts.voice?.accent ?? (chosen && getLang(chosen).startsWith('en-gb') ? 'uk' : 'us'));
    } catch (err) {
      console.warn('[SpeechProvider] speak error', err);
      utterRef.current = null;
    }
  };

  // Check the stored voice when voices change
  useEffect(() => {
    if (!voices || voices.length === 0 || getRecordedVoice(selectedVoiceURI)) return;

    // The chosen voice of the device is not there any more, or is filtered out
    const persisted = getVoiceByURI(selectedVoiceURI);
    if (!persisted || !isSeriousEnglishVoice(persisted)) {
      removeStorage(STORAGE_KEY);
      setSelectedVoiceURI(DEFAULT_VOICE);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voices]);

  const englishVoices = voices.filter(isEnglishVoiceCandidate);
  const seriousVoices = englishVoices.filter(isSeriousEnglishVoice);

  const value: SpeechState = {
    seriousVoices,
    canSpeak: englishVoices.length > 0 || getRecordedVoice(selectedVoiceURI) !== undefined,
    speakingText,
    speakingAccent,
    selectedVoiceURI,
    setSelectedVoice,
    speak,
    cancel,
  };

  return <SpeechContext.Provider value={value}>{children}</SpeechContext.Provider>;
};

export function useSpeechContext() {
  const ctx = useContext(SpeechContext);
  if (!ctx) throw new Error('useSpeechContext must be used inside SpeechProvider');
  return ctx;
}
