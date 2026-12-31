# Handover: OmniVoice Web

Last update: 2026-12-31. Read `AGENTS.md` (model contract, gotchas), then `docs/progress.md`,
`docs/decisions.md` and `docs/known-issues.md`.

## Where things are

- Work on branch `final`. A push to `main` deploys https://boinoboi.github.io/OmniVoiceWeb/ through GitHub Actions.
- Models are on Hugging Face. Never bundle weights (OmniVoice and NLLB-200 are CC-BY-NC). Keep the voice-cloning consent notice.
- `/home/boi/Applications/Omni` is an old clone. Do not code there.
- Local only, not pushed until the team decides: `docs/paper/v2` (new paper), `docs/guides` (study guides),
  current `docs/final-report` changes.

## Checks before a deploy

```bash
npm run build && npm test && npm run lint           # 194 tests
npx vite preview --port 4173 &
npm run smoke -- http://localhost:4173/             # SMOKE PASSED
npm run offline && npm run isolation && npm run mobile
node scripts/e2e-update.mjs                         # UPDATE OK
node scripts/qa-full.mjs http://localhost:4173/     # QA OK, needs a real GPU and downloads about 1.7 GB once
```
After the deploy, run `scripts/qa-full.mjs` again with the live URL.

## Open

1. Report blanks: course name and code, principal's name, Runpod use, actual spend.
2. Listening test: collect about 15 responses, save them in `eval/listening/responses.txt`, run `analyse.py`.
3. Lab benchmark on a real phone, and an airplane-mode run there.
4. Slides and demo script, then the tag `v1.0-final`.

## Gotchas

- Never `pkill -f` or `pgrep -f`. Kill by PID.
- Set localStorage `ov.pack={"state":"skipped"}` in test scripts, or onboarding covers the page.
- An unknown Transformers.js dtype loads fp32 silently. A test guards the catalogue.
- Do not put a team member's name or email in requests to outside services.
