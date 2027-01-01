# Words and sentences

How to change the lists in `src/data`. `npm run build` stops if a file is broken.

## Rules

- American spelling is the main one. British words go into `british`: they are accepted and shown with "(Br)".
- Other right answers go into `alternatives`. Two entries must not need the same answer for the same prompt.
- Ukrainian prompts start with a lowercase letter, except names. Different meanings are separated with ";". If a prompt
  fits several words, add a hint: "північ (час доби)".
- Add only what people really say and need today: nothing bookish, outdated or stiff. A shorter list is better than a filler word.
- Before adding, search all lists for the same word, another spelling and another expression with the same meaning ("You can say that again" =
  "I couldn't agree more"). `alternatives`, `british`, Word Traps and Everyday talk count too.
- Every new entry of words, phrases and Everyday talk needs a line in `scripts/content/reviewed.json`, or the build stops (`src/utils/contentCheck.ts`):
  - `value`: Practical Value from 1 to 10, an opinion. Think of today's conversations, messages and films, the level and natural examples. Below 7 stays out.
  - `popularity`: "unverified", or the name of the source. Never invent a number.
  - `near`: similar entries, and why both stay. The build finds the same spelling, the same accepted answer and the same Ukrainian meaning. It can't
    find similar English meanings ("piece of cake" = "very easy"): compare those yourself.
  - The same spelling with another meaning ("make up", "makeup") goes into `allowed`.
- Slang only if it has lasted ("gonna", "hang out"), nothing vulgar. `meaning` or `tip` says if it is only for friends.
- Grammar needs conversations too, not only rules: one story of each level should be a dialogue. Conditionals, passive, reported speech and the B2 topics have them; many other topics not yet.
- A list has at most about 50 words or 25 phrases. Example sentences are short and suit the level of the list (`src/topics.ts`).
- No Ukrainian cities or first names in new English sentences: use London, Paris, Rome, Tom, Emma, Jack, Anna. No other city whose name the
  voices say badly either: try a new one with `npm run voices -- --say "…"` first. The older sentences with Kyiv and Lviv stay.
- No smoking, alcohol, gambling or drugs in the examples.
- In Word Traps (`mix-ups`), a sentence contains its word exactly once, and no other word of the group fits there.
- In "Everyday talk" (`talk-*.json`), every reply contains its expression exactly once. Only one reply fits the situation
  in `choice`. The first conversation is for "Look", the second for "Sentence" (with a translation), the others for "Write".
- In prepositions (`prepositions-1.json`), a sentence contains its preposition exactly once, and no other one of the group
  fits there. The first sentence is for "Look"; at least three more are needed. `facts` are true or false statements in correct
  English, never wrong grammar; a false one has `right`. `short` is for the baskets, with "_" for the preposition: "_ Friday".
  Leave it out if several prepositions fit ("_ the door").
- In the alphabet (`alphabet-1.json`), `ukrainian` is the name of the letter in Ukrainian letters and `tip` says what it is mixed
  up with. The voice says `english`, and its sounds are corrected in `scripts/voices/pronunciation.mjs`.
- In Shadowing (`shadowing-1.json`, one text per file), `original` is word for word as in the book and `easy` tells the same in A2–B1
  English, each about 100 words. Each piece is one sentence, or half of a very long one. Read the pieces of `original` one after another before recording:
  a cut can match the book word for word and still not read on ("Bristol. we'll have"). Ten texts had to be completed, which cost 62 more recordings. The book must be out of
  copyright, see [Books and copyright](#books-and-copyright). An `id` is used only once in all texts.
  The B2 group "Modern life" (`shadowing-91.json` and on) has our own texts in different styles: article, opinion, review, letter, interview, podcast, story. There `original` is B2 English,
  nothing is copied, and the people are invented. They have no `source`: the app shows "Written for Daily Lingo".
  What they say about the real world needs a source. Checked on 1 January 2027:
  - 92, four-day week: [University of Cambridge](https://www.cam.ac.uk/stories/fourdayweek) on the British trial of 2022 (less tired, fewer sick days, fewer people leaving, 56 of 61 companies going on);
    the growing number in Britain: [Fortune](https://fortune.com/2026/12/20/four-day-work-week-did-it-last/) (200 employers with the label in January 2025, 253 in January 2026; read only in search results). In Ireland it fell, so the text names Britain.
  - 95, birds: [higher](https://www.sciencenews.org/article/city-song-birds-sing-higher-near-urban-traffic) (great tits in Leiden) and [louder](https://www.iol.co.za/news/world/city-birds-forced-to-turn-up-the-volume-211728) (nightingales in Berlin), both read only in search results.
    Noise, sleep and the heart: [European Environment Agency](https://www.eea.europa.eu/en/european-zero-pollution-dashboards/indicators/the-health-effects-of-transport-noise-and-implications-for-future-health-risk-assessments-signal).
    Slower cars and quieter surfaces: [Swiss environment office](https://www.bafu.admin.ch/en/speed-reductions). Quiet areas: [EEA guide](https://www.eea.europa.eu/publications/good-practice-guide-on-quiet-areas/download).
    Trees were left out: no source showed that they make a street quieter.
- In grammar (`grammar/`, one file for each topic, format in `src/types/grammar.ts`), every task names its `rule`: one short sentence that is shown after the answer.
  Only one answer may fit, so add a word like "now" or "every day" if two tenses would. With articles, check that neither "a" nor "the" fits too. If no word is needed, the answer is "nothing". An answer never begins with a part of a word: "am having", not "'m having", which was shown as "I 'm having". Every right answer stands in `to`, `right` or `answers`, the best one first.
  Change also has `start` ("Begin with the underlined words", for the passive), `imagine` ("if I had"), `report` (reported speech) and `join` (one sentence from two).
  In Fix it, `wrong` covers all the words of the mistake if it can be corrected in two ways: "didn't listening" becomes "weren't listening" or "didn't listen".
  Wrong sentences stand only in `fix`, `find` and `mistakes`, are marked as wrong and never recorded. The build checks the files (`src/utils/grammarSchema.ts`).
- `meaning` is shown when a phrase is met. Every idiom (lists 3–6 and 9–12) and every form of "Relaxed speech" (list 8) has one. It is not read aloud, so it needs no recording.
- `meaning` together with `wrongMeanings` adds the question "What does it mean?" to the review of a phrase after 3 days. Use easy
  words. Wrong meanings are what the phrase could mean word for word, and none of them may be partly right.

## Books and copyright

A book must be free in both the USA (published more than 95 years ago) and the UK (the author died more than 70 years ago). Checked in
December 2026; this is not legal advice.

| Author | Died | Text |
| --- | --- | --- |
| L. Frank Baum | 1919 | *The Wonderful Wizard of Oz* (1900), [55](https://www.gutenberg.org/ebooks/55), used |
| Lewis Carroll | 1898 | *Alice’s Adventures in Wonderland* (1865), [11](https://www.gutenberg.org/ebooks/11), used |
| Kenneth Grahame | 1932 | *The Wind in the Willows* (1908), [289](https://www.gutenberg.org/ebooks/289), used |
| H. G. Wells | 1946 | *The Time Machine* (1895), [35](https://www.gutenberg.org/ebooks/35), not published before 2 January 2027, see below |
| J. M. Barrie | 1937 | *Peter and Wendy* (1911), the novel about Peter Pan, [16](https://www.gutenberg.org/ebooks/16), not published. See the royalty below |
| Joseph Jacobs | 1916 | *English Fairy Tales* (1890), [7439](https://www.gutenberg.org/ebooks/7439), The Three Little Pigs and Jack and the Beanstalk used. Other people wrote down some of the other tales |
| Mark Twain | 1910 | *The Adventures of Tom Sawyer* (1876), [74](https://www.gutenberg.org/ebooks/74), used. Left out: racist words, pipes and the murder |
| Frances Hodgson Burnett | 1924 | *The Secret Garden* (1911), [113](https://www.gutenberg.org/ebooks/113), used. Left out: the Yorkshire dialect and the racist words about India |
| Robert Louis Stevenson | 1894 | *Treasure Island* (1883), [120](https://www.gutenberg.org/ebooks/120), used. Left out: rum, killings and the sailors' slang |
| Edgar Allan Poe | 1849 | Works in five volumes, [2147](https://www.gutenberg.org/ebooks/2147)–[2151](https://www.gutenberg.org/ebooks/2151), not used yet |

- Take only the author's own text. Introductions, notes, pictures, translations and retellings have their own copyright. The easier
  version and the Ukrainian titles are our own: do not copy them from a published book.
- The texts come from Project Gutenberg. Its [license](https://www.gutenberg.org/policy/license.html) lets anyone use a free text if the
  name "Project Gutenberg" is removed, so the app shows only the author, the title and the year.
- *The Wind in the Willows* has no special right like *Peter Pan*. Grahame left his royalties to Oxford University, but its old perpetual
  copyright covers only what it already had in 1911 ([law](https://www.legislation.gov.uk/ukpga/Geo5/1-2/46/section/33/enacted)). Don't use
  E. H. Shepard's pictures: he died in 1976.
- *The Time Machine* is free in Spain only from 1 January 2027 (80 years there for authors who died before 7 December 1987). Until
  2 January its 10 texts are in `src/withheld`, like *Peter Pan*'s. Then move only its parts out, as described at the end of the next point, and
  remove "Time Traveller" from `MARKS` in `scripts/withheld.mjs`, or the build stops.
- *Peter Pan* is out of copyright, but in the UK Great Ormond Street Hospital's charity has a right to a royalty for the play and its
  adaptations, also when a "substantial part" is put online ([law](https://www.legislation.gov.uk/ukpga/1988/48/schedule/6)). The charity
  [says](https://neverlandofficial.com/discover/peter-pan-copyright/) that this includes the novel, publications and audiobooks. Whether it
  covers 1,200 words in a free app is not clear, so get its answer (Neverland@theblairpartnership.com) before publishing the book.
  Outside the UK this right does not exist. Until then its texts are only in
  `src/withheld` on one computer: Git ignores the folder and its recordings, builds leave them out, and `npm run deploy` stops if any are in
  `dist` (`scripts/withheld.mjs`). A build deletes them from its output folder, and stops if `dist/voices` is a link
  to other recordings, because the originals would be deleted. To publish it: move the files to `src/data`, their contents to the files with the same names, and the
  `/public/voices/` lines out of `.git/info/exclude`.

### Free books to add next

Sixteen that people know, the best for the app first. A book must be **well known** (Wikipedia has it in at least 35 languages, counted in December 2026),
have scenes that suit the [rules](#rules), and be free in the USA (published before 1931), the UK, the EU and Ukraine (the author died more
than 70 years ago, and before 1945, because Spain has 80 years). All were written in English, so no translator has rights. No special right
like the one for *Peter Pan* is known. When one is used, move it to the table above.

| Book | Author, died | Text | Level | Languages | Good to know |
| --- | --- | --- | --- | --- | --- |
| *Through the Looking-Glass* (1871) | Lewis Carroll, 1898 | [12](https://www.gutenberg.org/ebooks/12) | B2 | 52 | The next book after *Alice*. Leave out the poems with invented words |
| *The Jungle Book* (1894) | Rudyard Kipling, 1936 | [236](https://www.gutenberg.org/ebooks/236) | B2 | 62 | Mowgli. Has old words like "thee" and "thou" |
| *Black Beauty* (1877) | Anna Sewell, 1878 | [271](https://www.gutenberg.org/ebooks/271) | B1–B2 | 36 | Simple words, longer sentences |
| *Little Women* (1868) | Louisa May Alcott, 1888 | [514](https://www.gutenberg.org/ebooks/514) | B2 | 46 | Family talk, longer sentences |
| *The Call of the Wild* (1903) | Jack London, 1916 | [215](https://www.gutenberg.org/ebooks/215) | C1 | 48 | About a dog. Leave out the cruel parts |
| *White Fang* (1906) | Jack London, 1916 | [910](https://www.gutenberg.org/ebooks/910) | C1 | 42 | About a wolf. Leave out the cruel parts |
| *A Christmas Carol* (1843) | Charles Dickens, 1870 | [46](https://www.gutenberg.org/ebooks/46) | C1 | 64 | Short. Has old words |
| *Robinson Crusoe* (1719) | Daniel Defoe, 1731 | [521](https://www.gutenberg.org/ebooks/521) | C2 | 87 | Life on the island. Very long old sentences. Leave out the parts about slaves |
| *Gulliver's Travels* (1726) | Jonathan Swift, 1745 | [829](https://www.gutenberg.org/ebooks/829) | C2 | 75 | Lilliput. Very long old sentences |
| *The Prince and the Pauper* (1881) | Mark Twain, 1910 | [1837](https://www.gutenberg.org/ebooks/1837) | C1 | 38 | Two boys change places. The talk is in old English |
| *Oliver Twist* (1838) | Charles Dickens, 1870 | [730](https://www.gutenberg.org/ebooks/730) | C1 | 74 | "Please, sir, I want some more." Long sentences |
| *Frankenstein* (1818) | Mary Shelley, 1851 | [84](https://www.gutenberg.org/ebooks/84) | C1 | 76 | Serious, rare words |
| *Jane Eyre* (1847) | Charlotte Brontë, 1855 | [1260](https://www.gutenberg.org/ebooks/1260) | C1 | 62 | The childhood chapters are the easiest |
| *Pride and Prejudice* (1813) | Jane Austen, 1817 | [1342](https://www.gutenberg.org/ebooks/1342) | C1 | 77 | Good dialogue, formal English |
| *Great Expectations* (1861) | Charles Dickens, 1870 | [1400](https://www.gutenberg.org/ebooks/1400) | C1 | 58 | The first chapters are about a boy. Long sentences |
| *Dracula* (1897) | Bram Stoker, 1912 | [345](https://www.gutenberg.org/ebooks/345) | B2–C1 | 71 | The way to the castle. Leave out the blood |

- **Level** is what a reader needs for the whole **original** book. It is our estimate, not an official one: from the length of the sentences, the
  share of words outside the 5,000 most common ones, and old words and dialect. Chosen scenes can be easier.
- **Free, but less known** (7–29 languages): *The Happy Prince* [902](https://www.gutenberg.org/ebooks/902) (B1–B2), *The Gift of the Magi*
  [7256](https://www.gutenberg.org/ebooks/7256) (B2–C1), *The Canterville Ghost* [14522](https://www.gutenberg.org/ebooks/14522) (C1), *Pollyanna*
  [1450](https://www.gutenberg.org/ebooks/1450) (B2), *A Little Princess* [146](https://www.gutenberg.org/ebooks/146) (B2), *Daddy-Long-Legs*
  [157](https://www.gutenberg.org/ebooks/157) (B2), *The Railway Children* [1874](https://www.gutenberg.org/ebooks/1874) (B1–B2), *The Velveteen Rabbit*
  [11757](https://www.gutenberg.org/ebooks/11757) (B1–B2).
- **Free from 2 January 2027** in Spain too, like *The Time Machine*: H. G. Wells, *The War of the Worlds* and *The Invisible Man*.
- **Only the words are checked.** Pictures have their own rights.
- **Left out on purpose:** *Sherlock Holmes*, *Peter Rabbit* and *Anne of Green Gables* are old enough, but their names are trademarks. *Huckleberry
  Finn* is full of racist words and dialect. *Doctor Dolittle* is not free in Spain before 2028 (Hugh Lofting died in 1947). *Heidi* and
  *Pinocchio* are translations, and each translator has their own rights.

## Adding or changing

1. Change the JSON file. A new entry needs a new `id`; never reuse or change an old one, because progress is saved by id.
2. A new list also needs a name and a level in `src/topics.ts`, and a new kind of list a card in `src/sections.ts`. A new grammar topic needs its place in `ORDER` in `src/grammar.ts`, and in `TOPIC_LEVELS` if it is not A2.
3. An entry that moves to another list loses its learned mark, unless the move is added to
   `src/progress/moveSortedMarks.ts`.
4. Tap the words of the new sentences in the app. If a card says "No translation in the app yet", add the word to
   `src/glossary.json`, with a straight apostrophe (`mightn't`). Twenty Shadowing texts needed about 150 words:
   - `words`: the meaning
   - `forms`: forms that no rule finds ("struck" → "strike")
   - `ownSentencesOnly`: phrases that often stand together by chance ("get in")
5. After any change of English text, also a deleted one: [update the recordings](VOICE-RECORDINGS.md#in-short).

## Decisions

- `fly`, `watch` and `free` are taught twice on purpose, with different meanings. So are `carry-on` (a bag) and `carry on` (continue).
- Close pairs that both stay: also / too, every / each, speak / talk, difficult / hard, receive / get, problem / trouble,
  photo / picture, usual / ordinary, unusual / strange, wrong / false, amazing / awesome, apartment / flat,
  confident / certain, annoyed / annoying, suggest / offer.
- Thirteen / thirty to sixteen / sixty are two groups of four, because all follow one rule. The ids 5091 and 5093 are not used any more.
- `queue` is the only British main word; `line` is accepted.
- Left out: rare or technical words (cache, sync, trackpad) and vulgar or offensive words.

## Not checked by a teacher or native speaker

The example sentences, the easier Shadowing texts, our own modern texts, the levels of texts, lists and grammar topics, the Ukrainian tips, the explanations in English, the grammar and the meanings in `src/glossary.json`.
