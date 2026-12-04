# OmniVoice Web — project guide

Thesis + inter-college competition project (AISSMS Polytechnic, CO5K, 2026-27). Fully offline,
in-browser speech toolkit: load once online, use forever offline. Core = OmniVoice code-switched TTS
(quantized, ONNX Runtime Web, WebGPU/WASM). Final version adds speech-to-text, text translation,
voice translation, installable PWA. Final submission: 2026-12-15.

Read first: `AGENTS.md` (model contract, gotchas, commands), then `docs/progress.md`,
`docs/decisions.md`, `docs/known-issues.md`.

## Folder map

- `src/engine/` — framework-free, worker-safe inference code (TTS pipeline, cache, memory, ORT setup)
- `src/worker/` — Web Worker entry points
- `src/ui/` — React components and hooks
- `public/` — static assets, web manifest, voices.json
- `scripts/` — node test/smoke/parity scripts (puppeteer-core, system Chrome)
- `tools/` — Python export/quantize/eval harness (venvs git-ignored)
- `eval/` — evaluation manifest + results
- `docs/` — plan, architecture, results, report material, progress/decisions/known-issues

## Commands

`npm run dev` · `npm run build` · `npm test` · `npm run lint` · `npm run smoke -- <url>`
