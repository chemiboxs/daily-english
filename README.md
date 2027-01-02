# Daily Lingo

Helps Ukrainian speakers (levels A1–C1) learn the English alphabet, words, phrases, prepositions, irregular verbs, grammar and
easily confused words, read aloud after a voice and type. It runs in the browser, works offline and has no server:
<https://daily-lingo.github.io/>

## Commands

Node 22.12 or newer.

| Command | What it does |
| --- | --- |
| `npm install` | Installs the packages |
| `npm run dev` | Starts the app at <http://localhost:3000> |
| `npm run build` | Checks the types, the word lists, repeats and reviews of new entries, and builds the app into `dist/` |
| `npm run deploy` | Builds the app and publishes it in the repository `daily-lingo/daily-lingo.github.io` |
| `npm run levels` | Compares the levels of words and phrases [with their sources](CONTENT-NOTES.md#levels-and-priority) |
| `npm run voices` | Records new and changed texts for the voices Heart and Emma, checks them and repeats bad ones |
| `npm run voices -- --check` | Counts the recordings that are missing or old; `--show` saves the missing texts as a list |
| `npm run voices -- --level a1,c1 --without shadowing` | Records only [some levels or tiles](VOICE-RECORDINGS.md#only-some-levels-or-tiles) |
| `npm run voices -- --audit` | Looks for faults in finished recordings; `--fix` repairs them |
| `npm run voices -- --repair "word"` | Makes better versions of a bad recording to choose from |
| `npm run voices -- --answers` | Takes the answers of the [review page](VOICE-RECORDINGS.md#review-recordings) |

## Where things are

| Place | Contents |
| --- | --- |
| `src/data/` | Word lists, one JSON file per list |
| `src/topics.ts` | Names, groups and levels of the lists |
| `src/wordTopics.ts`, `src/topicWords.ts` | What words and phrases are about (Topics), and the entries of each topic |
| `src/levels.ts`, `src/progress/level.ts` | The levels, from Start to C1, and how much of each is done |
| `src/sections.ts` | The cards of the home screen |
| `src/modes.ts` | What is different for each kind of list: reviews, search, summary |
| `src/hooks/useApp.ts`, `src/components/AppPage.tsx`, `src/appHeader.ts` | What is open and what leads where, the screen for it, and its title |
| `src/glossary.json` | Meanings shown when a word in a sentence is tapped |
| `src/data/grammar/`, `src/grammar.ts` | Grammar: one JSON file for each topic, their order and exercises |
| `src/wordTypes.ts` | Word types (noun, verb…): the texts and exercises of this page of Grammar |
| `src/typing.ts` | Typing: the keyboard, speed and accuracy |
| `src/progress/` | Learned and known words, reviews, exercises, summary, progress file |
| `src/index.css` | Color themes |
| `src/wordTimes.json` | When each word of a Shadowing text begins, written by `npm run voices` |
| `public/voices/` | Recordings of the voices Heart and Emma |
| `scripts/content/reviewed.json`, `src/utils/contentCheck.ts` | Reviews of new words and expressions, and the check for levels and repeats |
| `scripts/content/levels.mjs`, `src/senses.ts` | Looks up the level of every meaning in published lists (not in Git), and what the app shows of it |
| `scripts/voices/` | The recorder and its checks. `approved.json`: recordings that a person has chosen |

## Good to know

- The way is always the same: home → section → list. The Back button of the phone works too (`src/hooks/usePage.ts`), and closes an open
  panel first (`src/hooks/useBackToClose.ts`). "Continue" opens the exercise used last in that list.
- One look means one thing: a tile is a section, a row is a list or a word, a border can be tapped, a soft card (`read-card`) is only to
  read, and a bar is progress ("done" = learned or known). The steps of a group are text.
- A list has one level (`src/topics.ts`), a grammar topic too (`src/grammar.ts`); every meaning of a word or phrase has its own too (`senses`), which is only shown on its card. The home screen shows the sections of the chosen level.
  A section shows only the lists of this level too, with the same switch above them. Nothing is locked, and the chosen level tapped again is unselected: then everything is shown. After a list or topic of another level, "Back" shows that level, but the chosen one stays. "Continue", Daily mix, reviews and search are the same at every level. The A2 texts of Shadowing are shown at B1 too, but count at A2; B2 has its own. C1 is smaller on purpose, and its words and phrases come from published C1 lists ([sources](CONTENT-NOTES.md#sources-of-c1)).
- A new learner is asked for the level once, in English and Ukrainian. Who began before there were levels gets the level of the last list. "Start" is below A1: the alphabet and the first words.
- The summary shows how much of each level is done (`src/progress/level.ts`). One exercise is, for example, "Write" in one list, "Sort" in one topic or one text of Shadowing. It counts
  the whole list. What is only begun counts in the percentage, not in the number. Known words count as done, and "New" and Typing do not count.
- "Continue" shows the list where something was answered or chosen last, not the one opened last (`src/progress/lastList.ts`).
- Every entry has one of four states (`countStates` in `src/progress/exercises.ts`): **New**, **Learning** (chosen or begun), **Learned**
  (typed) and **Known** ("I know it"). Known ones are never asked and never difficult; a list is finished when all are learned or known.
- Words, phrases, phrasal verbs, idioms and irregular verbs begin with "New": the learner chooses five to learn. The exercises ask only
  those, the last five chosen first, and their bars count only those. The bar of "New" counts the whole list. After new words are chosen every exercise starts a new round. Daily
  mix asks only what was begun.
- "Again" is one more round of a finished exercise and never clears its bar. "Learn it after all" puts a known word among the chosen ones.
- "Later" puts an entry after all the others and leaves no mark. A group keeps its finished steps. "Practice again" changes neither the learned words nor review dates.
- The menu in "Write" hides the answer, shows it, or leaves only the sound. The choice is kept for all lists; reviews and Daily mix always have the gap.
  With the answer shown nothing counts, neither right nor wrong, and every chosen word is asked once (`copied` in `src/progress/exercises.ts`).
- A word is learned when it is typed, but not if the sentence shows the answer. "Pairs", "Baskets", "Listen" and "Make a sentence" type nothing, so they mark nothing. A
  sentence is built only if it has one clear order (`src/utils/wordOrder.ts`). Words without one are left out of "Make a sentence" (`FITS` in `src/games.ts`).
- An answer counts as soon as it is given, even if the learner leaves without "Next" (`src/progress/pending.ts`).
- The alphabet has "New" and "Listen". A letter is learned when it was heard and picked, and it does not come back for review. It can be typed too.
  Which letters are offered together: `CONFUSED` in `src/listening.ts`.
- Irregular verbs have "Choose" before "Write": the past and the third form are tapped (`src/verbChoice.ts`). Verbs like "put, put, put" are left out.
- Natural English has expressions with a tone and a simpler way to say the same. They are practiced like other phrases; the filter shows the lists of one tone.
- Search is one page (`src/components/SearchScreen.tsx`), and the button in the header is the only way to it. A switch shows one of two lists. "Words and phrases" has filters (`src/searchFilters.ts`): level, section, word type, topic and progress.
  One of the chosen values of each filter must fit, and every choice shows how many entries it leaves. The level and the word type are those of one meaning (`senses`), and only the entries of "Words" have a word type. Without a filter the list has everything, also words that only stand in sentences. Typing then also finds topics, lists, Grammar and sentences.
  "Topics" has all topics with their progress. After a result was followed, "Back" leads to the same search, and from there to the page where it was opened.
- A topic collects the words and phrases of all sections by what they are about (`topics` of an entry). The level is the one of their list, and progress stays in the lists:
  a topic only shows it. "Practice" asks up to ten that were chosen or learned, like "Practice again", and marks nothing as learned. "Back" from a list opened there leads to the topic.
- Word types is a page at the top of Grammar at every level, and a word type on a card leads to it. Its sentences must already stand in `src/data`, so it needs no recordings.
- Grammar explains rules, from articles to "If I had known". The topics and their levels are in `src/grammar.ts`. Each topic has a tab with the explanation and four or five of the exercises (Sort, Choose, Change,
  Find, Fix it, Story), each with an easy, a medium and a hard step. A topic has only the exercises that fit it: articles have Find (which word is missing?)
  instead of Change and Fix it. All steps are open. A task that was wrong comes up again in the same round, and the end of a step repeats the rules that were
  missed. Topics are no lists, so they mark no words (`src/progress/grammar.ts`). What is learned word by word stays outside, like irregular verbs and prepositions: a topic links to it.
- Mixed practice, above the topics, asks ten questions from Choose and Fix it, only from finished steps, and names the topic after the answer. It opens
  when two topics have a finished step of Choose. A rule that was missed comes first in the next round. It counts as no step (`src/progress/mixedGrammar.ts`).
- Shadowing has parts of a book and, at B2, modern texts of our own, each in two versions (easier and original), and three rounds: Listen without the text, Follow with
  every word highlighted, Read without the voice at the same speed. A text is learned after all three, in either version, and does not
  come back for review. The player is `src/hooks/useTextPlayer.ts`. In Read the learner can record themselves and compare each sentence with the voice:
  the recording stays in the memory of the page and is never saved or sent (`src/hooks/useVoiceRecorder.ts`).
- Typing uses the texts of Shadowing and is shown at every level, but only on a computer (`hasKeyboard` in `src/typing.ts`). The text goes on only after the right
  key, and the colors show the finger for each key. The clock stops after five seconds without a key. The best speed of each text and version is kept,
  if at least 90% was right at once, and an unfinished text goes on after its last whole sentence (`src/progress/typing.ts`).
  Letters that were often wrong in the last five texts are practiced for a minute with words of the texts (`src/trickyKeys.ts`). It marks nothing as learned.
- "Listen" offers words that sound alike from all the lists of Words, rather those of the same and earlier lists (`src/listening.ts`). Words that sound the same are listed there and
  never offered together: add new ones, like "sea" and "see".
- Daily mix has up to ten questions from everything that was begun, five entries at least (`src/progress/mix.ts`). Typed answers count as a review if the word is due;
  tapped ones change neither the learned words nor their review dates.
- Unfinished games, steps and the task on the screen are kept too, so another tab and back changes nothing (`src/progress/savedRound.ts`), and an unfinished Daily mix until the end of the day.
- Progress is kept only in the browser (`localStorage`). To keep it safe or move it: Settings → Progress file. The home screen reminds of it
  when 20 or more learned words are in no file and the last file is two weeks old. After the first answer the browser is asked not to delete the data.
- A learned word comes back for review after 1, 3, 7, 16, 35, 75 and 150 days, 20 at once: first those that were wrong the last time, then the longest waiting. After them the learner can take 20 more on the same day. A word that was wrong stays in today's
  review until it is right, even if the learner leaves.
- "Tricky words" collects entries whose answer had to be shown, or that were wrong in a review. One leaves after right answers on two other days. When all
  were right today, one more round can be taken, which brings no word closer to leaving.
- A wrong answer gets a short reason where there is one (`src/mistakes.ts`). It never says the answer.
- "Practice these again" in the summary drops an entry after a right answer at once; a corrected mistake is not enough.
- A search result opens its list at the found word: a new word is the first card of "New", any other is shown in the word list.
- Every exercise has its own progress (`src/progress/exercises.ts`), shown as a bar under its name. Words that are known are left out.
- Below the levels, the summary shows the same numbers for today, this week and last week (`src/progress/history.ts`). Every exercise counts, but not
  Alphabet, Grammar and Typing: they are extras, only their time is mentioned, and they are not in "Continue", Daily mix or reviews. The summary is not part of the progress file, and "Reset progress" does not
  clear it. Pauses longer than a minute are not counted as time.
- "Reset progress" clears one list, a section or all progress. "All progress" also clears today's review and "Continue". The settings stay (`src/components/ResetDialog.tsx`).
- To clear the summary, open the app with `?clear-summary` at the end of the address. The first time it asks
  to choose a PIN. A forgotten PIN is the `localStorage` entry `english-learner-app:summaryPin`: delete it to choose again.

## More

- [CONTENT-NOTES.md](CONTENT-NOTES.md): how to add or change words and sentences
- [VOICE-RECORDINGS.md](VOICE-RECORDINGS.md): how to record new or changed texts and correct a recording

Voices: Kokoro-82M (Apache 2.0). Recordings are checked with wav2vec2 (Apache 2.0), Whisper (MIT) and Telegram's TinyASR (GPL-3.0), which are not part of the app. "More in English": Simple English Wiktionary (CC BY-SA).
