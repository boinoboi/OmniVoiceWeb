# Speed measurements in Chrome

Machine: Intel i9-14900K, NVIDIA RTX 5060 Ti (16 GB), Chrome 159, Linux, nothing else running on that GPU.

| File | What it holds | Script |
|---|---|---|
| `results.csv` | Whisper Base and Small, Opus-MT, NLLB-200 (INT8): WASM with 1, 4 and 8 threads against WebGPU. Median of 5 warm runs | `run.mjs` |
| `tts.json` | Speak, Fast (16 steps) and Best (32 steps), three sentences, 5 runs each | `tts.mjs` |
| `converse.json` | Stage times of a Converse turn, 5 warm turns per setup. `speaking` includes playing the audio | `converse.mjs` |
