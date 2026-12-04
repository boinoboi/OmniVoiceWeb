# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
General audience, served equally: everyday local people on low-end Android phones with patchy internet
(some with limited English literacy), travelers and migrants who need to talk across languages face to face,
and students or people with reading/vision difficulty who need text read aloud or speech transcribed.

## Product Purpose
OmniVoice Web is an offline speech toolkit that runs entirely in the browser. The visitor loads it once while
online; after that, speaking text aloud (TTS), speech-to-text, text translation and voice translation all work
with no network, no account and no server. Success: a person on a cheap phone in airplane mode can type or
speak in their language and be understood in another.

## Positioning
Everything runs on the device: a quantized OmniVoice (Qwen3-0.6B masked-diffusion TTS, int4, ~280 MB) speaks
code-switched sentences (e.g. Hindi + Marathi + English in one sentence) in one consistent voice, alongside
Whisper speech-to-text and Opus-MT / NLLB-200 translation. Text and audio never leave the device.

## Operating Context
- Final-year diploma thesis (AISSMS Polytechnic, Computer Engineering, 2026-27) and an inter-college
  competition entry. Demo is both a laptop + projector walkthrough and a phone passed to judges in airplane mode.
- First visit downloads models (hundreds of MB, per feature, user-chosen); later visits are offline.
- WebGPU when available, WebAssembly fallback; low-end phones are slow and memory-limited.

## Capabilities and Constraints
- Features: Speak (TTS, code-switching, romanized-to-native transliteration, voice cloning with consent),
  Listen (speech-to-text), Translate (text), Converse (voice translation), Models (download/storage manager),
  Lab (diagnostics, results).
- Hosted as a static site on GitHub Pages; models fetched from Hugging Face and cached in the browser.
- Installable PWA; must work fully offline after first load.
- Interface text must be localizable into many languages (Hindi, Marathi, English and more); scripts include
  Devanagari, Latin and others; some right-to-left.
- Model weights: OmniVoice and NLLB are CC-BY-NC (non-commercial); site code MIT.

## Brand Commitments
- Name: OmniVoice Web.
- Visual constraint set by the user: Swiss minimalist (International Typographic Style), simple, designed
  first for mobile phones, then laptops and tablets.

## Evidence on Hand
- Measured: int4 backbone 280 MB, exact Whisper ASR (WER 0.00) on the test sentence, 2.56 s of audio produced on an
  RTX 3090 in-browser (docs/RESULTS.md, eval/results.json). No user testimonials or adoption numbers exist;
  do not invent them.

## Product Principles
1. Offline is the default state, not an error.
2. The phone in someone's hand is the primary device.
3. Honest about cost: show download sizes and device limits before asking for them.
4. Private by construction: nothing leaves the device.
5. Anyone can use it: plain words, any language, large targets.

## Accessibility & Inclusion
WCAG 2.1 AA. Large touch targets, screen-reader labels, low-literacy friendly wording, localized UI,
right-to-left support, reduced-motion respected.
