import React from 'react';
import { Dictionary } from '../dictionaries';
import { VERB_FORMS, findGap, getAllForms, getVerbExample } from '../sentences';
import { IrregularVerb, Letter, Word } from '../types/vocabulary';
import { GapSentence } from '../utils/gap';
import { LookupWords } from './LookupWords';
import { SpeakButton } from './SpeakButton';

/** The whole sentence, with the new phrase in bold. */
export const Example: React.FC<{ sentence: GapSentence; boldClass?: string }> = ({ sentence: { phrase, parts }, boldClass }) => (
  <>
    {parts.map(({ text, isGap }, index) => {
      const offset = parts.slice(0, index).reduce((length, part) => length + part.text.length, 0);
      const words = <LookupWords key={index} text={text} sentence={phrase} offset={offset} />;
      return isGap ? <strong key={index} className={boldClass}>{words}</strong> : words;
    })}
  </>
);

interface CardProps {
  /** The flags of the word itself, for the hint in "New". */
  flagsRef?: React.RefObject<HTMLSpanElement>;
}

const PhraseCard: React.FC<CardProps & { word: Word }> = ({ word, flagsRef }) => {
  const sentences = (word.phrases ?? []).flatMap(phrase => findGap(phrase, word.english) ?? []);
  const sentence = sentences.find(({ isExact }) => isExact) ?? sentences[0];
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <h2 className="min-w-0 break-words text-[26px] font-bold leading-tight md:text-[32px]">{word.english}</h2>
        <span ref={flagsRef} className="shrink-0">
          <SpeakButton text={word.english} label={`Listen: ${word.english}`} className="-mr-1.5" />
        </span>
      </div>
      {word.british && <p className="text-muted">{word.british.join(', ')} (Br)</p>}
      <p lang="uk" className="mt-1 text-[19px] font-semibold leading-snug">
        {word.ukrainian}
      </p>
      {word.meaning && (
        <p className="mt-4 rounded-2xl bg-accent/10 px-4 py-3 text-[18px] leading-snug">
          <span className="block text-[14px] font-semibold text-muted">It means</span>
          {word.meaning}
        </p>
      )}
      {sentence && (
        <div className="mt-4 flex items-start justify-between gap-2.5">
          <p className="min-w-0 text-[19px] leading-normal [text-wrap:pretty]">
            <Example sentence={sentence} />
          </p>
          <SpeakButton text={sentence.phrase} label="Listen to the sentence" className="-mb-2 -mr-1.5 -mt-[7px]" />
        </div>
      )}
    </>
  );
};

const VerbCard: React.FC<CardProps & { verb: IrregularVerb }> = ({ verb, flagsRef }) => {
  const forms = VERB_FORMS.map(item => ({ ...item, sentence: getVerbExample(verb, item.form) }));
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <h2 lang="uk" className="min-w-0 break-words text-[24px] font-bold leading-tight md:text-[30px]">
          {verb.ukrainian}
        </h2>
        <span ref={flagsRef} className="shrink-0">
          <SpeakButton text={getAllForms(verb)} label="Listen to all three forms" className="-mr-1.5" />
        </span>
      </div>
      <dl className="mt-3 grid gap-3 md:grid-cols-3 md:gap-6">
        {forms.map(({ form, label, sentence }) => (
          <div key={form}>
            <dt className="text-[14px] font-semibold text-muted">{label}</dt>
            <dd>
              <span className="block text-[22px] font-bold leading-tight">{verb[form]}</span>
              {sentence && (
                <span className="mt-1 flex items-start justify-between gap-2">
                  <span className="min-w-0 text-[18px] leading-normal [text-wrap:pretty]">
                    <Example sentence={sentence} />
                  </span>
                  <SpeakButton text={sentence.speech} label={`Listen to the sentence: ${label}`} className="-mb-2 -mr-1.5 -mt-2" />
                </span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
};

const LetterCard: React.FC<{ letter: Letter }> = ({ letter: { english, ukrainian, tip, speech } }) => (
  <>
    <div className="flex items-center justify-between gap-2">
      <h2 className="text-[32px] font-bold leading-tight">{english}</h2>
      <SpeakButton text={speech} label={`Listen: ${english}`} className="-mr-1.5" />
    </div>
    <p lang="uk" className="mt-1 text-[19px] font-semibold leading-snug">
      {ukrainian}
    </p>
    {tip && (
      <p lang="uk" className="mt-2 text-muted">
        {tip}
      </p>
    )}
  </>
);

/** Empty for lists of groups and texts. */
export const findEntry = (dictionary: Dictionary, id: string): { word?: Word; verb?: IrregularVerb; letter?: Letter } => ({
  word: dictionary.mode === 'phrases' || dictionary.mode === 'words' ? dictionary.items.find(item => item.id === id) : undefined,
  verb: dictionary.mode === 'irregular' ? dictionary.items.find(item => item.id === id) : undefined,
  letter: dictionary.mode === 'letters' ? dictionary.items.find(item => item.id === id) : undefined,
});

/** All that the flags of its card read. */
export const getCardTexts = (dictionary: Dictionary, id: string): (string | undefined)[] => {
  const { word, verb } = findEntry(dictionary, id);
  if (verb) return [getAllForms(verb), ...VERB_FORMS.map(({ form }) => getVerbExample(verb, form)?.speech)];
  return word ? [word.english, ...(word.phrases ?? [])] : [];
};

/** Everything about one entry: what it means, an example and the flags. */
export const EntryCard: React.FC<CardProps & { dictionary: Dictionary; id: string }> = ({ dictionary, id, flagsRef }) => {
  const { word, verb, letter } = findEntry(dictionary, id);
  return word ? <PhraseCard word={word} flagsRef={flagsRef} /> : verb ? <VerbCard verb={verb} flagsRef={flagsRef} /> : letter ? <LetterCard letter={letter} /> : null;
};
