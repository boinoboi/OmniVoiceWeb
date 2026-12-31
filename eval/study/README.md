# OmniVoice quantization study

1030 rows in `results.csv`, one per generated clip (plus 30 human recordings). 0 rows raised an error.
Failed or poor generations are kept.

## Design

| Part | What | Clips |
|---|---|---|
| A | 50 sentences (`sentences.json`): 10 en, 10 hi, 10 mr from the FLEURS test split, 10 Hindi-English and 10 Marathi-English authored | |
| B | Bidirectional backbone: FP32, FP16, INT8, INT4, 32 steps, seeds 0, 1, 2 | 600 |
| C | Public causal backbone (INT4), 32 steps, seed 0 | 50 |
| D | INT4 at 8 steps (seed 0), 16 and 24 steps (seeds 0, 1, 2). The 32-step arm is the INT4 row of B | 350 |
| E | The ASR judge on the original FLEURS recordings of the 30 monolingual sentences | 30 |

Only the backbone changes between precisions. Every condition uses the INT4 audio embeddings, INT4 audio heads
and FP32 Higgs decoder. CFG 2.0, t_shift 0.1, layer penalty 5, position temperature 5, greedy class choice,
no reference voice (auto voice). Input goes through ports of the app's `sanitize.ts` and `duration.ts`.
The generation loop is `tools/generate_cfg.py`, not the browser's TypeScript.

Sampling (seed 1234): FLEURS `raw_transcription`, 6 to 20 words, no digits, first recording of each sentence.
The 20 code-mixed sentences were authored for this study, grammar checked, with no formal native-speaker review.
The text of 2 of the 50 items (`hi-en-08`, `mr-en-08`, agreement errors) was corrected before analysis, and all
their conditions were re-run.

Sanity gate (`gate.json`): INT4 bidirectional transcribed "The quick brown fox jumps over the lazy dog." exactly.
The causal model did not (it produced a counting loop).

## Judge and metrics

- ASR: faster-whisper `large-v3`, float16, beam 5, temperature 0, language forced to the matrix language.
- Normalisation: NFC, lowercase, zero-width joiners removed, all punctuation and symbols (danda included) to
  space, whitespace collapsed. Numbers are not converted, so a digit written by Whisper counts as an error.
- WER and CER: edit distance over words or characters (spaces included), divided by reference length. Can exceed 1.
- `wer_tl`, `cer_tl` (code-mixed only): both sides romanised (Devanagari to IAST, diacritics dropped, a final
  schwa removed). English spelled in Devanagari still differs from English spelling, so this lowers that penalty
  and does not remove it.
- RTF: diffusion loop plus vocoder wall time divided by audio duration.
- Aggregation: seeds averaged per sentence, then mean and median with 95% bootstrap CIs (10,000 resamples over
  sentences, seed 0). Paired differences are per sentence.
- Clip failure: CER >= 0.5 (`cer_tl` for hi-en and mr-en), counted per clip.
- `int4_seed0` is the matched comparator for the single-seed runs (8 steps, causal).

## Reproduce

Download the FLEURS files and models into `tools/models/` (git-ignored):

```sh
uv venv --python 3.12 tools/.venv
uv pip install --python tools/.venv 'onnxruntime-gpu[cuda,cudnn]==1.32.0' onnx==1.24.0 onnx_ir numpy scipy soundfile \
    faster-whisper==1.2.1 'av==16.1.0' tokenizers huggingface_hub indic-transliteration==2.7.6
# faster-whisper resolves the CPU onnxruntime too; remove it, then reinstall the GPU build
uv pip uninstall --python tools/.venv onnxruntime onnxruntime-gpu
uv pip install --python tools/.venv onnxruntime-gpu==1.32.0
# CTranslate2 needs CUDA 12 libraries; kept apart from ORT's CUDA 13 (ASR runs in its own process)
uv pip install --python tools/.venv/bin/python --target tools/.venv/cu12 nvidia-cublas-cu12 nvidia-cudnn-cu12

hf download PranavBoi/omnivoice-web --local-dir tools/models/bidir
hf download onnx-community/OmniVoice-Onnx int4/audio_embeddings_encoder.onnx int4/audio_embeddings_encoder.onnx.data \
    int4/audio_heads_decoder.onnx int4/llm_decoder.onnx int4/llm_decoder.onnx.data int4/tokenizer.json \
    --local-dir tools/models
hf download onnx-community/OmniVoice-Onnx audio_tokenizer/higgs_decoder.onnx --local-dir tools/models
for l in en_us hi_in mr_in; do
  hf download google/fleurs --repo-type dataset --local-dir tools/models/fleurs data/$l/test.tsv data/$l/audio/test.tar.gz
done

# INT8 is not published; made from the FP32 graph (8-bit MatMulNBits)
tools/.venv/bin/python -c '
from onnxruntime.quantization.matmul_nbits_quantizer import MatMulNBitsQuantizer as Q
q = Q("tools/models/bidir/llm_decoder.onnx", bits=8, block_size=32, is_symmetric=True)
q.process()
q.model.save_model_to_file("tools/models/bidir/llm_decoder_int8.onnx", use_external_data_format=True)'

tools/.venv/bin/python eval/study/run_study.py    # resumable; GPU 1 by default
tools/.venv/bin/python eval/study/aggregate.py    # results.csv -> summary.json and tables
```

The `large-v3` model must already be in the Hugging Face cache (`Systran/faster-whisper-large-v3`).
WAVs go to `eval/study/wav/` (git-ignored).

Hardware: RTX 5060 Ti 16 GB (driver 620.85.02), i9-14900K, CachyOS. Python 3.12.13, ONNX Runtime 1.32.0
(CUDA EP), CTranslate2 4.9.5.

## Results in brief

Full tables: `python eval/study/aggregate.py`, or `summary.json`.

| Condition | Size (bytes) | WER | CER | Failed clips |
|---|---|---|---|---|
| FP32 | 1,766,249,857 | 0.383 | 0.214 | 1/150 |
| FP16 | 885,820,200 | 0.385 | 0.214 | 1/150 |
| INT8 | 499,708,661 | 0.373 | 0.209 | 0/150 |
| INT4 | 279,507,382 | 0.384 | 0.206 | 0/150 |
| Causal INT4 (seed 0) | 296,783,662 | 1.368 | 1.181 | 50/50 |
| INT4, 8 steps (seed 0) | | 0.428 | 0.244 | 1/50 |
| INT4, 16 steps | | 0.384 | 0.217 | 1/150 |
| INT4, 24 steps | | 0.386 | 0.214 | 0/150 |

INT4 minus FP32 over all 50 sentences: WER +0.001 [-0.016, 0.018], CER -0.008 [-0.020, 0.001].

## Unexpected results

- **The human recordings are not a ceiling for Marathi.** WER on FLEURS speakers is 0.865 for mr, higher than on
  the synthesised audio (0.61 to 0.66); CER is 0.199 against about 0.12. Hindi shows the same direction. Whisper's
  errors on Devanagari, word splitting included, dominate WER there. Do not read it as "TTS beats humans".
- INT4 Hindi WER is slightly worse than FP32: +0.020 [0.006, 0.035]. It is one of many comparisons with no
  multiple-comparison correction, and CER shows no difference (+0.003 [-0.000, 0.006]).
- `hi-en-04`, INT4, seed 0 fails at 8 and 16 steps (almost the whole sentence is missing) and passes at 24 and 32.
  Seeds 1 and 2 pass at 16.
- `en-1660` seed 0 lost the first half of the sentence with FP32. INT4 transcribed it exactly, so a single bad clip
  is not evidence about precision.
- On this GPU INT4 was slower than FP32 and FP16 (see timing below).

## Limitations

- An ASR transcript is a proxy for intelligibility. No listening test; naturalness and speaker quality are not measured.
- 10 sentences per language group: CIs are wide, and no difference found is not proof of equivalence.
- The code-mixed sentences are authored, few, and not formally reviewed by native speakers.
- **Timing is not clean.** The machine and GPU 1 were shared with the desktop, a browser backend benchmark
  (about 19:23 to 19:31) and other browser test runs after it. The extra 16 and 24 step seeds ran later than the
  32-step rows. Treat `gen_s` and RTF as indicative only. They are also CUDA timings, not browser or phone timings.
- Python reference loop on the CUDA EP. Browser (WebGPU or WASM) output can differ.
- Three seeds for the main ladder and the 16 and 24 step arms; one seed for causal and 8 steps.
