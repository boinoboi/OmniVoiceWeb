# Known issues

- Two ONNX Runtime copies: app pins `onnxruntime-web@1.30.0`, `@huggingface/transformers@4.3.0`
  pulls `onnxruntime-web@1.31.0-dev`. Bundle bloat + possible WebGPU device conflicts.
- git `user.name`/`user.email` not set on this PC.
- Main JS chunk 714 kB (>500 kB warning); needs code-splitting.
