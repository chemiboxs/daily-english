# Notes for Claude Code

Daily Lingo: an English trainer for Ukrainian speakers of any age. Read [README.md](README.md) first.

- **Words and sentences:** follow [CONTENT-NOTES.md](CONTENT-NOTES.md). Examples must sound natural and real.
  A new word or expression needs a review in `scripts/content/reviewed.json` and a level (`npm run levels -- --update`), or the build stops.
- **Every change of English text in `src/data` needs new recordings:** `npm run voices`, then `npm run voices -- --check`. It uses the best settings, checks every
  recording and repeats bad ones by itself. No questions to the user are needed.
- **Recordings for some levels or tiles only:** `--level a1,c1`, `--tile words`, `--without shadowing`, see "Only some levels or tiles" in VOICE-RECORDINGS.md.
- **Recordings:** follow [VOICE-RECORDINGS.md](VOICE-RECORDINGS.md), and read "In short" and "Before you start" first. It has the commands, every
  known fault and what was tried. Don't write new scripts, and don't copy files into `public/voices` yourself. New lessons go into that file.
- **Faults in finished recordings:** `--audit` finds and `--fix` repairs a lost sound, a cut end or a sound too much, without a person. You cannot
  hear, and checks prefer things that people don't: so a voice, a speed or a tone is the user's choice, on the one review page (`--repair`, then
  `--answers`). Never record a whole voice again.
- **The user's choices stay:** `scripts/voices/approved.json` lists them. The commands keep it up to date; commit it with the recordings.
- The app has two recorded voices: Heart (American, the default) and Emma (British). Every new text is recorded for both.
- Only free tools, nothing that needs a bank card. No server: everything is stored in the browser.
- Don't add tests. Keep the documents short.
- Several sessions often work in this folder at once. Before you edit `src`, a document or `scripts/voices`, ask the others (`ListAgents`) what they
  are changing. Stage only your own files, and leave what is already staged.
- Don't commit, push or deploy unless the user asks. Save and restore `localStorage` when you try the app in a browser.
- "Reset progress" must not clear the weekly summary. Never reuse or change an `id` in `src/data`.
