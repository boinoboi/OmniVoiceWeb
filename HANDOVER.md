# Handover — OmniVoice Web final version

Last update: 2026-12-14. Submission: **2026-12-15**. Read `AGENTS.md` (model contract, gotchas),
then `docs/progress.md`, `docs/decisions.md`, `docs/known-issues.md`.

## Where things are

- Repo: `/home/boi/Projects/OmniVoiceWeb`, branch **`final`** (HEAD `5efcacb`). **Not pushed.**
  `origin/main` is still the old pre-final version (`cd5e314`), which is what GitHub Pages serves.
- `/home/boi/Applications/Omni` is an older clone on `main`. It holds the user's untracked `PPTs/`,
  proposal `.md` and `seminar_ppt_guide.md`. Do not code there.
- Team: Pranav Jagtap (2456, systems/eval), Vinay Vijay Bankar (2407, browser runtime),
  Atharva Pramod Deshmukh (2433, model pipeline). Guide: Mrs. V. R. Sonar. AISSMS Polytechnic, CO5K.

## What the app does (all verified on 2026-12-05)

Offline PWA: open once online, then works with no network. Tabs (hash routes):
`#/speak` OmniVoice code-switched TTS · `#/listen` Whisper speech-to-text · `#/translate` Opus-MT / NLLB-200
· `#/converse` face-to-face voice translation (split screen, history in IndexedDB) · `#/models` downloads
and storage · `#/lab` device benchmark (TTS/ASR/MT load, TTFA, RTF, WER; CSV/JSON export).
First-run onboarding picks a device-sized offline pack. UI in 20 languages (RTL for ur/ar).

## Checks (run all before any commit)

```bash
npm run build && npm test && npm run lint          # 160 tests pass
npx vite preview --port 4173 &                     # then:
npm run smoke -- http://localhost:4173/            # SMOKE PASSED
npm run offline                                    # OFFLINE OK
npm run mobile                                     # 7 emulated devices, 0 FAIL
node --experimental-strip-types scripts/e2e-speech.mjs   # opus/nllb en->hi + whisper transcript
```
Real-GPU TTS / benchmark need a headful Chrome: `scripts/e2e-tts.mjs`, `scripts/bench-run.mjs`
(results in `eval/bench/desktop-rtx3090.{csv,json}`).

## Open work, in priority order

1. **Push + deploy** (needs the user's OK): `git push origin final`, then merge `final` into `main`
   and push. The Actions workflow deploys to https://boinoboi.github.io/OmniVoiceWeb/. Verify with
   `npm run smoke -- https://boinoboi.github.io/OmniVoiceWeb/`. Until pushed, the work exists only on this disk.
2. **Real low-end phone test**: Android with USB debugging, `node scripts/mobile.mjs --adb`
   (preview server running), then run Lab on the phone and export the CSV.
3. **Final report** `docs/final-report/FINAL_REPORT.md` (~16.6k words): 50 `[FILL]` (mostly phone /
   device numbers), 13 `[VERIFY]` (references), 16 `[CONFIRM WITH TEAM]` (role split, INT8 results,
   LRU, cost). Then convert to .docx in the college format (match the initiation report front matter).
4. Slides + demo script for the competition (projector + phone).

## Known results (do not re-measure unless asked)

- RTX 3090, in browser: TTS RTF ~0.93–1.9 warm, ~2.4–3 cold. TTFA == total (no streaming for short text).
- Whisper base en: exact. Whisper small hi-en WER 0.33; tiny is poor on Hindi.
- Opus-MT hallucinated on the fox sentence; NLLB was correct.
- The initiation report's "2.56 s" is audio duration, not generation time (report notes this).

## Gotchas (already paid for)

- Never `pkill -f`/`pgrep -f` a pattern in the same command (kills your own shell). Kill by PID.
- Unknown transformers.js dtype loads fp32 silently (NLLB = 3.5 GB). Test guards it.
- Stale service worker in a reused Chrome profile → lazy-chunk 404. Scripts bypass the SW.
- Set localStorage `ov.pack={"state":"skipped"}` in test scripts or onboarding blocks the UI.
- Node HF downloads are slow: prefetch with `hf download` into `node_modules/@huggingface/transformers/.cache/<id>`.
- Never bundle weights (OmniVoice, NLLB are CC-BY-NC). Keep the voice-cloning consent notice.
- Don't put the user's email or name in requests to outside services.

## Plan 2026-12-14 → 12-15

Phone on hand: Xiaomi Redmi Note 13 Pro+ (23090RA98I, 12 GB, Android 16, Chrome 159), adb over
Tailscale `100.114.235.13:5555`. Screen must be unlocked with Chrome in front, otherwise Chrome
exposes no `chrome_devtools_remote` socket and `mobile.mjs --adb` fails with `fetch failed`.

1. Deploy `final` → `main` (Pages). Smoke + offline against the live URL.
2. Phone run: `node scripts/mobile.mjs --adb` + Lab benchmark on the phone (live URL), export CSV to `eval/bench/`.
   Also test offline on the phone: install app, airplane mode, Translate + Listen.
3. Fill report `[FILL]` from bench CSVs; fix `[VERIFY]` refs; list `[CONFIRM WITH TEAM]` for the team.
4. Report → .docx (college format, initiation-report front matter).
5. Slides (~12) + 3-minute demo script (projector + phone, airplane-mode moment).
6. Final pass: rerun all checks, tag `v1.0-final`, update docs.
