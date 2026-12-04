# Known issues

- Two ONNX Runtime copies: app pins `onnxruntime-web@1.30.0`, `@huggingface/transformers@4.3.0`
  pulls `onnxruntime-web@1.31.0-dev`. Bundle bloat + possible WebGPU device conflicts.
- git `user.name`/`user.email` not set on this PC.
- Main JS chunk 714 kB (>500 kB warning); needs code-splitting.
- `pkill -f`/`pgrep -f` with a pattern that appears in the same shell command kills the calling shell (exit 144). Kill by PID or `lsof -t -i:<port>`.
- Node transformers.js fetch downloads from HF very slowly here; prefetch with `hf download ... --local-dir node_modules/@huggingface/transformers/.cache/<id>` before `scripts/e2e-speech.mjs`.
- transformers.js v4 dtype must be one of fp32/fp16/int8/uint8/q8/q4/q4f16/bnb4. Unknown values (e.g. 'quantized') silently load fp32. Guarded by the 'catalog dtypes' test.
- The initiation report's "2.56 s generation" is the audio clip duration (eval/results.json duration_s), not generation time. Final report corrects it; real generation time comes from the Lab benchmark.
- Real-GPU bench (eval/bench/desktop-rtx3090.csv, first run): speech worker used plain requestAdapter() and silently ran on wasm; NLLB on webgpu fails without shader-f16 (Cast f16); bench didn't pass ASR language. Fix in progress.
- A stale service worker in a reused Chrome profile serves the old index → lazy-chunk 404 after rebuild. Test scripts use setBypassServiceWorker(true).
- TTS has no streamed chunks for short text, so TTFA == total generation time.
