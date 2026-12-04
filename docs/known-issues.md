# Known issues

- Two ONNX Runtime copies: app pins `onnxruntime-web@1.30.0`, `@huggingface/transformers@4.3.0`
  pulls `onnxruntime-web@1.31.0-dev`. Bundle bloat + possible WebGPU device conflicts.
- git `user.name`/`user.email` not set on this PC.
- Main JS chunk 714 kB (>500 kB warning); needs code-splitting.
- `pkill -f`/`pgrep -f` with a pattern that appears in the same shell command kills the calling shell (exit 144). Kill by PID or `lsof -t -i:<port>`.
- Node transformers.js fetch downloads from HF very slowly here; prefetch with `hf download ... --local-dir node_modules/@huggingface/transformers/.cache/<id>` before `scripts/e2e-speech.mjs`.
- transformers.js v4 dtype must be one of fp32/fp16/int8/uint8/q8/q4/q4f16/bnb4. Unknown values (e.g. 'quantized') silently load fp32. Guarded by the 'catalog dtypes' test.
