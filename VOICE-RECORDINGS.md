# Voice recordings

The app has two recorded voices: **Heart** (American, the default) and **Emma** (British). Each has one file per text in
`public/voices/<name>/`, about 250 MB. They are made on your computer with the free model Kokoro-82M. All other voices come from the device.

The file name is calculated from the text. So a changed text needs a new recording, and until then a device voice reads it.

## In short

After a change of English text, on any computer and in any session ([set it up once](#once-on-each-computer)):

```bash
npm run voices -- --check         # what is missing
npm run voices                    # records it, checks every recording and repeats a bad one: nothing to choose or set
npm run voices -- --remove-old    # deletes recordings of texts that are gone
npm run voices -- --check         # must show 0 not recorded and 0 old recordings
```

`npm run voices` always uses the best known settings, and every recording goes through three checks: is each sound there, do two
recognisers understand it, and is the sound clean. If not, it is recorded again in another way, up to six times, and the best one is kept.

| I want to | Go to |
| --- | --- |
| add, change or delete words or phrases | [Update the recordings](#update-the-recordings) |
| record only some levels or tiles | [Only some levels or tiles](#only-some-levels-or-tiles) |
| find and repair faults in finished recordings, without a person | [The automatic check](#the-automatic-check) |
| let a person listen and answer | [Review recordings](#review-recordings) |
| correct a recording that somebody complained about | [A recording sounds wrong](#a-recording-sounds-wrong) |
| correct a word that is read wrongly | [Fix a pronunciation](#fix-a-pronunciation) |
| correct a set like "keep, kept, kept" | [A set sounds like different people](#a-set-sounds-like-different-people) |
| make all recordings equally loud | [Some recordings are louder](#some-recordings-are-louder-than-others) |

## Before you start

Every rule here was once a mistake that cost hours. The rest of this file says how and why.

1. **Everything needed is in Git:** the commands, the settings, the corrected pronunciations and the list of approved recordings. Don't write other scripts.
2. **What a person has chosen stays.** `scripts/voices/approved.json` lists it for both voices. The commands keep it up to date: commit it with the
   recordings. `--fix` leaves these alone, and `--again` leaves only approved sets alone, so don't use it for an approved text without a reason.
3. **The computer decides about facts, a person about taste.** [The automatic check](#the-automatic-check) may replace a recording with a lost sound or
   word, a cut end or a sound too much. A voice, a speed or a sharp "s" is for a person. Never record a whole voice again.
4. **Use `--repair` and `--answers`** (or `--use`), never copy files into `public/voices` yourself: `--use` keeps the earlier recording, approves the new
   one and joins the sets with this word again.
5. **"Heard correctly" does not mean "sounds right".** Whisper and TinyASR guess missing sounds and ignore a hiss: they accepted 114
   of 117 recordings with one, like "in" → "ins".
6. **Check the complete recording after a fix.** A better start often had a worse end.
7. **Change a pronunciation only where it was heard.** A rule for "I want to win" also changes "I want to win the game."
   Limit it with `when`, see [Fix a pronunciation](#fix-a-pronunciation).
8. **At most four recording jobs on the whole computer,** all sessions together, each with `THREADS=2` and its own texts (8 cores, 16 GB). Look first what
   runs already: `pgrep -fl voices/index`. On battery at most two, and none at 15% or less.
   Don't rebase, switch branches or change texts while they run: the files disappear under them.
9. **Finish with `--check`,** for both voices, and commit the texts, `public/voices`, `src/wordTimes.json`, `approved.json` and `pronunciation.mjs` together.

## Once on each computer

You need Node 22.12 or newer and ffmpeg (Mac: `brew install ffmpeg`, Linux: `apt install ffmpeg`), 16 GB of memory and 2 GB of space. Tried only on a Mac.

```bash
npm install
npm install --prefix scripts/voices
npm run voices -- --say "I like music."
```

The last one downloads the models (about 1 GB) and makes a trial in `scripts/voices/preview/`. If it prints the sounds and no error, everything works.

### The models

| Model | Its work | Size |
| --- | --- | --- |
| Kokoro-82M | speaks | 330 MB |
| wav2vec2 | hears if every sound is there (`sounds.mjs`) | 320 MB |
| Whisper small | writes down what it hears | 250 MB |
| [TinyASR](#tinyasr) | the same, it mishears other things | 36 MB |

All are free, stay in `scripts/voices/model/` and are not part of the app. They are compared with the ones that were used before, so
another version stops with a message. To use a newer one on purpose, change its checksum in `models.mjs`, and let a person compare 40 texts first.

## Update the recordings

Do this after every change of English text in `src/data/`. Changes of Ukrainian text need no recordings.

1. **See what is missing.** Nothing is changed yet:

   ```bash
   npm run voices -- --check
   ```

   `--check --show` also saves all missing texts, grouped by list, in `scripts/voices/preview/missing.md`: good for reading them before recording.

   | You did this | What you see |
   | --- | --- |
   | added a phrase | the phrase, and each word in it that is new to the app: words can be tapped and heard |
   | changed a phrase, even a comma | the new phrase as "not recorded", the earlier one as an old recording |
   | deleted a phrase | old recordings only |
   | added a verb or mix-up | its single forms, their sentences and the whole set ("meet, met, met") |
   | moved a word to another list | nothing |

   If there is much more than you changed, find out why before going on.

2. **Record what is missing.** It takes some seconds per text. Finished recordings are not touched:

   ```bash
   npm run voices
   ```

   Only one list: `npm run voices -- --list shadowing-2` or `--list idioms-9`. All of Grammar: `--list grammar`. For Shadowing it also saves in `src/wordTimes.json` when each word begins.
   Commit it together with the recordings.

   Many texts: four terminals, `THREADS=2 npm run voices -- --part 1/4`, then `2/4`, `3/4` and `4/4`, started at the same time, or a different `--list` in each.
   Four jobs were the fastest on 1 January 2027: about 20 recordings a minute, two jobs about 17. Six filled the memory. The shell of an AI
   assistant may stop a long command, so run it in the background. Afterwards `--check`.

   For a long run keep the computer plugged in and a laptop open: with the lid closed on battery it sleeps, and most of a night was lost.
   To pause a job use `kill -STOP <id>`, to go on `kill -CONT <id>`.

   If you stop it, start it again: it goes on where it was. Record the text shown last after `now:` again with `--again`.
   `--again` also records everything that is missing; add `--list` to stay in one list.

3. **Look at the list at the end.** It has what is still doubtful after all attempts. Nothing else needs a listener:

   ```
   Please listen to these 2:
     heart: cook | heard as "Hooked" | TinyASR: "Hook."
     heart: My cat likes milk. | breath
   ```

   Most of what is listed is right: of 45 such doubts that the user judged on 1 January 2027, 35 were good. For 8 of the 10 bad ones version 1 of a normal
   `--repair` was chosen. To play a recording, start `npm run dev` and use Search on the home screen: a flag chooses the voice. If
   something is wrong, see [A recording sounds wrong](#a-recording-sounds-wrong).

4. **Delete the old recordings.** This command only deletes, it does not record:

   ```bash
   npm run voices -- --remove-old
   ```

5. **Finish.** `--check` must show `0 not recorded` and `0 old recordings`. Commit `public/voices` together with the changed
   texts, then `npm run deploy`.

**If you change only `speech` of a verb or mix-up** (how a form is spoken), its set is not found as missing. Join it again
with the forms as they are written: `npm run voices -- --again "read, read, read"`.

## Only some levels or tiles

"Add voice recordings only for A1 and C1, no Shadowing texts now" is:

```bash
npm run voices -- --check --level a1,c1 --without shadowing   # how many are missing
npm run voices -- --level a1,c1 --without shadowing           # records them
```

| Option | Values |
| --- | --- |
| `--level` | `start`, `a1`, `a2`, `b1`, `b2`, `c1` |
| `--tile` (only these), `--without` (all but these) | `words`, `phrases`, `phrasal`, `idioms`, `verbs`, `prepositions`, `mixups` (Word Traps), `shadowing`, `alphabet`, `grammar` |

- Several values: with commas. The options can be combined with each other and with `--list`, `--voice` and `--part`. They work with `--check`, `--again`, `--audit`,
  `--fix` and `--listen` too, but not with `--remove-old`.
- The levels are those of the app, so `b1` includes the A2 texts of Shadowing. Typing has no texts of its own: it uses those of Shadowing.
- A text that a chosen list shares with another one is recorded, also if the other one is left out.
- Afterwards `--check` with the same options must show `0 not recorded`. Without them it still counts the rest: a device voice reads these until they are recorded.

## Review recordings

A person listens on one page, and Claude (or you) does the rest. Don't make other pages and don't ask for copied lists: two pages
and marks pasted by hand were too confusing (December 2026).

1. **Fill the page.** Recordings of the app that may be bad, with the reason, or new versions of a bad one:

   ```bash
   npm run voices -- --voice emma --review "edge" --review "if" --note "the end may be cut"
   npm run voices -- --voice emma --repair "edge" --repair "if"
   ```

2. **The person answers.** Start `npm run dev` and open <http://localhost:3000/scripts/voices/review.html>. New recordings appear
   without a reload. Every answer is saved at once, and the person can stop at any time.

   | Place | What is there |
   | --- | --- |
   | To review | "First check": good or bad. "New versions": use one, keep the one in the app, or none is good |
   | With Claude | rejected, with reasons and a comment. A better version is needed |
   | Done | approved. "Bad after all" opens it again |

3. **Take the answers** when the person says "done". Unanswered recordings stay on the page:

   ```bash
   npm run voices -- --answers
   ```

   It puts chosen versions into the app and prints what was rejected: `emma: text | End cut | too short`.

   "None is good" means that, even if the comment calls the recording in the app the best one: repair it again, don't approve it.

4. **Repair the rejected ones** and go back to 2. Read the comments first: each one says what to change. Earlier versions stay on
   the page under the new ones, with their reasons, so tell the person only what is new.

5. **Finish** with `--check`, and commit `public/voices` and `src/wordTimes.json`.

A chosen or approved version is added to `approved.json`: don't ask about it again. A rejected one is taken off the list.

### Another computer or session

Nothing is needed for recording, checking and repairing: all of that is in Git. Only an unfinished review is not. On the same computer a
new session goes on where the last one stopped: `--answers` shows what is answered, and `With Claude` what is still to repair. It is in
`scripts/voices/preview/`, which Git ignores:

| File | What it is |
| --- | --- |
| `review.json` | the list: status, sounds and answers of every round (`review.mjs`) |
| `answers.json` | answers that nobody has taken yet. `vite.config.ts` saves them, only in `npm run dev` |
| `repair/`, `replaced/` | the sounds of the versions, and earlier recordings of the app |
| `checked.jsonl`, `repaired/` | results of [the automatic check](#the-automatic-check), and what it replaced |
| `approved.json` | approved recordings of texts that are not published yet |

On another computer the page starts empty, and that is fine: fill it with `--review` and `--repair`. To go on with an unfinished
review there, copy the first two files and `repair/`, `replaced/`.

## A recording sounds wrong

**Rule: after every fix, check the complete word or sentence, not only the place that was wrong.** A fix at the start often
spoils the end. Check the **beginning** (the first sound is there, nothing before it), the **ending** (the last sound is
there, nothing after it) and **in between** (no extra or missing syllable, not much slower or faster than other words).

1. **Is the word read wrongly,** like "close" in "close the door"? Then go to [Fix a pronunciation](#fix-a-pronunciation).
   Otherwise recording it again does not help: the same text always gives the same result.
   If the person writes "wrong pronunciation", look at the sounds with `--say` first: they can be wrong before the voice speaks.

2. **Make other versions.** It takes about 20 seconds per word and changes nothing in the app. Write the text exactly as in
   the app:

   ```bash
   npm run voices -- --voice heart --repair "hop" --repair "lock"
   ```

   It speaks the word after different long sentences, cuts it out, and shows the best three. ✓ means that no
   fault was found, ? that the computer doubts it.

3. **Let the person choose** on the review page, see [Review recordings](#review-recordings).

4. **Put the chosen versions into the app** with `npm run voices -- --answers`, or, if the person answers in the chat, with
   `npm run voices -- --voice heart --use "hop=2"`. Sets with a changed word ("meet, met, met") are joined again too, except the
   ones that a person has approved. The earlier recording is kept in `scripts/voices/preview/replaced/`.

5. **No version is good?** The same command gives the same versions, so change something: [Try other ways](#no-version-is-good).
   If only one phrase is bad, wording it a little differently is often the quickest way.

6. **Look for the same fault in other recordings.** One fault is rarely alone:

   ```bash
   npm run voices -- --listen --only "cook"       # recordings with this word
   ```

   For all recordings, see [The automatic check](#the-automatic-check).

7. Commit `public/voices` and deploy. If the new recordings are worse and not committed yet, `git restore public/voices`
   brings back **all** recordings of the last commit.

### Kinds of fault

Kokoro speaks single words and short phrases badly, because it learned from long sentences.

| You hear | Example | Printed as | Cause, and what helps |
| --- | --- | --- | --- |
| "a" before the word | speak → "a speak" | `voice before`, `extra syllable` | Voice in the silence before the word. Cut out since December 2026 |
| a weak or creaky start | I, or, apple | `uneven start` | Choose another version with `--repair` |
| the first sound is missing | cook → "ook", repeat → "peat" | `start missing`, or heard as another word | A quiet first sound was taken for silence. Cut in the middle of the pause, never at a loudness limit |
| a part is missing | button → "ba", cookie → "key" | `syllable missing` | The cut was in a small pause inside the word. The model's times are used now |
| the last sound is missing | box → "bok", boss → "bos" | `end missing`, or heard as another word | Cut before it had faded. Keep the natural end of a sentence |
| the final v is missing | five → "fie", Kyiv → "key" | rarely found | It is as quiet as breath, and was faded out with it (`softenEnd`) |
| the final v sounds like f | have → "haff" | `hiss` | Too much of its hiss. `softenEnd` keeps a third of it |
| a rest of another word | speak → "speak up" | `extra syllable` | See [How it works](#how-it-works) |
| a short sound after a pause | laundry → "laundry … wo" | not found | The voice starts one more word. The end is cut at the model's time now |
| a click or "d" at the end | one → "oned" | `click` | Faded out by `softenEnd` |
| "s" at the end | in → "ins", zone, home | a list of `--listen`: "A hiss at the end" | Old recordings only: the first sound of the next sentence was left in, mostly with Emma. About 115 were corrected in December 2026 with `--repair` |
| "I" is missing, weak or cut | "I want to win!" → "want to win" | `"I" is missing`, `weak`, `cut` | Kokoro says it without stress: a rule with `ˈaɪ`, see [Fix a pronunciation](#fix-a-pronunciation) |
| breath at the end | or → "ors", dropped → "droppedhh" | `breath` | `softenEnd`, or take the word from the middle of a sentence |
| the last word of a sentence is cut | far away → "far aw", another corner | exact silence of 150 ms or more at the end | A sentence gets quieter at the end, so `softenEnd` took the last word for breath. Now it compares only the last 500 ms (`SENTENCE_END`). It also keeps a voice that fades slowly or creaks, as in Heart's "everywhere" (`FADING`). Older recordings had it too: the user heard it in all 11 of Heart that were found and in 7 of 8 of Emma, so this sign is reliable |
| the end of a single word is cut | Heart: good-bye → "good-b", flavour | exact silence of 150 ms or more at the end | `softenEnd` took a weak last syllable for breath. Version 1 of `--repair` was complete. Each new book had some: 6 of Heart's words in Peter Pan. The checks after recording don't print it |
| the voice goes on after the last word | "in the night" → "in the night before" | `end missing`, or one more word heard | The text has no punctuation at the end. A rule that adds a comma to the sounds (`/nˈaɪt$/` → `nˈaɪt,`) |
| "I am" becomes "I'm" | "I am so clever!" | heard as "I'm" | A rule: `aɪɐm` → `aɪ ˈæm` (Emma `aɪ ˈam`) |
| long air after k, t, p | cook → "cookhh", kept → "keptch" | `air after`, `voice after` | Shortened by `shortenAir`. Before a comma the t is short and clean |
| a strange, not human sound | dropped | **not found** | The tempo was changed too much. Never by more than about 15% |
| another vowel | toy → "tie" | **not found** | A rule in `pronunciation.mjs` (`ɔɪ` → `Y`) |
| the letter D like T | D → "tee" | not found | The first burst is as loud as in T. `softenStart` (Heart), a doubled d (Emma) |
| the letters M and N alike | M → "en" | **not found**: Whisper tells them apart, people don't | M ends with a very short opening of the mouth (`cutRelease`; longer is "Emma"). A longer hum did not help. Slower speech with `SLOWER`, not a changed tempo: that was hoarse. Emma's M stayed loud and stopped at once, "like a robot": the user chose `after=4`, `speed=0.7`, `sounds=ˈɛmᵊ.` |
| louder or quieter than others | "no", "moon" | not found | `--even`, see [below](#some-recordings-are-louder-than-others) |
| words of a set don't match | keep, kept, kept | not found | Repair the [whole set](#a-set-sounds-like-different-people) |
| a long stop between two words | "I went … and" | `long pause` | Kokoro gives the last sound too much time. Another attempt, or a comma |
| a stop inside "that it" | Heart: "found that … it led" | not found: silence of 300 ms without a comma | A rule with `ðæt ɪt` instead of `ðˌɐɾɪt` |
| the first word is cut | "Glasses break" → "Asses break", "Thanks for" → "s for" | sometimes heard as another word | Old recordings only: they begin loudly at once, without the short silence that all new ones have. Whisper guessed "Thanks" and missed it |
| "part" at the end | Emma: "Did you find your keys? part" | `heard as "… part"`, often by both listeners | Old recordings only: the start of the next sentence was left in. 71 phrases were corrected in December 2026. It can also be only a short sound: "fridgey", "homes" |
| a doubled voice | "join our **team**" | not found | Heart's voice breaks into pulses at the end of a sentence (creaky voice). Smooth versions, said after another sentence, looked better in the picture, but the user preferred the old one |
| too quiet | "… so bad!" | not found | One sharp sound was taken for the loudness; `loudness.mjs` measures the speech itself |

Not a fault: British Emma has no r at the end of "soccer" or "car".

### What the recognisers can tell you

Whisper and TinyASR write down what they hear (`heard as "…"`, `TinyASR: "…"`). Together with the measured faults they find
most problems, but **your ear decides**.

- **They find** missing, wrong and extra sounds: "eat around the bush" for "beat around the bush" was a real fault.
- **They miss** quiet hiss, breath, clicks, a stretched or doubled voice, a last sound that is only too short, and wrong vowels.
  They also guess: both wrote "Thanks for carrying my bags" when only the s of "Thanks" was left.
- **Both hear something else:** nearly always a real fault, except for the false alarms below. **Only one:** mostly a false alarm.
- **False alarms:** Heart's short o (sock → "Sark", locks → "lax"), sound-alikes (won → "1", cents → "sense"), numbers (three to zero → "3-0"), names (Kyiv → "Kiev"), rare words,
  and Emma's British sounds (Our → "A", scissors → "sisses", saw → "So"). Her "car", "bar", "jar", "guard", "ears" and "tall" are
  doubted by one or both every time, although the user chose them. `uneven start` with a stressed "I" (`ˈaɪ`) is one too.
- **One short word needs context.** `judge.mjs` therefore plays "The word is …" first, and compares how well the word and its
  nine nearest sound-alikes fit. `may sound like "…"` means that the difference is small. It also passed a "boss" that
  was too short, so it does not replace listening.
- **Whisper needs a moment of silence before a short word** (`listen.mjs` adds 0.3 seconds).
- **A second time gives the same answer.** Listening again to the same file is useless.
- "mutex lock failed" at the end of a script and "Port 24678 is already in use" are harmless.

### TinyASR

[TinyASR](https://github.com/dkaraush/tinyasr) is Telegram's free speech recogniser (GPL-3.0). It is used since December 2026 as a
second listener, because it mishears other things than Whisper. It runs in Node on this computer: no account, no internet after
the download, and no sound is sent anywhere.

| | TinyASR | Whisper |
| --- | --- | --- |
| Size | 36 MB | 250 MB |
| Time for a sentence | about 0.2 s | about 1.4 s |
| Time for a single word | about 0.5 s | about 1.2 s |
| Good for | hearing all sentences quickly | a second opinion, and sets like "meet, met, met" |

- **Nothing to install.** `tinyasr.mjs` downloads the program, the model for English, Russian and Ukrainian, and a voice detector into
  `scripts/voices/model/tinyasr/`. If something is wrong there, delete this folder and start again.
- **Single words need an introduction.** Its voice detector takes them for noise and hears nothing. So Emma says "Please listen, the
  word is:" first (`intro.m4a`, needed in Git). `nothing` for a single word is therefore only a weak hint.
- **Not for sets** like "meet, met, met": it hears nothing useful there.
- **To update it,** change the version in `SOURCE` (`tinyasr.mjs`) and the checksums in `FILES` (`shasum -a 256 <file>`). They make sure
  that nobody has changed the program. Then try it with `--listen --only "cook"`.
- **It must not become part of the app:** its licence, GPL-3.0, could then apply to the app too.

### Read the picture

- **s, sh, ch, z:** a bright area at the top. It must be there at the start of "staff" and at the end of "box".
- **final p, t, k:** a dark gap, then a thin bright line. No line: the sound is missing. A wide area after it: "cookhh".
- **final v, f:** a weaker area after the bright vowel. If the vowel stops like a wall, the v is missing.
- **anything after a dark gap at the end** that is not p, t or k does not belong to the word.

### How it works

Rebuilt in December 2026. Most faults came from the way Kokoro was used, not from the voice:

| What was wrong | What it caused | Now |
| --- | --- | --- |
| Words were spoken alone or with one short word after them | "a speak", "oned", "ors": Kokoro fills the time of the period and the silence with noise | A short text is said after a long sentence (`LEADS` in `kokoro.mjs`). After a short one the faults are back |
| The text was the last thing Kokoro said | "speaker" loses its -er, "relief" ends in noise | Another sentence follows (`FOLLOWER`) and is cut off |
| The place to cut was guessed from the loudness | missing or extra sounds at both ends | Kokoro's own times of the sounds are used (`durations.mjs`), then the cut goes on to the real silence |
| `kokoro-js` sends other signs than Kokoro was trained with (`eɪ` instead of `A`) and takes the wrong row of the voice file | small: "toy" → "tie", some noise | `toVoiceSigns` in `pronunciation.mjs`, `getStyle` in `kokoro.mjs` |
| Each word had another extra word, so another speed and melody | words of a set don't match | The first sentence is used, another one only after a fault |

- **The computer's checks are not enough to judge a method.** They preferred the first new version for Heart; the user preferred
  the old recording 10 times and the new one once (December 2026). Let a person compare 40 texts first.
- **The second version, compared on the 28 most doubtful texts:** Emma new 9, app 4, same 2; Heart new 4, app 7, both bad 2. For
  Heart's sentences the app's recordings were nearly always better. So don't record Heart again as a whole.
- **For faulty recordings the new method is right:** of 416 with a cut beginning, a hiss at the end or a similar fault, the user
  chose the new version 401 times. For "speaker" the version said after another sentence was the best.
- **"I" is lost** at the start of a sentence or after a comma, mostly with Emma: Kokoro says it without stress. Add the stress in
  `SOUNDS` (`ˈaɪ`), as for "burned the cookies". Another sentence before it or other punctuation did not help.
  New texts get it by themselves: the last rules in `SOUNDS` (`FIRST_I`).
- Nearly all of Heart's sentences end a little creaky, so this can't be used to find faults: only a listener can say when it is too much.
- **What the user thought of the computer's doubts** (Emma, 66 recordings): silence at the end was nearly always a real fault, a measured extra sound
  at the end of an old sentence mostly. A doubt about a new recording was mostly a false alarm.
- Heart says a last "-er" weakly. Other signs, punctuation or sentences after it did not change that.
- **Only short texts get a sentence before them** (`SHORT`). In "I left the keys" the I was lost after "… is this one:".
- **A sound begins up to 80 ms before its calculated time.** So never cut exactly at the time: go back to the silence.
- **You hear a fault, but nothing is printed:** its limit in `findFaults` (`quality.mjs`) is too high. After a change, try good
  words too: one, speak, cook, cookie, or, door, have, five, know, nine, six, blue, about, take a nap, button, kitten,
  fixed, thoughts, flats.
- **Sets of forms** like "meet, met, met" are joined from the single words (`join.mjs`), all equally loud. After a repair
  without `--use` or `--again`, join them yourself: `--again "met"`.
- **After an update of `kokoro-js`** or another model file, record a few words with `--say`: `durations.mjs` stops with a message
  if the times are missing or do not match the audio.

Sources: hexgrad/kokoro issues [365](https://github.com/hexgrad/kokoro/issues/365) (noise in the period),
[228](https://github.com/hexgrad/kokoro/issues/228) (single words), [344](https://github.com/hexgrad/kokoro/issues/344) (slow speed),
[392](https://github.com/hexgrad/kokoro/issues/392) (long pauses).

### A set sounds like different people

"keep, kept, kept" was joined from words that were recorded in different ways: the loudness, speed and intonation did not
match. Repair the whole set. Every word is then said after the same sentence:

```bash
npm run voices -- --voice heart --repair "keep, kept, kept"
npm run voices -- --voice heart --use "keep, kept, kept=1"
```

For 7 of the 8 sets repaired first, the user chose the words said after "Please listen carefully and then say this word:",
even with a "?" from the computer.

A set repaired like this is approved, so it stays when one of its words is changed with `--use` or `--again`. To join it again, name
the set itself: `--again "keep, kept, kept"`. Repaired so far, for Heart: keep, have, give, leave;
for Emma: wear, win, fall, draw. Add new ones here. The voice cannot say a whole set at once: it leaves no pauses between the words.

### Some recordings are louder than others

This makes every recording that is more than 1.5 dB off as loud as the others. Nothing is spoken again:

```bash
npm run voices -- --even
```

New recordings already have the right loudness, so this is needed only if someone hears a difference. It was done for both
voices in December 2026: about 3,000 of Heart's recordings were 2 to 7 dB too loud, so the others seemed too quiet. Run it
rarely: every changed recording is compressed again and makes the Git repository bigger.

### Before a long run

These mistakes have cost hours. Check them before recording a whole voice or repairing many texts:

1. **Try about 12 mixed words first** and look at the result after a few minutes: words that start with a vowel, f, h, s and w
   and end in t, k, s, l and v. If less than 70% are good, change the method. More attempts with the same one don't help.
2. **Let a person listen to these before the rest is made.** Differences that only the computer finds are often not heard:
   80 of Emma's words were repaired, and the user hardly heard a difference. Repair what a person hears.
3. **Use several terminals** with different words: `THREADS=2 npm run voices -- --repair …`, at most three. They wait for each other
   when they write the same list (`lock.mjs`), so no result is lost.
4. **Compare the length with the usual one,** 0.8 to 1.25 of it is good. One other recording is not enough: it can be wrong too.
5. **A recording without a fault is never replaced,** and the earlier one is kept until a person has chosen.
6. **Publish a voice only when a person has listened to it.** A complete voice is not yet a good one.

## The automatic check

New recordings go through it by themselves, so nothing has to be run after them: in 12 new lists `--audit` doubted 17 of about 11,000 recordings, and `--fix`
found nothing better (1 January 2027). This is for finished ones: after a change of the voice, the method or the limits, or when somebody
has heard a new kind of fault. It needs no person and asks nothing.

```bash
npm run voices -- --audit         # lists the faults, changes nothing
npm run voices -- --fix           # records these again and keeps the better one
```

All recordings take 90 minutes for `--audit` in three terminals (`THREADS=2 npm run voices -- --audit --part 1/3`, then `2/3` and `3/3`), and
`--fix` about 10 seconds for each fault, also with `--part`. For less: `--voice emma` or `--list grammar`. Results are remembered in
`preview/checked.jsonl`, so the next time only new recordings are heard. A new computer begins without them.

- **How it hears.** Whisper and TinyASR guess a missing sound from the sentence. `sounds.mjs` uses a model that knows only sounds and no
  words, and asks for every sound: does the recording fit worse without it? If not, the sound is not there.
- **What it finds:** a lost, weak or cut "I" ("I like music" → "like music"), a lost word, start or end, a sound too much ("trips" → "tripsa"), and an end
  that was faded out too early (150 ms of exact silence).
- **A cut "I" can still be heard as "I",** so its length is measured too, until the next sound. The user rejected 25 of up to 130 ms and kept
  21 from 190 ms, so less than 120 ms is a fault ("I'm" and "I'll": 80 ms).
- **How it repairs.** The recorder says the lost word with a stress, or leaves the end as it is, and tries up to six times. The new
  recording is used only if it has less than half of the fault and Whisper does not newly hear another word. Otherwise the earlier one stays, and it
  is listed. A replaced one is kept in `preview/repaired/`.
- **What it never touches:** the texts in `approved.json`, what waits on the review page, and the letters. Sets are not heard: they are joined from single
  words, and again when one of these is replaced.
- **How good it is,** on 1,406 recordings that a person has judged: it finds 81% of the sentences that were rejected on the review page, and 63% of
  those that were replaced earlier. It doubts 3–7% of the good ones. With single words it finds about 34%: most of those were bad for reasons of taste, which
  no measurement knows. The length of the "I" is newer and not counted here.
- **Done on 30 December 2026** for all recordings of both voices: more than 1,000 replaced. The rest that `--audit` lists has no better
  version, or is a false alarm ("yeah", "Kyiv").
- **Normal in fast speech, so no fault:** a weak t, d, s or z next to another one ("went to", "does she"), "our" like "are", a short "a".
  These have their own limits in `findSoundFaults` (`sounds.mjs`).
- **Somebody hears a fault that it misses?** Measure this recording and some good ones, find what separates them, and add it to `findSoundFaults`. Then
  look at the numbers above again, run `--audit`, and `--fix` what is new. So the check learns from every complaint.

## Listen with both recognisers

`--listen` is for what the automatic check does not know: words that sound like another word, and a hiss. It only listens and changes nothing.
It takes about an hour for everything and was done for both voices in December 2026, so use it only after a new voice or a new method.

1. **Start it,** for all or for less: `--voice emma`, `--list grammar`, `--only "cook"`, or `--part 1/3` in three terminals.

   ```bash
   npm run voices -- --listen --only "cook"
   ```

   TinyASR hears every recording, and Whisper only what TinyASR doubts.

2. **Read the lists from the bottom:**

   | List | What to do |
   | --- | --- |
   | Probably wrong | Listen to all, after dropping the [false alarms](#what-the-recognisers-can-tell-you) |
   | A hiss at the end | Listen to all: "in" sounded like "ins", and both recognisers ignored it |
   | The first sound may be cut | Listen to all: the recognisers guess the missing sound |
   | Only TinyASR doubts | Look for an extra word at the end ("…, oh", "…, at"). The rest is mostly right |

3. **Make new versions** with `--repair`, and let a person choose on the [review page](#review-recordings).

What no check finds, like a weak "-er" or a doubled voice, is only found by a person.

Known and left as they are, because nothing better was found or nobody complained: Heart's doubled voice in "Do you want to join our team?", her
weak "-er", and 27 slightly abrupt starts. The hiss is measured only after soft endings (n, m, l, r, w, y, ng): after s, t or k it can't be told
from the sound itself.

## Fix a pronunciation

1. Record a trial of the whole sentence. It prints the sounds:

   ```bash
   npm run voices -- --say "Please close the door."
   ```

2. Correct it in `scripts/voices/pronunciation.mjs`:
   - `RESPELL`, the easy way: `{ find: /\bSpongeBob\b/g, say: 'Sponge Bob' }`. The learner never sees this spelling.
     A dash without spaces swallows the "I" after it ("No—I can't" → "No, can't"), so a rule adds them.
   - `SOUNDS`, for words with two pronunciations: replace the printed sounds. American (`a`) and British (`b`) sounds differ.
   - `PAST_READ`: sentences where "read" sounds like "red".
3. Repeat step 1 until it sounds right. Try a sentence with the other meaning too. Then record every text with this word
   again:

   ```bash
   npm run voices -- --again "close"
   ```

4. Commit `public/voices` and `pronunciation.mjs`, and deploy. A device that has played the old recording uses the
   new one from the second time.

**A rule changes every text that contains `word`,** but the recordings of the others stay as they are until someone records them
again. So search `src/data` for the words first, and limit the rule with `when: /^I want to win!$/` if other texts have them.

### No version is good

**First try without a rule.** Each `--try` makes one version, and nothing else changes. The text before the first `|` is only a name
for the page, so never put `sounds=` or `speed=` first: they are ignored there, without a message.

```bash
npm run voices -- --voice emma --repair "kyiv" --try "КИ-йіў | speed=0.85 | sounds=kˈɪjiw," --try "KEE-yiv | speed=0.9 | sounds=kˈiːjɪv."
```

| Change | What it does |
| --- | --- |
| `speed=0.85` | the voice speaks slower (below 1) or faster |
| `sounds=…` | says exactly these sounds, as `--say` prints them. The end matters: a comma ends softer than a period |
| `after=2` | said after the second sentence of `LEADS` |
| `quiet=8` | the last s, t, f or "dge" is 8 dB quieter |
| `keep=90` | the last s, t, f or "dge" is at most 90 ms long |
| `only=bent` | in a set, only this word is changed |

What to try for a comment, from the review in December 2026:

| The person says | Try | Approved by ear? |
| --- | --- | --- |
| unnatural or rushed, no version is good | `speed=0.75` to `0.85` and a comma at the end | yes: age, end, makes, booked, cows, giraffe. Sentences with `0.9`: "Good friends share …" |
| the last s is too strong, the t buzzes | not slower: that makes s and t longer. `speed=1`, `quiet=6` or `8`, for a t also `keep=90` | yes: tops, banks, got, bent. Slower was rejected |
| the last "dge" or "ch" is too strong | only `quiet=5` or `6`. With `keep=90` the end was cut | yes: edge, "We cleaned up the beach." |
| too slow | `speed=1.15` | yes: "You need good eyes to be a pilot." |
| too fast, no expression | `speed=0.88`, commas between the parts, "!" at the end | yes: "Not a tree nor a house …", "What do you want to eat for lunch?" (only slower) |
| too short | `speed=0.75` to `0.8` | yes: cents, end up, if. For "text" it was too slow, `0.93` was right |
| "I'd think" is heard as "I think" | a doubled d: `ˈaɪd` → `ˈaɪdd` | yes: "I'd think twice about buying a used phone." |
| a last "cts" is heard as "x": acts → "axe" | a space before "ts": `ˈækts` → `ˈæk ts`. `ˈækt ts` was good too, but second best | yes: acts (Heart) |
| words run together: "I shall" → "I swallowed" | a stress on the swallowed word: `ɪf aɪʃˌal` → `ˌɪf ˌaɪ ʃˌal`, `speed=0.9` | yes: "I wonder if I shall fall …" |
| a weak word is heard as another one: "had he" → "did he" | a stress on it, a lighter last word: `hˈæd hiː bˌɔːt` | chosen by the checks only |
| the r is missing (Emma: nor) | British English has no r there. If the person wants one: `nˈɔːɹ.` | not yet |

After the choice write "yes" or delete the row. If the text will be recorded again, also add the chosen sounds and speed to `SOUNDS` and
`SLOWER`, for this text only.

**Or change the stress with a rule.** This helped in nine of ten such cases; in the tenth, another sentence before
the text was enough.

1. `--say "the whole sentence"` prints the sounds: `ˈ` is a strong stress, `ˌ` a weak one.
2. Add a rule for this sentence to `SOUNDS`, for one voice (`voice: 'a'` or `'b'`), and run `--repair "the whole sentence"`.
   It uses the new rule. What helped:

   | Change | Example |
   | --- | --- |
   | stress the "I" or "we" at the start | `aɪ` → `ˈaɪ`, `wiː` → `wˈiː` |
   | a lighter stress, if the pause after "I" is too long | "I always take …": `ˈaɪ` → `ˌaɪ` |
   | a little more stress on a small word | "this", "has", "when", "that", "would", "made": `hɐz` → `hˌaz` |
   | a full vowel instead of a swallowed one | "snowman" `-mən` → `-mˌan`; "of the" `ɒvðə` → `ɒv ðə` |
   | a clear t | "Italy" `ˈɪɾəli` → `ˈɪtᵊli` |
   | a period instead of "!" | a calmer end; the learner still sees "!" |

3. Let the person choose, and try another change if it is still bad: two or three different ones are usually enough.
4. Put it in with `--use`, not with `--again`: that may take a version after another sentence than the chosen one. Keep the rule,
   or the next recording of this text is bad again. Delete the rules that were not chosen.

**Names:** find out how they are really said, for example in Wikipedia, and write that in the sounds that the trial prints. Kyiv
was read as one syllable and is now `kˈɪjiv`; Lviv was spelled out and is now `lvˈiv`. The exact Ukrainian ending (`w`) sounded
wrong in these voices ("K-U"), so let a person choose between two or three trials. Kyiv is [ˈkɪjiu̯] in Ukrainian
([Wikipedia](https://en.wikipedia.org/wiki/Names_of_Kyiv)), and about "KEE-yiv" in English
([NPR](https://www.npr.org/2022/01/25/1075357281/how-do-you-pronounce-kyiv)). For Emma the user chose `kˈɪjiːv.` with `speed=0.8` in
December 2026, with a clear v; `kˈɪjiv` was rejected.

Always listen to new sentences with: close, excuse, house, lead, live, lives, minute, object, present, read, record, tear,
use, wind, wound.

## Other changes

- **The app reads a new kind of text:** add it in `scripts/voices/texts.mjs`, exactly as it is passed to `speak(...)`. `--check` knows
  only the texts collected there. So after a new game, look at every `<SpeakButton text=…>`, `speak(…)` and `<LookupWords>` (each
  word can be tapped and heard). Without a recording a voice of the device reads the text, and nobody sees an error.
  New word lists are found automatically.
- **Another voice:** add it to `VOICES` in `scripts/voices/index.mjs` and `RECORDED_VOICES` in `src/utils/recordings.ts`, then
  run `npm run voices -- --voice <name>`. It takes many hours: read [Before a long run](#before-a-long-run) first.
  [List of voices](https://huggingface.co/hexgrad/Kokoro-82M/blob/main/VOICES.md)

## Emma

Emma (`bf_emma`) is in the app since December 2026. A person has listened to only a small part of her recordings, the automatic check to all of
them. Without `--voice`, all commands do both voices.

Tried and dropped: Piper (misheard too often, robotic), Amazon Polly (needs a bank card). Only American and British voices.

## Limits

GitHub Pages allows 1 GB per site; the two voices take about 500 MB, 100 new recordings about 1 MB. A third voice would leave little room. Git keeps every old
version, so record a whole voice again only if it is really needed.

`npm run deploy` adds and replaces recordings, but does not delete old ones from the site: with two voices there are too many
file names for one command (`spawn E2BIG`). The few old files do no harm. To delete a whole voice from the site, delete its
folder in the `gh-pages` branch of the site's repository.
