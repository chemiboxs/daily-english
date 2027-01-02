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
  - `usefulness`: from 1 to 10, how useful it is for building sentences. An opinion, which only helps to sort candidates.
  - `natural`: who checked that the wording is natural, needed for entries from id 8033 on.
  - `source`: only for Everyday talk, the published list with its level. Words and phrases have theirs from `npm run levels`, see [Levels and priority](#levels-and-priority).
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
| H. G. Wells | 1946 | *The Time Machine* (1895), [35](https://www.gutenberg.org/ebooks/35), used |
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
- *The Time Machine* is free in Spain since 1 January 2027 (80 years there for authors who died before 7 December 1987).
- *Peter Pan* is out of copyright, but in the UK Great Ormond Street Hospital's charity has a right to a royalty for the play and its
  adaptations, also when a "substantial part" is put online ([law](https://www.legislation.gov.uk/ukpga/1988/48/schedule/6)). The charity
  [says](https://neverlandofficial.com/discover/peter-pan-copyright/) that this includes the novel, publications and audiobooks. Whether it
  covers 1,200 words in a free app is not clear, so get its answer (Neverland@theblairpartnership.com) before publishing the book.
  Outside the UK this right does not exist. Until then its texts are only in
  `src/withheld` on one computer: Git ignores the folder and its recordings, builds leave them out, and `npm run deploy` stops if any are in
  `dist` (`scripts/withheld.mjs`). A build deletes them from its output folder, and stops if `dist/voices` is a link
  to other recordings, because the originals would be deleted. To publish it: move the files to `src/data`, their contents to the files with the same names, and the
  `/public/voices/` lines out of `.git/info/exclude` (any `npm run voices` command does this), and take its names off `MARKS` in `scripts/withheld.mjs`.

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

## Materials for each level

One method for every level, from Start to C1, for new materials and for checking the old ones. Never decide a level by your own judgment: a published source decides.

### Sources

| What | Levels | Source |
| --- | --- | --- |
| Words | A1–B2, B2–C1 | [Oxford 3000 and 5000](https://www.oxfordlearnersdictionaries.com/wordlists/oxford3000-5000), PDFs in a [public copy](https://github.com/ittuann/The-Oxford-5000-Word-Lists) |
| Words | A1–B2, C1–C2 | [CEFR-J and Octanove](https://github.com/openlanguageprofiles/olp-en-cefrj) |
| Words for beginners and children: animals, food, toys | Start–A2 | [Cambridge Starters, Movers, Flyers](https://www.cambridgeenglish.org/images/149681-yle-flyers-word-list.pdf) |
| Everyday words | A2, B1 | Cambridge [A2 Key](https://www.cambridgeenglish.org/images/506886-a2-key-2020-vocabulary-list.pdf), [B1 Preliminary](https://www.cambridgeenglish.org/images/506887-b1-preliminary-vocabulary-list.pdf) |
| Phrases, phrasal verbs, idioms | A1–C1 | [Oxford Phrase List](https://cpianapoliunotitolivio.wordpress.com/wp-content/uploads/2021/01/oxford-phrase-list.pdf) (750, so many good phrases are not in it) |
| Grammar | all | British Council [A1–A2](https://learnenglish.britishcouncil.org/free-resources/grammar/a1-a2), [B1–B2](https://learnenglish.britishcouncil.org/free-resources/grammar/b1-b2), [C1](https://learnenglish.britishcouncil.org/free-resources/grammar/c1) |
| Meanings, pairs that people mix up | no levels | [Longman](https://www.ldoceonline.com/) |

- "Start" is below A1: compare it with Starters (Pre A1) and A1.
- The sites of Oxford and Cambridge Dictionary refuse automatic reading. Use the publisher's PDF from another place, and say that it is a copy.
- Lists disagree, and one word can have several levels for several meanings. Compare the **meaning that the app teaches**. A level fits if one of the lists gives it for that meaning.
- Cambridge A2 Key and B1 Preliminary also contain the words of the levels below. A word in A2 Key is "A2 or easier"; only a word that is in B1 Preliminary and not in A2 Key is B1.
- Look up the basic form: "shoe" for "shoes", "tooth" for "teeth".
- How common a word is doesn't prove its level.

### Academic sources that open automatically

Tested on 2 January 2027 with plain downloads. Use them for checking only: some forbid commercial use, so don't copy their data into the app.

| What | Source | What it proves |
| --- | --- | --- |
| Words, A1–B2 | [CEFR-J Vocabulary Profile](https://github.com/openlanguageprofiles/olp-en-cefrj), Tokyo University of Foreign Studies | A level for each word. Free to use if cited |
| Words, A1–C1 | [EFLLex](https://cental.uclouvain.be/cefrlex/efllex/download/), UCLouvain, [paper](https://aclanthology.org/L18-1140.pdf). CC BY-NC-SA | How often a word stands in textbooks and readers of each level. Covers 1,966 of our 2,204 words, almost no phrases. Not a level by itself: words often appear there earlier than in the Oxford lists |
| Grammar | [CEFR-J Grammar Profile](https://raw.githubusercontent.com/openlanguageprofiles/olp-en-cefrj/master/cefrj-grammar-profile-20180315.csv) | Levels for about 500 structures, with those of other lists beside them |
| Sentences, A1–C2 | [CEFR-SP](https://github.com/yukiar/CEFR-SP), [paper](https://aclanthology.org/2022.emnlp-main.416.pdf). CC BY-SA and CC BY-NC-SA | Sentences with levels from two teachers, to compare ours with. The two often differ by one level, so one level off is no fault |
| Texts | [OneStopEnglish](https://github.com/nishkalavallabhi/OneStopEnglishCorpus). CC BY-SA | The same articles at three levels, for Shadowing. Not CEFR levels |
| Idioms | Rafatbakhsh and Ahmadi [2019](https://sfleducation.springeropen.com/articles/10.1186/s40862-019-0076-4), [2020](https://are.ui.ac.ir/article_24238_d247a71eb2906e5271d5d9ac5cff5680.pdf) | How common idioms are in American English. No levels |
| Academic collocations | [Academic Collocation List](https://www.eapfoundation.com/vocab/academic/acl/), Pearson | Useful in academic English. No levels |
| More studies | [OpenAlex](https://api.openalex.org/works?search=CEFR%20vocabulary), [ERIC](https://api.ies.ed.gov/eric/?search=CEFR&format=json) | Free search; gives links to open papers |

**No open source with levels was found for most idioms and everyday collocations.** The Oxford Phrase List is the best there. British Council opens only with Claude's web-fetch tool.
Blocked: Council of Europe (CEFR itself), Victoria University of Wellington (Academic Word List), the full PHaVE list of phrasal verbs.

### Adding new materials

1. **Topics and grammar first:** read what the syllabus teaches at this level, compare it with the app, and add only what is missing.
2. **Choose words and phrases from the lists of this level**, leave out what the app already has (see [Rules](#rules)), and take the most useful and common ones. Keep it balanced. A word without a published level gets no entry; a phrase may have an estimated one, see [Levels and priority](#levels-and-priority).
   For everyday English, rank the words with this label by SUBTLEX-US and check them in [wordfreq](https://github.com/rspeer/wordfreq) (also Reddit, Twitter, news). The 102 words of B2 were found this way: leave out words of a family that the app has, crime, war, religion and technical words.
3. **Write the entries** so that the sentences are not harder than the level. An entry of words or phrases has six different sentences. Words that are entries elsewhere can't be `alternatives`, so the Ukrainian prompt needs a hint instead: "(формально)", "(одним словом)".
4. **Someone else proofreads every item** and does the exercises like a learner: one reader for words, one for phrases and talks, one for grammar. Found most often: a second answer that also fits; a prompt that leads to a more common word or doesn't suit all sentences; two sentences joined only by a comma; British words in American sentences; wrong replies that are nonsense.
5. **Build, open the new lists in the app**, and say what the sources prove and what they don't.

### Checking existing materials

A report first. Change nothing before the user agrees.

1. Take each entry with the level of its list (`src/topics.ts`, `TOPIC_LEVELS` in `src/grammar.ts`) and compare it with the lists by script.
2. Sort the entries:
   - **fits**: a list gives this level
   - **one level off**: normal, usually leave it
   - **two or more levels off**: look at the meaning, then suggest another list
   - **no label**: not proof of a mistake. Look for the basic form and in the other lists, then in Longman. Suggest removing it only if it is also rare or useless.
3. Grammar: compare the topics with the syllabus and the CEFR-J Grammar Profile, in both directions: a topic at the wrong level, and a topic that is missing.
4. Sentences: list those with words far above the level of their list, and compare them with CEFR-SP.
5. Report for each level: how many fit, every doubtful entry with its sources, and what to do.
6. After the user agrees: keep every `id`, and use `src/progress/moveSortedMarks.ts` when an entry moves, or learners lose their marks. Then run `npm run levels`.

### How many words fit their level

Counted on 2 January 2027, by spelling, with Oxford, CEFR-J, Octanove and the Cambridge lists. Count again after words are added or moved, and update the table.

| Level | Words | Fit | Fit % | Confirmed by 2+ lists % | Real speech % | Speech covered % | Off level | In no list |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Start | 250 | 248 | 99% | 99% | 37.5% | 61.9% | 2 | 0 |
| A1 | 399 | 380 | 95% | 84% | 23.2% | 75.3% | 19 | 0 |
| A2 | 583 | 497 | 85% | 51% | 11.8% | 85.5% | 66 | 20 |
| B1 | 612 | 489 | 80% | 40% | 6.4% | 89.2% | 81 | 42 |
| B2 | 420 | 313 | 75% | 23% | 2.6% | 89.9% | 44 | 63 |
| C1 | 120 | 119 | 99% | 12% | 1.3% | 90.0% | 1 | 0 |
| All | 2,384 | 2,046 | 86% | 52% | 8.2% | 90.0% | 213 | 125 |

- **Real speech %:** the share of American films and series in which a typical (median) word of the level is heard, in its most common form. Source: [SUBTLEX-US](https://www.ugent.be/pp/experimentele-psychologie/en/research/documents/subtlexus), Ghent University, 8,388 films and series.
  It falls with the level, as it should. Words of two parts are not counted, and the films are older than "selfie" and "influencer".
- **Speech covered %:** the share of all words spoken in these films that a learner knows after this level and the ones below it. Counted: word lists with their second answers, irregular verbs, Word Traps, prepositions and their regular forms.
  Grammar words ("the", "would", "somebody") count from the first level whose materials use them. Phrases are not counted; with them the last number is 91.1%. Names and swearing stay in the total, so 100% is impossible.
- **Confirmed by 2+ lists %:** at least two publishers give exactly this level. All Cambridge lists count as one. Start to B1 can have three, B2 only two (Oxford, CEFR-J) and C1 only two (Oxford, Octanove), so compare B2 and C1 with each other, not with A1.
- **Off level:** the lists give another level; 19 of the 213 words are two or more levels off.
- **Fit:** a list gives this level, or the lists disagree and this level lies between theirs. Start counts as A1. A word that only A2 Key has fits A1 and A2.
- **In no list** is no fault: mostly new words, compounds and names of countries ("screenshot", "burnout", "Ukraine").
- On that day 208 words moved (lists 54-62), which raised the fit of all levels from 76% to 85%. Then B2 got 102 words (lists 63-67), and A1-B1 got 78 very common spoken words that had no entry, such as "like" and "okay" (lists 68-71).
  Left out: "lady" and "Dr.", because the lists don't agree on a level; "figure" and "mark", because films use them mostly in "figure out" and as a name. Grammar, phrases and sentences are not checked yet.

**When a word may move:** three sources agree on the other level for the meaning that the app teaches, and it gets the highest level that they give. The sources are Oxford, CEFR-J and a Cambridge list: Starters or Movers for A1, A2 Key for A2, B1 Preliminary for B1. For B2 words, EFLLex counts as the third if one of them is missing.

## Levels and priority

Every word and phrase has `senses`: one for each meaning in `ukrainian`, in the same order, with a `level` and, for words, a part of speech (`pos`).
So "price" can be A1 as a noun and B2 as a verb. A second meaning at another level can also be an entry of its own. The level of a list stays in `src/topics.ts`.

**Required**, or the build stops (`src/utils/contentCheck.ts`):

1. **A level with a source.** `npm run levels -- --update` looks them up and keeps them in `scripts/content/sources`, which is not in Git. Without that folder the build can't compare levels. A phrase without one gets `"estimated": true`, and the app shows "Level estimated".
2. **Natural wording**, checked by a person or in a dictionary, and named in `natural`.
3. **No repeat**, see [Rules](#rules).

**Priority** only puts candidates in order: how common it is (half), in how many films it is said (three tenths), and `usefulness` (two tenths). For phrases no count of films exists, so the other two decide.
"Used by native speakers" is not a criterion of its own: it is the same data as how common it is.

| Command | What it does |
| --- | --- |
| `npm run levels` | Compares the levels in the app with their sources and lists what to look at |
| `npm run levels -- --update` | Looks up new entries, needed before the build. `--all` looks up every entry again |
| `npm run levels -- --rank candidates.json` | Sorts candidates: `[{"english": "keep going", "usefulness": 9}]` |

- **Estimated level of a phrase:** halfway between its hardest word and how rare it is in books, and never easier than that word. Tested on the Oxford Phrase List: about 3 of 10 were exact and 8 of 10 at most one level off.
  So the level of the list stays, and the command names phrases that are two or more levels away. Idioms of easy words ("make ends meet") are estimated too low.
- **Words of older lists without a published level** ("screenshot") have the level of their list, marked as estimated. New words need a published one.
- If sources disagree, the level of the list stays if one of them gives it, otherwise the nearest one is taken. `chosen` says where Oxford separates the meanings.
  CEFR-J and Octanove give a level for each part of speech, Oxford for each meaning, read from a [copy](https://github.com/rapids2/oxford5000).
- AI may suggest candidates and look for faults. It is never the source of a level or the one who checked.

## Natural English

Lists `natural-*.phrases.json`: what people really say where a learner would say something plainer. They are ordinary phrases with two more fields:

- `tone`: `formal`, `neutral` or `conversational` (`src/tones.ts`). Every list has one tone, because the filter of the section shows whole lists. Levels B1 and B2 have all three.
- `plain`: the simpler way to say it, shown as "Simpler: quite good". It has nearly the same meaning and is not read aloud. Leave it out if there is none.

The wording of the first 50 was checked in [Longman](https://www.ldoceonline.com/). It gives a tone for few of them, so most tones are our own judgment.

## Topics

`topics` of a word or phrase says what it is about: one to three ids from `src/wordTopics.ts`, the clearest first. The build stops at an unknown one. They need no recordings.

- Ask: would a learner who opens this topic look for it there? If not, leave the topic out. General words ("however", "take", "big") have no `topics`: 795 of 3,214 on 2 January 2027.
- The meaning in `ukrainian` counts, not the picture: "break the ice" is about talking, not nature.
- A new topic is one more line in `src/wordTopics.ts`, and its id in the entries. A tone is no topic.
- The list of topics follows the Council of Europe's Threshold and the British Council's Core Inventory, as given in [CEFR-J](https://github.com/openlanguageprofiles/olp-en-cefrj). It has topics for 725 of our words, and three quarters of them agree with ours.
  The tags were chosen by AI and compared with that list; no person has checked them.

## Sources of C1

Every C1 word and phrase has the label C1 in a published list, and `npm run levels` checks it. Don't add one without it. Read on 1 January 2027:

- **Words** (112 of 120): [Oxford 5000](https://www.oxfordlearnersdictionaries.com/wordlists/oxford3000-5000), American edition, part C1. Oxford's site refuses automatic reading, so its PDF was read from a [public copy](https://github.com/ittuann/The-Oxford-5000-Word-Lists).
  The other 8: [Octanove Vocabulary Profile](https://github.com/openlanguageprofiles/olp-en-cefrj) (CC BY-SA 4.0). Nearly all are among the 30,000 most common words of [film subtitles](https://github.com/hermitdave/FrequencyWords).
- **Phrases** (55 of 67): [Oxford Phrase List](https://www.oxfordlearnersdictionaries.com/wordlists/oxford-phrase-list), part C1, read from its [PDF](https://cpianapoliunotitolivio.wordpress.com/wp-content/uploads/2021/01/oxford-phrase-list.pdf) on a school's site. The other 12 have the label C1 in another published list.
- **Word Traps** (list 22): the meanings are checked in [Longman](https://www.ldoceonline.com/). These pairs are common mistakes, but have no C1 label as pairs.
- **Grammar**: British Council C1 pages for `inversion`, `unreal-time` and `say-it-once` ([list](https://learnenglish.britishcouncil.org/free-resources/grammar/c1)). `report-proposal` and `nouns-not-verbs` prepare for its [C1 writing](https://learnenglish.britishcouncil.org/free-resources/writing/c1)
  and the [Cambridge C1 exam](https://www.cambridgeenglish.org/exams-and-tests/advanced/exam-format/), `hear-the-tone` for implied meaning in its [C1 level](https://learnenglish.britishcouncil.org/level/understand-your-level/c1-advanced).
- The sources prove the level and the meaning. The sentences, translations and `usefulness` are our own.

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
