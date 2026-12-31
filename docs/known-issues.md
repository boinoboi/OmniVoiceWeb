# Known issues

- Two ONNX Runtime copies: app pins `onnxruntime-web@1.30.0`, `@huggingface/transformers@4.3.0`
  pulls `onnxruntime-web@1.31.0-dev`. Bundle bloat + possible WebGPU device conflicts.
- Main JS chunk was 714 kB; now 287 kB after lazy transliteration + lazy speech worker (c519ec3).
- `pkill -f`/`pgrep -f` with a pattern that appears in the same shell command kills the calling shell (exit 144). Kill by PID or `lsof -t -i:<port>`.
- Node transformers.js fetch downloads from HF very slowly here; prefetch with `hf download ... --local-dir node_modules/@huggingface/transformers/.cache/<id>` before `scripts/e2e-speech.mjs`.
- transformers.js v4 dtype must be one of fp32/fp16/int8/uint8/q8/q4/q4f16/bnb4. Unknown values (e.g. 'quantized') silently load fp32. Guarded by the 'catalog dtypes' test.
- The initiation report's "2.56 s generation" is the audio clip duration (eval/results.json duration_s), not generation time. Final report corrects it; real generation time comes from the Lab benchmark.
- Real-GPU bench (eval/bench/desktop-rtx3090.csv, first run): speech worker used plain requestAdapter() and silently ran on wasm; NLLB on webgpu fails without shader-f16 (Cast f16); bench didn't pass ASR language. Fixed in 494506f.
- A stale service worker in a reused Chrome profile serves the old index → lazy-chunk 404 after rebuild. Test scripts use setBypassServiceWorker(true).
- TTS has no streamed chunks for short text, so TTFA == total generation time.
- After a deploy, a plain refresh still shows the old version. Close every tab of the app, then open it again.
- Marathi recognition is weak with every model (best CER 0.269), so voice translation from Marathi is unreliable.
- The natural voice needs WebGPU. Phone speed is not measured; one user found it very slow.
- LuaLaTeX has no working font loader on the development PC. Devanagari tables are printed to PDF through Chrome instead.
