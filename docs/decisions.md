# Decisions

- 2026-12-05 — Final scope: offline PWA + STT + text translation + voice translation on top of TTS.
  Translation offers both NLLB-200 (global) and IndicTrans2 (Indian languages); user chooses which to download.
- 2026-12-05 — STT: Whisper via transformers.js in a dedicated speech worker. Tiers: whisper-base q8 (~77 MB),
  whisper-small q8 (~250 MB), whisper-large-v3-turbo q4f16 (~564 MB, WebGPU only).
- 2026-12-05 — Translation engines: "Lite" = Opus-MT per language pair (~75 MB/pair, pivot via English);
  "Global" = NLLB-200-distilled-600M quantized (~895 MB, 200 langs, CC-BY-NC). IndicTrans2 deferred to stretch:
  transformers.js lacks the architecture and only unvetted community ONNX exports exist.
- 2026-12-05 — Two ONNX Runtime copies kept, one per worker (TTS: app's 1.30; speech: transformers' 1.31-dev).
  transformers.js wasm served locally from `public/ort-tjs/` (its default is a CDN, which would break offline).
- 2026-12-05 — PWA via vite-plugin-pwa (generateSW). App shell precached; ORT wasm runtime-cached on first use;
  model files stay in the app's own caches (`omnivoice-models-v1`, `transformers-cache`). `navigator.storage.persist()` requested.
- 2026-12-05 — UI becomes a tabbed shell (hash routes): Speak, Listen, Translate, Converse, Models, Lab.
- 2026-12-05 — int8 (q8) speech models run on WASM even when WebGPU exists: measured 3.4–7x faster on RTX 3090
  (eval/bench/desktop-rtx3090.csv). WebGPU used for fp32/fp16/q4f16 only; f16 dtypes need adapter 'shader-f16'.
- 2026-12-31 — Speak offers Fast (16 steps) and Best (32); phones start with Fast. 16 steps: CER +0.005 [-0.003, 0.017] against 32,
  half the time (eval/study, eval/backend/tts.json). 8 steps are measurably worse and not offered.
- 2026-12-31 — Guide voice when no reference clip is given: Latin-only text always, Devanagari-only never, mixed and other scripts
  up to 75 frames. Short English failures 23/30 to 0/30 (eval/guide). The model generated both guide clips.
- 2026-12-31 — Listening model order: saved choice, offline pack, already on the device, then recommended (Turbo with shader-f16,
  Small for languages other than English, Base for English). Turbo lifts Hindi voice translation from 24.0 to 44.0 chrF++ (eval/speech-study).
- 2026-12-31 — INT8 backbone built and measured, not published: 500 MB with no measurable gain over INT4 at 280 MB.
- 2026-12-31 — PWA `registerType: 'prompt'` without a prompt: a new version takes over only after every open copy is closed.
  `autoUpdate` deleted the old files under an open page and its next tab went blank.
