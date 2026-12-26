import React from 'react';
import { getVoiceLabel } from '../context/SpeechProvider';
import useSpeech from '../hooks/useSpeech';
import { RECORDED_VOICES } from '../utils/recordings';
import { Flag } from './Flag';
import { Select } from './Select';
import { TryVoiceButton } from './SpeakButton';
import { VoiceHelp } from './VoiceHelp';

export const VoiceSelector: React.FC = () => {
  const { seriousVoices, selectedVoiceURI, setSelectedVoice } = useSpeech();
  const options = [
    ...RECORDED_VOICES.map(({ uri, label }) => ({ value: uri, label })),
    ...seriousVoices.map(voice => ({ value: voice.voiceURI || voice.name, label: getVoiceLabel(voice) })),
  ];

  return (
    <div>
      <label htmlFor="voice" className="mb-2 block text-[17px] font-bold">
        Voice for “Play slowly”
      </label>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <Select
            id="voice"
            value={selectedVoiceURI}
            onChange={setSelectedVoice}
            options={options}
          />
        </div>
        <TryVoiceButton text="This is how your sentences will sound." label="Try the voice" />
      </div>
      <p className="mt-2 text-[15px] text-muted">
        Reads slowly in Listen and Alphabet.
      </p>
      <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[15px]" aria-label="Voices of the flags">
        {RECORDED_VOICES.map(({ uri, label, accent }) => (
          <li key={uri} className="flex items-center gap-2">
            <Flag accent={accent} className="h-5 w-[30px]" />
            {label}
          </li>
        ))}
      </ul>
      <p className="mt-1 text-[15px] text-muted">A tap on a flag always plays its own voice.</p>
      <VoiceHelp />
    </div>
  );
};
