# Progress

## 2026-12-05
- Repo re-cloned on new PC. Baseline: 55/55 unit tests pass, build OK.
- Scope for final version agreed: PWA offline, speech-to-text, text translation (NLLB-200 + IndicTrans2,
  user picks), voice translation. Deadline 2026-12-15.

## Plan to 2026-12-15
1. (12-05..06) Foundation: PWA offline, speech engine (ASR+MT worker), tabbed shell.
2. (12-06..08) Feature UIs: Listen, Translate, Converse (speak → STT → MT → OmniVoice TTS), history (IndexedDB), model packs.
3. (12-08..10) Verification: real-GPU browser e2e, offline test, mobile emulation, metrics. IndicTrans2 stretch.
4. (12-10..14) Final report (docx/pdf), slides, demo script, README. 12-15 submit.

## 2026-12-05 (cont.)
- Done + verified: offline PWA (`npm run offline` → OFFLINE OK), speech engine (ASR + MT worker, reviewed, 7 race bugs fixed),
  Swiss mobile-first redesign (IBM Plex, DESIGN.md), device-matrix harness (`npm run mobile`, `--adb` for real phone).
  Checkpoint commit 7fa0569 on branch `final` (not pushed).
- In progress: Listen + Translate tabs, i18n (20 UI locales incl. hi/mr, RTL).
- Next: Converse tab (voice translation), history, real-GPU e2e, phone test, report.
- Commit 06e6c9c: Listen + Translate tabs (browser test en→hi "आज आप कैसे हैं?"), i18n 20 locales + RTL.
- In progress: Converse (face-to-face voice translation, history), i18n/mobile UX polish + Speak prefill prop.
- Commit 4005bfc: Converse (face-to-face interpreter, history), i18n all tabs, mobile UX polish, NLLB dtype fix.
  Speech e2e green in node: opus+nllb en→hi "आज आप कैसे हैं?", whisper-base exact transcript.
- In progress: real-GPU OmniVoice TTS browser e2e; offline-pack onboarding + install + system-voice fallback.
- Commit 339d7b6: Lab device benchmark (CSV/JSON export), final report draft (docs/final-report), tabbed smoke test.
- First real-GPU bench (RTX 3090): TTS RTF 2.4–3.0 (slower than real time), Whisper en WER 0, Whisper small hi-en WER 0.33.
- Commit 494506f: shared WebGPU adapter for speech worker, f16-aware policy, int8→wasm (3.4–7x faster on 3090).
- Commit c519ec3: impeccable a11y audit fixes (docs/audit-2026-12-05.md), main chunk 619→287 kB.
- Open small fixes: Speak click before transliteration chunk loads uses raw text; Converse per-turn Play/Copy names,
  sheet focus mgmt; "Remove other models" confirm. Waiting on user: deploy approval (push final→main), real phone via adb.
- Commit 5efcacb: Speak gated until transliteration loads ("Preparing…"), Converse a11y, prune confirm.
  Verified: build, 160 tests, lint, mobile matrix 0 FAIL, SMOKE PASSED, OFFLINE OK.

## 2026-12-14 (handover)
- No code changes 12-05..12-14. Branch `final` exists only locally (not on origin). Live site still old `main` (cd5e314).
- HANDOVER.md written for opencode. Remaining before 12-15: push/deploy (user approval), real phone run,
  fill report markers, .docx export, slides/demo script.

## 2026-12-31
- Live and checked: `scripts/qa-full.mjs` passes 24 of 24 on the published site, including Speak, Listen, Translate and Converse with the network blocked. 194 unit tests pass.
- App: Fast (16 steps) and Best (32), built-in guide voice for short text, language detection in Listen, working Cancel, Whisper Turbo recommended where it runs, multi-threaded WASM through `public/coi.js`, 20 complete locales.
- App: an open page survives a new deploy (`scripts/e2e-update.mjs`), Converse names the language on each button and waits for a freshly downloaded model to start.
- Data: `eval/study` (1,030 clips), `eval/guide` (780), `eval/speech-study` (recognition, translation, cascade), `eval/backend` (WASM against WebGPU, Speak and Converse times), `eval/listening` (test ready, no responses yet).
- Report builder: `docs/final-report/build/build.py`.
- 2027-01-01: live site checked again (24 of 24, smoke, 194 tests). Final slides (`docs/slides/build.py`) and demo script (`docs/guides/demo_script.py`) written. All work ran on the team's own PC, no cloud, no spend.
- Roles (initiation report): Atharva = model pipeline, Vinay = browser runtime, Pranav = systems, evaluation, deployment.
- Open for the team: listening-test responses, phone benchmark.
