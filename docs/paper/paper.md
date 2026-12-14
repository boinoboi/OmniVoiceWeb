# On-Device Multilingual Code-Switched Text-to-Speech Using Quantized OmniVoice

*Offline Voice Translation in the Browser with ONNX Runtime Web and WebGPU*

Pranav Jagtap, Vinay Bankar, Atharva Deshmukh. Diploma in Computer Engineering, AISSMS's Polytechnic, Pune, India.

Corresponding author: {EMAIL}

## Abstract

Speakers in India often mix two or three languages in one sentence, yet most text-to-speech (TTS) systems handle one language at a time and run on servers that need a network. We describe OmniVoice Web, a static website that runs a quantized OmniVoice model [1], a masked-diffusion TTS system on a Qwen3-0.6B backbone [2], entirely in the browser with ONNX Runtime Web [3] and WebGPU [4]. We found that the public ONNX export of OmniVoice uses a causal attention mask and therefore ignores the input text. Re-exporting the backbone with a full bidirectional mask restored the PyTorch reference behaviour, with a Whisper round-trip word error rate (WER) of 0.00 on the test sentence. Weight-only INT4 quantization shrank the backbone from 1.77 GB to 280 MB, a 6.3 times reduction, with the same transcription. Around the model we built an offline-first progressive web app that adds Whisper [5] recognition and Opus-MT [6] or NLLB-200 [7] translation, and a device-aware policy that picks WebGPU or WebAssembly per model. On one RTX 3090 desktop run, INT4 synthesis reached a real-time factor (RTF) of 0.91 to 1.16. Phone measurements are pending, quality evidence rests on one test sentence, and INT8 synthesis quality was not studied.

**Index Terms:** on-device text-to-speech, code-switching, quantization, ONNX Runtime Web, WebGPU, offline-first.


## I. Introduction


### Background

Many users in India switch languages inside one sentence. A message may begin in Hindi, continue in Marathi and finish with English nouns. Speech tools rarely handle this well. They usually assume one language per utterance, and the capable ones run on servers. A server needs a network, sends the user's text and voice to a third party, and costs money per request. These costs matter most for people on low-end phones with poor connectivity, the group this project targets.

OmniVoice [1] is a recent multilingual TTS model that accepts code-switched input. It generates discrete audio codes by masked diffusion. All target positions start masked, and a backbone network fills them in over 32 steps, in the manner of MaskGIT [8] with classifier-free guidance [9]. In FP32 the backbone alone is 1.77 GB, so running it locally needs strong compression and a runtime that fits in a browser tab.


### Problem statement

Given text that mixes languages, produce natural speech in one consistent voice, and extend the tool to speech recognition and translation, using only the user's own device after a one-time download. No server, account or network may be required afterwards.


### Research gap

Public ports already run OmniVoice in a browser or natively (Section II). We found no source that reported a check of the exported attention mask, none that combined recognition, translation and synthesis in one offline app, and none that gave a measured rule for choosing between WebGPU and WebAssembly per model. This is a statement about the sources we checked, not a survey claim.


### Objectives

1. Run OmniVoice end to end in a browser, with output that matches the PyTorch reference on a round-trip transcription check.
2. Reduce the backbone to a size a phone can plausibly hold, without losing task-level quality on the test sentence.
3. Add Whisper recognition and Opus-MT or NLLB-200 translation, and join them with TTS into a voice-translation mode that works offline.
4. Choose the execution backend (WebGPU or WebAssembly) per model and data type from measurement and adapter features.
5. Report load time, latency, RTF, WER and heap use, and list what remains unmeasured.


## II. Literature Review

**Neural TTS.** Recent systems generate discrete audio codes with a language-model-style backbone and decode them with a neural codec. OmniVoice follows this line with a Qwen3 backbone [2], an 8-codebook codec at 25 frames per second and a masked-diffusion loop at 24 kHz. The loop follows the iterative parallel decoding of MaskGIT [8] and mixes conditional and unconditional predictions with classifier-free guidance [9]. The Transformer [10] underlies the backbone and every other model we use.

**Recognition and translation.** Whisper [5] is a multilingual recognizer trained on large-scale weakly supervised data. Opus-MT [6] offers small bilingual models trained with the Marian toolkit [11]. NLLB-200 [7] is one model covering 200 languages. We use all three in the quantized ONNX builds distributed for Transformers.js [12].

**Browser inference.** ONNX Runtime Web [3] runs ONNX graphs through a WebAssembly backend and a WebGPU backend. WebGPU [4] exposes optional features such as `shader-f16`, which gates 16-bit float kernels. Not every adapter reports it, which shaped our design.

**Other OmniVoice ports.** Our project notes record public repositories that run OmniVoice in a browser or natively: a browser app with a main model near 2.3 GB, a research demo that documents the precision sensitivity of the diffusion loop and left INT8 listening tests pending, and a native GGML port. Table I summarizes how these and the component models compare with this work. A cell reads "not reported" when our notes do not state it.

**Table I.** Prior work and this project. Entries for browser ports come from project notes (`docs/PRIOR_ART.md`).

| System | Role | In browser | Covers |
|---|---|---|---|
| Whisper [5] | Recognition | via ONNX | STT only |
| Opus-MT [6] | Translation | via ONNX | MT only |
| NLLB-200 [7] | Translation | via ONNX | MT only, 200 languages |
| Browser OmniVoice app (~2.3 GB main model) | TTS | yes | TTS, cloning |
| Research demo, ORT Web | TTS | yes | TTS, parity tools |
| Native GGML port | TTS | no | TTS |
| This work | TTS, STT, MT | yes, offline | All three, Converse |

What is missing in the prior work, as far as our notes show: a check of the exported attention mask, a measured per-model backend policy, an offline toolkit joining recognition, translation and synthesis, and a stated quality check on code-switched input. This paper addresses the first three and starts the fourth with small test sets.


## III. Methodology and System Design


### System architecture

Fig. 1 shows the system. All inference runs in the user's browser, in two Web Workers. The inference worker holds the OmniVoice sessions. The speech worker holds Whisper and the translation models through Transformers.js [12]. The main thread renders the interface and posts commands. A service worker precaches the application shell and the runtime files, while model files sit in Cache Storage.

*[Figure 1: System architecture. All inference runs on the device in two Web Workers. Model files come from the browser cache after the first download.]*

The application has six areas. Speak runs TTS, including code-switched text, romanized-to-native transliteration (for example Hinglish to Devanagari) and consent-gated voice cloning. Listen runs speech-to-text. Translate runs text translation. Converse chains the three: speech is transcribed, translated and spoken in the target language. Models manages downloads and storage, and Lab shows diagnostics and results. Fig. 2 shows the Converse path: the recognizer, the translator and the synthesizer run in sequence on the same device, and each stage can use a different backend.

*[Figure 2: Converse voice-translation pipeline. Each stage runs locally and is placed on WebGPU or WASM by the device policy.]*

OmniVoice is exported as sub-models: an audio embedding encoder (token ids to 1024-dimensional embeddings), the LLM decoder (embeddings to hidden states), an audio heads decoder (hidden states to logits over 8 codebooks of 1025 entries, where id 1024 is the mask token) and a codec decoder (codes to a 24 kHz waveform). Cloning adds codec encoders. Opus-MT is per language pair, so the router uses a direct pair when one exists and otherwise pivots through English in two legs. NLLB-200 always translates directly.


### Experimental setup

Table II gives the hardware and software of the benchmark and development stack, and Table III lists the speech models.

**Table II.** Hardware and software specification.

| Item | Value |
|---|---|
| Machine | Linux desktop, i9-14900K, RTX 3090 (24 GB) |
| Browser reports | 32 cores, 32 GB memory |
| Browser | Chrome 155, cross-origin isolation off |
| TTS runtime | ONNX Runtime Web, WebGPU |
| Speech runtime | Transformers.js 4.3, WASM (q8) |
| WASM threads | 1 (as on GitHub Pages) |
| INT4 tooling | ORT 1.20.1, ONNX 1.16.2 |
| Reference | PyTorch (CUDA) with `omnivoice` |
| WER scorer | faster-whisper base, CPU, INT8 |
| Run date | 2026-12-04 |

**Table III.** Speech models in the application (sizes from `models.ts`).

| Id | Model | Type | Size | GPU only |
|---|---|---|---|---|
| asr-tiny | Whisper Base | q8 | 77 MB | no |
| asr-standard | Whisper Small | q8 | 250 MB | no |
| asr-best | Whisper Large v3 Turbo | q4f16 | 564 MB | yes |
| mt-lite | Opus-MT, per pair | q8 | about 80 MB | no |
| mt-global | NLLB-200 distilled 600M | q8 | 895 MB | no |

The benchmark used three sentences: an English pangram ("The quick brown fox jumps over the lazy dog."), a Hindi-English sentence and a Marathi-English sentence. Translation used three English sentences. The precision-ladder evaluation used the pangram only.


### Bidirectional re-export

Our first complete browser port produced audio that did not follow the input. Transcribing the output of the public export gave "Please, please, please, please, please." for the pangram, while the PyTorch reference transcribed exactly. The public `llm_decoder` uses the `GroupQueryAttention` operator with a two-dimensional causal mask. OmniVoice is a masked-diffusion model that attends over the whole sequence, so under a causal mask the target positions lose the context they were trained with. Table IV contrasts the two exports. Our script `tools/export_llm.py` re-exports the Qwen3 core with a four-dimensional all-zero additive mask. The graph has no `GroupQueryAttention` nodes, and with the full prompt and guidance it matched the reference transcription exactly.

**Table IV.** Effect of the attention mask on the pangram transcription (browser, with guidance).

| Export | Attention operator, mask | Transcription |
|---|---|---|
| Public (causal) | GroupQueryAttention, 2-D causal | "Please, please, please, please, please." |
| Ours (bidirectional) | Plain attention, 4-D all-zero additive | Exact match |


### Quantization

We quantize the backbone with weight-only block quantization into `MatMulNBits`, using ONNX Runtime 1.20, because the newer quantizer in version 1.30 failed with the error "must be 8-bit before packing". The INT4 graph keeps FP32 activations, so it needs no `shader-f16`. This is why INT4 is the browser default: on our test adapter FP16 could not run. Sizes are 1.77 GB (FP32), 885 MB (FP16) and 280 MB (INT4).


### Inference algorithm

Each step runs the backbone twice, once on the full conditional prompt and once on the unconditional input, which holds only the target region. Let $c$ and $u$ be the log-softmax of the conditional and unconditional logits and $w$ the guidance scale (2.0). The guided log-probability, with the mask id excluded before the arg-max, is

$$\ell = \operatorname{log\,softmax}\bigl(c + w\,(c-u)\bigr)$$

Time steps follow a shifted schedule. With $N=32$ steps, shift $t=0.1$ and $s=0,\dots,N$,

$$\tau_s = \frac{t\,(s/N)}{1+(t-1)(s/N)}$$

and the number of positions filled at step $s$ is $k_s=\lceil M(\tau_{s+1}-\tau_s)\rceil$, where $M=8T$ for $T$ target frames and 8 codebooks. The last step fills the remainder. Positions are chosen by a penalized, noised confidence score, where $p$ is the arg-max log-probability, $c$ the codebook index, $\lambda=5.0$ the layer penalty, $\theta=5.0$ the position temperature and $g$ Gumbel noise:

$$\mathrm{score}_{c,j} = \frac{p_{c,j}-\lambda c}{\theta} + g_{c,j}$$

Table V lists the generation parameters, and Algorithm 1 gives the loop. The clip length $T$ comes from a port of the reference rule-based duration estimator, which includes a boost for short text. For the pangram it estimates 64 to 65 frames against the reference's 66.

**Table V.** Generation configuration (reference defaults, ported unchanged).

| Parameter | Value | Role |
|---|---|---|
| steps $N$ | 32 | unmasking steps |
| guidance $w$ | 2.0 | classifier-free guidance |
| shift $t$ | 0.1 | schedule shaping |
| layer penalty $\lambda$ | 5.0 | lower codebooks first |
| position temp. $\theta$ | 5.0 | Gumbel noise scale |
| class temp. | 0.0 | greedy token choice |
| mask id | 1024 | mask token |
| codebooks | 8 | 25 frames/s, 24 kHz |

**Algorithm 1.** Guided masked-diffusion unmasking

```
input: prompt X (style, text, reference codes), frames T
init target region of X to MASK, M = 8*T
for s = 0 .. N-1:
    k = ceil(M * (tau[s+1] - tau[s]))      (remainder at last step)
    c = log_softmax(LLM_cond(X)),  u = log_softmax(LLM_uncond(X))
    lp = log_softmax(c + w*(c - u));  lp[MASK] = -inf
    pred = argmax(lp);  p = max(lp)
    score = (p - lambda*codebook)/theta + gumbel()
    score[already filled] = -inf
    write pred into the top-k scores of X (cond and uncond)
return codec_decode(X target region)  ->  24 kHz waveform
```


### Device-aware policy

The speech worker applies four rules from `devicePolicy.ts`, in order. (1) If every component uses an 8-bit integer type and the model is not WebGPU-only, run on WASM, even when WebGPU exists. (2) Otherwise, if WebGPU is present and either no component needs 16-bit floats or the adapter reports `shader-f16`, run on WebGPU. (3) If the model is WebGPU-only and neither case holds, refuse with an explicit error. (4) Otherwise use WASM. Rule 1 comes from a measurement in our decision log: INT8 speech models ran 3.4 to 7 times faster on WASM than on WebGPU on the RTX 3090. A code comment in the policy file quotes 1.4 to 5 times and appears out of date. The benchmark file in this paper holds only the WASM side of that comparison, so we cannot re-derive the ratio here (Section V). Algorithm 2 gives the rules as pseudocode. If WebGPU fails at load or run time, the worker retries on WASM. OmniVoice TTS needs WebGPU in practice (Section V), and the app falls back to the system voice without it.

**Algorithm 2.** Backend choice per speech model

```
input: model m, dtype d, hasWebGPU, hasF16
if all(d is 8-bit) and not m.webgpuOnly:  return WASM
if hasWebGPU and (not needsF16(d) or hasF16):  return WebGPU
if m.webgpuOnly:  return error("needs 16-bit float GPU / WebGPU")
return WASM
```


### Offline caching

A service worker (Workbox, auto-update) precaches the shell and applies a cache-first strategy to the runtime WASM files, which are served locally because Transformers.js defaults to a CDN. Model files live in Cache Storage and the app requests persistent storage. Downloads retry up to 24 times and resume with HTTP Range requests, because multi-gigabyte fetches from the model host were sometimes aborted by network changes. An onboarding planner computes the files and total size for the chosen languages and features, flags low-end devices (no WebGPU, or 4 GB of memory or less) and checks the storage quota. An idle releaser disposes sessions after 5 minutes without activity. Eviction is explicit (prune, per-model delete). Automatic LRU eviction is not implemented.


### Reproducibility

The code is public (`github.com/boinoboi/OmniVoiceWeb`, branch `final`). The re-export is `tools/export_llm.py`, the INT4 build is `tools/quantize_llm_legacy.py`, and the benchmark rows are in `eval/bench/desktop-rtx3090.csv` with the evaluation summary in `eval/results.json`. Parity runs through `npm run parity` and `npm run parity:gen`, and the end-to-end TTS check through `scripts/e2e-tts.mjs`. The hosted model files are on Hugging Face under `PranavBoi/omnivoice-web`. Model weights are fetched at run time and never bundled.


### Verification layers

Testing is layered. Table VI lists the layers, from unit tests to browser end-to-end runs. The layout and offline scripts emulate seven device profiles (Table VII). The emulation sets viewport, CPU throttle, reported memory and WebGPU availability, so it checks layout and offline behaviour only. It does not measure inference speed or memory on a phone.

**Table VI.** Verification layers.

| Layer | Tool | Checks |
|---|---|---|
| Unit | Vitest | engine and UI logic |
| Parity | `npm run parity`, `parity:gen` | ORT Web against the Python reference on golden vectors |
| Offline | `npm run offline` | offline reload renders the app shell |
| Layout | `npm run mobile` | emulated profiles, all routes, overflow, tap targets |
| TTS | `scripts/e2e-tts.mjs` | full OmniVoice run in Chrome |
| Speech | `scripts/e2e-speech.mjs` | Opus-MT, NLLB-200, Whisper in Node |
| Cloning | `scripts/e2e-clone.mjs` | in-browser cloning flow |

**Table VII.** Emulated device profiles used for layout and offline checks.

| Profile | Viewport | CPU | Memory, cores | WebGPU |
|---|---|---|---|---|
| lowend-android | 360 x 640 | 6x | 2 GB, 4 | removed |
| budget-android | 393 x 873 | 4x | 4 GB, 8 | removed |
| iphone-se | 375 x 667 | 2x | unset | unchanged |
| pixel-8 | 412 x 915 | 1x | unchanged | unchanged |
| ipad | 820 x 1180 | 1x | unchanged | unchanged |
| laptop | 1366 x 768 | 1x | unchanged | unchanged |
| desktop | 1920 x 1080 | none | unchanged | unchanged |


### Metrics

Load time is model initialization. Time to first audio (TTFA) is the time until the clip is available. Streaming was off in this run, so TTFA equals the total generation time $T_{\mathrm{gen}}$. With $A$ the audio duration,

$$\mathrm{RTF} = T_{\mathrm{gen}} / A$$

so RTF below 1 means faster than real time. Word error rate over a reference of $N$ words, with $S$ substitutions, $D$ deletions and $I$ insertions, is

$$\mathrm{WER} = \frac{S+D+I}{N}$$

and can exceed 1. For TTS, WER is computed on a faster-whisper transcript of the generated audio. For in-browser recognition it is computed against the reference text. Heap is `performance.memory.usedJSHeapSize`, which covers only the main-thread JavaScript heap and excludes workers, WASM and GPU memory, so it does not measure model memory. Each benchmark cell is one run with cache state uncontrolled, and there are no confidence intervals.


## IV. Results


### Precision ladder

Table VIII gives size and round-trip quality on the pangram. Every FP32, FP16 and INT4 variant, in Python and in the browser, reproduces the sentence with WER 0.00. At the task level the TypeScript port and the INT4 quantization are lossless for this input. Speech-band energy varies between variants without affecting intelligibility, so it is a diagnostic only. Fig. 3 shows the size reduction. The last two rows are failure cases: a very short input ("Hello world.", 35 frames) decodes to non-speech without a reference voice, and cloning from a synthetic reference leaks reference words.

**Table VIII.** Size and quality on the pangram. Clip is the length of the generated audio. Source: `eval/results.json`.

| Variant | Backbone | Runtime | Clip (s) | WER |
|---|---|---|---|---|
| PyTorch reference | n/a | CUDA | 2.64 | 0.00 |
| Python FP32 | 1.77 GB | CUDA | 2.64 | 0.00 |
| Python FP16 | 885 MB | CUDA | 2.64 | 0.00 |
| Python INT4 | 280 MB | tool | 2.64 | 0.00 |
| Browser FP32 | 1.77 GB | WebGPU | 2.56 | 0.00 |
| Browser INT4 | 280 MB | WebGPU | 2.56 | 0.00 |
| Browser INT4, "Hello world." | 280 MB | WebGPU | 1.44 | 2.00 |
| Python INT4, synthetic clone | 280 MB | tool | 2.40 | 0.57 |

*[Figure 3: Backbone size by precision. INT4 is 6.3 times smaller than FP32.]*


### Numerical parity

Table IX compares ONNX Runtime Web (WASM) with the Python CPU provider on the INT4 export. The LLM output has a large maximum absolute difference (1.04) but a relative difference of 6.4e-3 and cosine 0.99999. The codec stages agree closely: quantizer codes match exactly, and the acoustic encoder, semantic encoder and decoder differ by 4.0e-4, 1.4e-3 and 9.0e-4 relative.

**Table IX.** Operator parity, ORT Web (WASM) vs Python CPU, INT4 export.

| Sub-model | Max abs | Rel. | Cosine |
|---|---|---|---|
| audio embeddings encoder | 0.0 | 0.0 | 1.00000 |
| audio heads decoder | 7.25e-3 | 5.8e-3 | 0.99998 |
| LLM decoder (28 INT4 layers) | 1.04 | 6.4e-3 | 0.99999 |

A caution comes from the diffusion loop. For the greedy loop without guidance, logits matched at step 0 (cosine 0.999996), yet 83.59% of arg-max tokens agreed at that step and 40.5% after 32 steps. High logit similarity does not predict sequence agreement, so we use round-trip WER as the arbiter.


### TTS speed

Table X and Fig. 4 give INT4 on WebGPU. RTF was 1.16, 0.91 and 1.01 for the three sentences, so generation took about as long as the audio. The load time of 1307.5 ms was recorded for the first row only. The phone row is a placeholder.

**Table X.** TTS on desktop, INT4 on WebGPU. Source: `eval/bench/desktop-rtx3090.csv`.

| Sentence | Load (ms) | TTFA (ms) | Clip (s) | RTF | Heap (MB) |
|---|---|---|---|---|---|
| English | 1307.5 | 2960.8 | 2.56 | 1.157 | 8 |
| Hindi-English | n/a | 3096.4 | 3.40 | 0.911 | 8 |
| Marathi-English | n/a | 2996.3 | 2.96 | 1.012 | 9 |
| Phone, WebGPU | [PHONE RESULTS PENDING] |  |  |  |  |

*[Figure 4: TTS real-time factor, INT4 on WebGPU, RTX 3090. The dashed line marks RTF = 1. Single run per sentence.]*


### Recognition

Table XI gives Whisper on WASM with q8 weights, on three clips whose durations match the TTS clips. Base ran faster than real time (RTF 0.58 to 0.70) and Small ran at about twice real time (RTF 2.14 to 2.40). Small was more accurate on the code-switched clips (WER 0.33 and 0.75 against 1.11 and 0.88) and exact on English (Fig. 5). The Large v3 Turbo tier returned an error on this machine ("needs a GPU with 16-bit float support"), which matches the policy: the adapter lacked `shader-f16`. The Base transcript of the Hindi-English clip was in Urdu script, which explains a WER above 1.

**Table XI.** Whisper on WASM (q8), desktop. Source: `eval/bench/desktop-rtx3090.csv`.

| Model | Sentence | Time (ms) | RTF | WER |
|---|---|---|---|---|
| Base | English | 1792.0 | 0.700 | 0.00 |
| Base | Hindi-English | 1982.4 | 0.583 | 1.11 |
| Base | Marathi-English | 1792.8 | 0.606 | 0.88 |
| Small | English | 5483.5 | 2.142 | 0.00 |
| Small | Hindi-English | 7372.1 | 2.168 | 0.33 |
| Small | Marathi-English | 7094.9 | 2.397 | 0.75 |
| Large v3 Turbo | n/a | error | n/a | n/a |

*[Figure 5: Whisper on WASM: RTF (left axis, bars) and WER (labels) per sentence. Single run each.]*


### Translation

Table XII gives English-to-Hindi translation on WASM. Opus-MT took 154 to 349 ms per sentence after a 421.5 ms load. NLLB-200 took 1270 to 2511 ms after a 2712 ms load (Fig. 6). We did not score translation with a reference metric. One output shows a failure of the small model: for the pangram, Opus-MT rendered the word "quick" as the opening words of a well-known patriotic song, a hallucinated insertion. NLLB-200 gave a fluent sentence with one mistranslated word.

**Table XII.** English to Hindi translation on WASM (q8), desktop. Times exclude load.

| Engine | Load (ms) | S1 (ms) | S2 (ms) | S3 (ms) |
|---|---|---|---|---|
| Opus-MT (lite) | 421.5 | 348.5 | 154.4 | 167.3 |
| NLLB-200 (global) | 2712.0 | 2510.7 | 1270.3 | 1537.4 |

*[Figure 6: Translation latency per sentence (ms), Opus-MT and NLLB-200 on WASM.]*


### Other checks

In-browser voice cloning from a precomputed voice and from an uploaded 8.4 s clip both gave an exact transcription (WER 0.00). Encoding the uploaded clip took about 1.3 s on the RTX 3090. The project's unit tests, offline check, mobile-layout emulation and end-to-end scripts passed in the project log. These show that the code runs. They are not speed or quality evidence on phones.


## V. Discussion

**What the results mean.** The causal-mask finding is the most useful result for others, because it explains how a faithful-looking export can silently produce text-independent audio. The check is cheap: transcribe the output and compare it with the input. The INT4 result shows that a 280 MB backbone reproduces a reference sentence in the browser. The policy results show that the fastest backend depends on data type, not only on the presence of a GPU.

**Comparison with existing work.** The browser app in our notes ships a main model near 2.3 GB, while our backbone is 280 MB. The two sizes cover different file sets and are not a like-for-like comparison. We do not claim better speech quality than that app, because we did not compare them. What we add is the mask check, the offline recognition and translation, and the measured backend policy.

**RTF near or above 1.** On this single run, TTS on a high-end GPU generated audio at roughly real-time speed. The loop runs the backbone twice per step for guidance, and streaming was off, so the user waits for the whole clip. Sentence streaming and progressive loading should lower perceived latency, but we did not measure that. Lower-end devices are likely slower, and we state no numbers for them.

**Duration versus latency.** An earlier report called 2.56 s "generation time". That value is the length of the generated clip. Generation took 2960.8 ms (Table X).

**Edge cases.** Short input without a reference voice fails. Cloning from a synthetic reference leaks words (WER 0.57), and a long cloned paragraph reached WER 0.53 in the project log with rare proper nouns garbled. Opus-MT can insert text that was not in the source, and in a mode that speaks its output such an insertion is spoken aloud. We built no detector for it.

**Limitations.**

1. No phone results. Layout was emulated (viewport, CPU throttle, WebGPU removed), but emulation does not measure inference speed or memory. The phone row in Table X is a placeholder, and the main use case, a low-end phone offline, is untested for speed.
2. Narrow quality evidence. The INT4 and FP16 claim rests on one pangram scored with a base-size recognizer. We ran no UTMOS score, listening test or large code-switched set, and we did not study INT8 TTS quality.
3. Policy evidence. The 3.4 to 7 times speed-up for INT8 on WASM comes from the decision log, covers one GPU and one browser, and is not reproducible from the benchmark file here. Treat it as an observation on one machine.
4. Platform limits. OmniVoice TTS needs WebGPU: on devices without it the CPU loop made no progress in over five minutes, and the app stops it after 120 s. FP16 and Whisper Large v3 Turbo need `shader-f16`, which the test adapter lacked.
5. Licensing and ethics. OmniVoice and NLLB-200 weights are non-commercial, so the site never bundles them. Voice cloning needs a consent checkbox. The interface translations were not reviewed by native speakers.

**Threats to validity.** The round-trip WER uses a neural recognizer as the judge, so audio that the recognizer accepts may still sound unnatural, and a recognizer error can be counted against the synthesizer. Every benchmark cell is one run on one machine, with uncontrolled cache state, so differences of a few percent (for example RTF 1.01 against 0.91) are within what we would expect from run-to-run noise, and we draw no ranking from them. The code-switched test sentences are three short items, which is enough to show the pipeline runs but not to estimate error rates. The Whisper WER values on the code-switched clips also mix recognition error with script mismatch, so they indicate direction only.

**Latency of the full chain.** The three stages of Converse were timed separately and on different sentences. For utterances of 2.6 to 3.4 s, Whisper Base took about 1.8 s, Opus-MT about 0.35 s and INT4 TTS about 3.0 s, which sums to roughly 5 s. This is an estimate from independent runs and not an end-to-end measurement. It suggests that TTS dominates the chain on this machine.


## VI. Conclusion and Future Scope

We ran a code-switching, masked-diffusion TTS model fully in a browser. The public ONNX export of its backbone is causal and ignores the text. A bidirectional re-export fixed this and matched the PyTorch reference on a transcription check. A 280 MB INT4 backbone gave the same transcription on WebGPU. Around it we built an offline-first app that adds Whisper recognition and Opus-MT or NLLB-200 translation, and a policy that places each model on WebGPU or WebAssembly. On one RTX 3090 desktop run, TTS reached an RTF of 0.91 to 1.16.

Future work follows from the limits. First, measure TTFA, RTF and memory on real phones and laptops, with repeated runs. Second, run a controlled A/B of INT8 on WASM and WebGPU, and study INT8 and mixed-precision TTS quality with UTMOS and a larger Hinglish and Marathi-English set. Third, build a WASM-safe backbone so TTS works without WebGPU. Fourth, add progressive shard loading, measured streaming latency, automatic cache eviction and a check for hallucinated translations.


## Acknowledgment

The authors thank their guide, Mrs. V. R. Sonar, Department of Computer Engineering, AISSMS's Polytechnic, Pune, for guidance during the project.

## References

[1] k2-fsa, "OmniVoice," Hugging Face model card and code. [Online]. Available: https://huggingface.co/k2-fsa/OmniVoice

[2] A. Yang et al., "Qwen3 technical report," arXiv:2505.09388, 2025.

[3] ONNX Runtime developers, "ONNX Runtime." [Online]. Available: https://onnxruntime.ai

[4] World Wide Web Consortium, "WebGPU," W3C specification. [Online]. Available: https://www.w3.org/TR/webgpu/

[5] A. Radford et al., "Robust speech recognition via large-scale weak supervision," in Proc. Int. Conf. Mach. Learn. (ICML), 2023.

[6] J. Tiedemann and S. Thottingal, "OPUS-MT: Building open translation services for the world," in Proc. Eur. Assoc. Mach. Transl. (EAMT), 2020.

[7] NLLB Team, "No language left behind: Scaling human-centered machine translation," arXiv:2207.04672, 2022.

[8] H. Chang, H. Zhang, L. Jiang, C. Liu and W. T. Freeman, "MaskGIT: Masked generative image transformer," in Proc. IEEE/CVF Conf. Comput. Vis. Pattern Recognit. (CVPR), 2022.

[9] J. Ho and T. Salimans, "Classifier-free diffusion guidance," arXiv:2207.12598, 2022.

[10] A. Vaswani et al., "Attention is all you need," in Proc. Adv. Neural Inf. Process. Syst. (NeurIPS), 2017.

[11] M. Junczys-Dowmunt et al., "Marian: Fast neural machine translation in C++," in Proc. ACL Syst. Demonstrations, 2018.

[12] Hugging Face, "Transformers.js." [Online]. Available: https://huggingface.co/docs/transformers.js
