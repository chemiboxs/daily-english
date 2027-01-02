import React from 'react';
import { LevelChoice, StudyLevel } from '../levels';

/** Also in Ukrainian, because a beginner cannot read the English text. */
const CHOICES: { level: StudyLevel; about: string; ukrainian: string; example: string }[] = [
  { level: 'Start', about: 'I am starting from zero: letters and first words', ukrainian: 'Починаю з нуля: літери та перші слова', example: 'hello, mother, red, one' },
  { level: 'A1', about: 'I know the letters and simple words', ukrainian: 'Знаю літери та прості слова', example: 'I have an apple.' },
  { level: 'A2', about: 'I can talk about myself in a simple way: family, work, my day', ukrainian: 'Можу просто розповісти про себе: сім’я, робота, мій день', example: 'We watched a movie last night.' },
  { level: 'B1', about: 'I can keep up a conversation on familiar topics', ukrainian: 'Можу підтримати розмову на знайомі теми', example: 'The train had left before we came.' },
  { level: 'B2', about: 'I can talk freely about almost anything, and I want to sound more natural', ukrainian: 'Можу вільно говорити майже про все й хочу звучати природніше', example: 'If I had known, I would have called you.' },
  { level: 'C1', about: 'I speak with ease, and I want to be exact: fine differences, tone, formal texts', ukrainian: 'Говорю без зусиль і хочу точності: відтінки значень, тон, офіційні тексти', example: 'Not only did she call, she apologized.' },
];

/** Shown once, before the home screen of a new learner. "Skip" shows all levels. */
export const LevelQuestion: React.FC<{ onChoose: (level: LevelChoice) => void }> = ({ onChoose }) => (
  <main className="mx-auto max-w-[720px] px-5 pb-8 pt-5 md:px-7 md:pt-8">
    <h2 className="text-[24px] font-bold leading-tight">What is your level of English?</h2>
    <p lang="uk" className="mb-4 mt-1 text-[15px] text-muted">
      Який у вас рівень англійської?
    </p>
    <button
      type="button"
      onClick={() => onChoose('All')}
      className="mb-3 w-full rounded-2xl border-2 border-line bg-line px-4 py-3 text-left hover:border-accent"
    >
      <span className="block text-[18px] font-bold leading-tight">Skip</span>
      <span className="mt-1 block text-[17px] leading-snug">I am not sure. Show me all levels</span>
      <span lang="uk" className="mt-0.5 block text-[15px] leading-snug">
        Не знаю. Показати всі рівні
      </span>
    </button>
    <div className="grid auto-rows-fr gap-3">
      {CHOICES.map(({ level, about, ukrainian, example }) => (
        <button
          key={level}
          type="button"
          onClick={() => onChoose(level)}
          className="flex flex-col justify-center rounded-2xl border-2 border-line bg-surface px-4 py-3 text-left hover:border-accent"
        >
          <span className="block text-[18px] font-bold leading-tight text-accent">{level}</span>
          <span className="mt-1 block text-[17px] leading-snug">{about}</span>
          <span lang="uk" className="mt-0.5 block text-[15px] leading-snug text-muted">
            {ukrainian}
          </span>
          <span className="mt-1.5 block text-[15px] italic leading-snug">“{example}”</span>
        </button>
      ))}
    </div>
    <p className="mt-4 text-[17px] leading-snug">You can change the level at any time on the home screen.</p>
    <p lang="uk" className="mt-0.5 text-[15px] text-muted">
      Рівень можна змінити будь-коли на головному екрані.
    </p>
  </main>
);
