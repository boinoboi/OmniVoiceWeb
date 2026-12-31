# Related work: verification pass (2026-12-31)

Scope: every entry in docs/paper/refs.bib, every [VERIFY] item in docs/final-report/FINAL_REPORT.md references, 25 new papers, and the public ports in docs/PRIOR_ART.md. Each URL below was opened. Metadata came from the arXiv abs page (citation tags), ACL Anthology, PMLR, NeurIPS proceedings, W3C, ONNX Runtime and MDN pages, and Hugging Face cards. Summaries of new papers are from the arXiv abstract only, not the full body, so no numbers are quoted unless they appear in the abstract.

Verified bib: docs/paper/notes/refs_verified.bib (51 @entries, one per row below).

## Table: references (key | verified URL | summary | relation)

### Existing refs.bib and report references

| key | verified URL | summary | relation |
|---|---|---|---|
| omnivoice | https://arxiv.org/abs/2604.00688 | OmniVoice paper, 10 authors, submitted 1 Apr 2026. Zero-shot TTS over 600+ languages with a discrete non-autoregressive diffusion-LM style model. Body: 8-codebook tokens from the Higgs-audio tokenizer, Qwen3-0.6B backbone. | The model we port. Cite this, not only the model card. |
| omnivoice_hf | https://huggingface.co/k2-fsa/OmniVoice | Official model card and code; its tags list arXiv:2604.00688. | Code and weights source. |
| qwen3 | https://arxiv.org/abs/2505.09388 | Qwen3 technical report, 60 authors, May 2025. | Backbone family of OmniVoice (0.6B). |
| whisper | https://proceedings.mlr.press/v202/radford23a.html | Whisper, ICML 2023, PMLR 202, pp. 28492-28518. Weakly supervised multilingual ASR. | ASR used for round-trip WER. |
| opusmt | https://aclanthology.org/2020.eamt-1.61/ | OPUS-MT, EAMT 2020, pp. 479-480, Tiedemann and Thottingal. | Browser translation models (Xenova/opus-mt). |
| marian | https://aclanthology.org/P18-4020/ | Marian NMT toolkit, ACL 2018 system demos, pp. 116-121, 12 authors. | Toolkit behind OPUS-MT. |
| nllb | https://arxiv.org/abs/2207.04672 | NLLB-200 multilingual MT, 39 authors, 2022. | Distilled 600M model for text translation. |
| ort | https://onnxruntime.ai/docs/performance/model-optimizations/quantization.html | ONNX Runtime quantization guide. | Quantization method reference. |
| ort_web | https://onnxruntime.ai/docs/tutorials/web/large-models.html | ONNX Runtime Web guide to large models: external data and the 2 GB protobuf limit. | Justifies external data sharding. |
| webgpu | https://www.w3.org/TR/webgpu/ | W3C WebGPU, Candidate Recommendation Draft dated 16 Nov 2026. | Execution backend. |
| maskgit | https://arxiv.org/abs/2202.04200 | MaskGIT, Chang et al., 2022. Masked iterative parallel decoding for images. | Basis of masked-unmasking loop. Venue unconfirmed (see corrections). |
| cfg | https://arxiv.org/abs/2207.12598 | Classifier-free guidance, Ho and Salimans, 2022. Short version at NeurIPS 2021 workshop. | CFG term in the diffusion loop. |
| vaswani | https://proceedings.neurips.cc/paper/2017/hash/3f5ee243547dee91fbd053c1c4a845aa-Abstract.html | Transformer paper, NeurIPS 2017 (vol. 30). | Architecture background. |
| tjs | https://huggingface.co/docs/transformers.js | Transformers.js documentation. | Browser ML runtime option. |
| fastspeech2 | https://arxiv.org/abs/2006.04558 | FastSpeech 2, Ren et al. Non-autoregressive TTS with variance predictors. Venue ICLR 2021 per arXiv comment. | Non-AR TTS baseline family. |
| hifigan | https://arxiv.org/abs/2010.05646 | HiFi-GAN vocoder, Kong et al. GAN vocoder. NeurIPS 2020 per arXiv comment. | Vocoder background. |
| encodec | https://arxiv.org/abs/2210.13438 | EnCodec, Defossez et al., 2022. RVQ neural audio codec. arXiv comment says Preprint. | Codec background (OmniVoice uses Higgs codec instead). |
| llmint8 | https://proceedings.neurips.cc/paper_files/paper/2022/hash/c3ba4962c05c49636d4c6206a97e9c8a-Abstract-Conference.html | LLM.int8(), NeurIPS 2022 (vol. 35). Mixed-precision 8-bit matmul with outlier handling. | Quantization background. |
| gptq | https://arxiv.org/abs/2210.17323 | GPTQ, Frantar et al. One-shot weight-only 4-bit PTQ. ICLR 2023 per arXiv comment. | Weight-only quantization background. |
| indictrans2 | https://arxiv.org/abs/2305.16307 | IndicTrans2, Gala et al. MT for 22 scheduled Indian languages. Accepted at TMLR per arXiv comment. | Indic MT option for text translation. |
| sw | https://www.w3.org/TR/service-workers/ | W3C Service Workers, Candidate Recommendation Draft dated 11 Dec 2026. | Offline caching of model files. |
| appmanifest | https://www.w3.org/TR/appmanifest/ | W3C Web Application Manifest, Working Draft dated 04 Dec 2026. | Installable PWA. |
| mdn_cache | https://developer.mozilla.org/en-US/docs/Web/API/Cache | MDN, Cache API. | Offline model storage. |
| mdn_indexeddb | https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API | MDN, IndexedDB API. | Cache index and metadata storage. |
| mdn_pwa | https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps | MDN, Progressive web apps. | Install and offline background. |
| higgs | https://huggingface.co/bosonai/higgs-audio-v2-tokenizer | Model card for the Higgs Audio tokenizer (Boson AI). No paper linked. | Acoustic codec used by OmniVoice. Cite the card (see NOT FOUND). |

### New papers (25)

| key | verified URL | summary | relation |
|---|---|---|---|
| vall_e | https://arxiv.org/abs/2301.02111 | VALL-E (Wang et al., 2023) treats TTS as language modelling over discrete codec tokens and reports zero-shot voice cloning from a short prompt. Trained on about 60K hours of English. | Codec-LM TTS family. Our model is discrete but non-autoregressive, so VALL-E is the contrast case. |
| soundstorm | https://arxiv.org/abs/2305.09636 | SoundStorm (Borsos et al., 2023) generates codec tokens in parallel with confidence-based masked decoding. The abstract claims AudioLM-level quality with two orders of magnitude speedup. | Closest prior work to confidence-driven unmasking in our diffusion loop. |
| maskgct | https://arxiv.org/abs/2409.00750 | MaskGCT (Wang et al., 2024) is a zero-shot TTS that uses masked generative codec transformers, with no text-speech alignment or duration model. | Masked-codec TTS, same family as our iterative unmask step. |
| f5tts | https://arxiv.org/abs/2410.06885 | F5-TTS (Chen et al., 2024) is a non-autoregressive flow-matching DiT TTS that pads text to speech length. | Non-AR TTS baseline. Good comparison for quality vs. size. |
| e2tts | https://arxiv.org/abs/2406.18009 | E2 TTS (Eskimez et al., 2024) is a fully non-autoregressive zero-shot TTS built on infilling with a flow-matching mel generator, with no duration or alignment module. Accepted to SLT 2024 per arXiv comment. | Predecessor of F5-TTS. Shows the no-alignment idea that OmniVoice also relies on. |
| soundstream | https://arxiv.org/abs/2107.03312 | SoundStream (Zeghidour et al., 2021) is an end-to-end neural codec with a residual vector quantizer trained with adversarial and reconstruction losses. | Codec background for discrete audio tokens. |
| dac | https://arxiv.org/abs/2306.06546 | DAC (Kumar et al., 2023) is a universal audio codec with about 90x compression to 8 kbps, as stated in the abstract. | Alternative codec. Explains why codec choice matters for size. |
| awq | https://arxiv.org/abs/2306.00978 | AWQ (Lin et al., 2023) is activation-aware weight-only LLM quantization, aimed at on-device deployment. | Weight-only INT4 alternative in our quantization study. |
| smoothquant | https://arxiv.org/abs/2211.10438 | SmoothQuant (Xiao et al., 2022) moves quantization difficulty from activations to weights to enable W8A8 post-training quantization. | INT8 activation baseline. Relevant to static INT8 in the study. |
| fleurs | https://arxiv.org/abs/2205.12446 | FLEURS (Conneau et al., 2022) is an n-way parallel speech dataset in 102 languages with about 12 hours each, used for ASR, LangID and translation. | Multilingual test set candidate for Indic evaluation. |
| indicsuperb | https://arxiv.org/abs/2208.11761 | IndicSUPERB (Javed et al., 2022) is a speech benchmark for Indian languages, following the GLUE model. | Indic speech resource, cited for evaluation context. |
| utmos | https://arxiv.org/abs/2204.02152 | UTMOS (Saeki et al., 2022) is the UTokyo-SaruLab MOS predictor for VoiceMOS 2022, built as an ensemble. | Our automatic naturalness metric. Cite this for UTMOS. |
| seamless | https://arxiv.org/abs/2312.05187 | Seamless (Seamless Communication, 2023) is a streaming expressive speech translation family, with SeamlessM4T v2 as its base. | Large-model speech translation reference. Shows what a cloud-scale cascade looks like. |
| translatotron | https://arxiv.org/abs/1904.06037 | Translatotron (Jia et al., 2019) directly maps source speech spectrograms to target speech without text. | Direct speech-to-speech baseline. Contrast with our cascade. |
| translatotron2 | https://arxiv.org/abs/2107.08661 | Translatotron 2 (Jia et al., 2021) reports up to +15.5 BLEU over Translatotron and approaches cascade quality, per abstract. | Strong direct S2ST reference. |
| qdiffusion | https://arxiv.org/abs/2302.04304 | Q-Diffusion (Li et al., 2023) is post-training quantization tailored to diffusion models across timesteps. | Directly relevant to quantizing a diffusion-style TTS loop. |
| ptq_diffusion | https://arxiv.org/abs/2211.15736 | Post-training quantization on diffusion models (Shang et al., 2022), motivated by slow iterative noise estimation. | Second diffusion-PTQ reference, supports the precision study. |
| d3pm | https://arxiv.org/abs/2107.03006 | D3PM (Austin et al., 2021) defines discrete denoising diffusion with structured transition matrices. | Theory for discrete diffusion over codec tokens. |
| mdlm | https://arxiv.org/abs/2406.07524 | MDLM (Sahoo et al., 2024) shows simple masked discrete diffusion for language, with a simplified objective. | Masked diffusion over discrete tokens, the same family as OmniVoice's loop. |
| maskpredict | https://arxiv.org/abs/1904.09324 | Mask-Predict (Ghazvininejad et al., 2019) decodes in parallel by masking and re-predicting the least confident tokens. | Origin of iterative mask-and-regenerate decoding. |
| seedtts | https://arxiv.org/abs/2406.02430 | Seed-TTS (Anastassiou et al., 2024) is a large family of autoregressive zero-shot TTS models, evaluated on speaker similarity and naturalness. | Shows the evaluation standard (WER plus similarity) and that large models dominate. |
| mms | https://arxiv.org/abs/2305.13516 | MMS (Pratap et al., 2023) scales speech technology to over 1,000 languages and releases open models. | Low-resource multilingual baseline. Frames OmniVoice's language coverage claim. |
| webllm | https://arxiv.org/abs/2412.15803 | WebLLM (Ruan et al., 2024) is an in-browser LLM engine that runs a worker-thread backend on WebGPU via MLC and TVM. | Closest published precedent for in-browser WebGPU inference. |
| cmtts | https://arxiv.org/abs/2312.01103 | Joshi and Garera (2023) build code-mixed Hindi-English TTS for e-commerce voice bots, using transliteration of English text into Devanagari. Accepted at SPECOM 2023 per arXiv comment. | Direct precedent for Hinglish TTS. Our code-switch evaluation must differ from it. |
| sharma2020 | https://arxiv.org/abs/2010.05549 | Sharma et al. (2020) use augmented code-switched TTS data to improve Hindi-English ASR in low-resource settings. Interspeech 2020 per arXiv comment. | Shows TTS-as-augmentation for code-switch ASR. Useful for the limits discussion. |

## Corrections to existing entries

1. **omnivoice** (refs.bib): key was only the HF card. Add arXiv:2604.00688. Authors (10): Zhu, Han; Ye, Lingxuan; Kang, Wei; Yao, Zengwei; Guo, Liyong; Kuang, Fangjun; Han, Zhifeng; Zhuang, Weiji; Lin, Long; Povey, Daniel. Year 2026. The HF card is kept as omnivoice_hf.
2. **qwen3**: arXiv:2505.09388 confirmed, 60 authors. IEEE style is "A. Yang et al."
3. **whisper**: add PMLR details: ICML 2023, PMLR vol. 202, pp. 28492-28518.
4. **opusmt**: add pages 479-480 and EAMT 2020, Lisboa.
5. **marian**: add pages 116-121, DOI 10.18653/v1/P18-4020. Full author list is 12 names (refs.bib had "others").
6. **ort**: URL https://onnxruntime.ai/docs/ is too generic. Use the quantization page. Accessed 2026-12-31.
7. **webgpu**: report says "Candidate Recommendation Draft, 2025". The page says Candidate Recommendation Draft, 16 November 2026. Fix the date.
8. **maskgit** (report [7]): arXiv 2202.04200 authors confirmed. CVPR 2022 venue NOT confirmed. CVF open-access page returned 403 (bot block), and arXiv has no venue comment. Keep "[VERIFY]" until the CVF page can be checked by hand.
9. **cfg** (report [8]): arXiv:2207.12598 confirmed, authors Ho and Salimans. Venue: a short version appeared at the NeurIPS 2021 workshop on Deep Generative Models and Downstream Applications. The 2022 arXiv entry is correct as a preprint citation.
10. **encodec** (report [4]): authors confirmed (Defossez, Copet, Synnaeve, Adi). "Trans. Mach. Learn. Res., 2023" NOT confirmed. arXiv comment says Preprint, and OpenReview was bot-blocked. Cite as arXiv until checked.
11. **llmint8** (report [5]): authors confirmed (Dettmers, Lewis, Belkada, Zettlemoyer), NeurIPS 2022 vol. 35 confirmed. Title conflict: the NeurIPS page reads "GPT3.int8()", arXiv reads "LLM.int8()". Pick one and note it. The "[VERIFY author list]" tag can be removed.
12. **fastspeech2** (report [2]): ICLR 2021 per arXiv comment. Authors match. OpenReview blocked, so venue came from the arXiv comment only.
13. **hifigan** (report [3]): NeurIPS 2020 per arXiv comment. Authors match.
14. **gptq** (report [9]): ICLR 2023 per arXiv comment. Authors match (Frantar, Ashkboos, Hoefler, Alistarh).
15. **indictrans2** (report [16]): arXiv comment says "Accepted at TMLR". Authors match. Use journal form, year 2023 from the submission.
16. **ort_web** (report [11]): URL https://onnxruntime.ai/docs/tutorials/web/ exists. The large-model guidance is at .../tutorials/web/large-models.html and covers external data.
17. **sw** (report [19]): status is Candidate Recommendation Draft, 11 Dec 2026, not "Working Draft / Candidate Recommendation".
18. **appmanifest** (report [20]): Working Draft, 04 Dec 2026. The [VERIFY] status is now resolved.
19. **mdn_*** (report [21]): all three pages exist. Access date 2026-12-31.
20. **higgs** (report [24]): no paper found. Cite the HF card. OmniVoice's body cites a "Boson AI, Higgs Audio V2" GitHub reference, which was not opened.
21. **vaswani** (report [17]): NeurIPS 2017 confirmed through the proceedings page, which lists volume 30. The "[VERIFY]" tag can be removed.
22. **whisper / nllb / qwen3 / tjs** (reports [6], [15], [18], [22]): confirmed as written, with the detail above.

Not checked (report [1] and [25]): project repo and the Hugging Face namespace for our own work. They are our own resources, so we did not fetch them again. The GitHub repo page was opened once, and it exists. Confirm the HF repo names by hand.

## NOT FOUND

- **Higgs Audio V2 paper (report [24])**: no arXiv or venue paper found. Only the HF tokenizer card, which was opened, and the Boson AI blog, which was not located. Cite the card.
- **MaskGIT CVPR 2022 venue (report [7])**: not confirmed. CVF page returned 403. arXiv has the authors and date only.
- **EnCodec TMLR 2023 (report [4])**: not confirmed. OpenReview returned a bot challenge. arXiv says Preprint.
- **OpenReview pages for FastSpeech 2, GPTQ, EnCodec**: all bot-blocked. Venue claims rest on arXiv comments.
- **Specific measured numbers for code-mixed TTS (cmtts)**: a web snippet had a figure, but the arXiv abstract did not show one, so it is not quoted.
- **PRIOR_ART claims about vernacula**: "Netlify", "INT8 pending listening test", and "published quantized ONNX" are not on the repo page that was opened.
- **PRIOR_ART claims about onnx-community/OmniVoice-Onnx "int4 + fp16"**: the HF page text captured does not show these tags. It does show the base model is k2-fsa/OmniVoice and the license is Apache-2.0.
- **Prior-art 'exports' description for AFun9/Omnivoice-onnx**: the repo page exists but its description text was not captured.

## Prior-art ports (PRIOR_ART.md), checked separately

Not counted in the bib. Each URL was opened.

| project | verified URL | what the page confirms | corrections |
|---|---|---|---|
| Magkino/vocoloco_tts | https://github.com/Magkino/vocoloco_tts | Browser app, Apache-2.0, WebGPU engine, 600+ languages, f16 weights with f32 accumulation, log-softmax, CFG fusion and argmax on GPU. Speech-only download 1.2 GB, speech plus voice cloning 2.7 GB. Uses Gigsu/vocoloco-onnx (HF page opened). | PRIOR_ART says Chrome/Edge 113+. Page says Chrome or Edge 121+ for shader-f16. PRIOR_ART says ~2.3 GB main. Page gives 1.2 GB (speech) and 2.7 GB (speech + clone). |
| christopherthompson81/vernacula (web-demo) | https://github.com/christopherthompson81/vernacula | ONNX speech pipeline repo with a web-demo directory. Mentions OmniVoice IPA fine-tune with an export script. | Netlify, INT8 and "pending listening test" not on the page. Treat as unverified. |
| RabbitDaisuke/typed-voice | https://github.com/RabbitDaisuke/typed-voice | Browser PoC for OmniVoice, converted from a fine-tuned checkpoint. Says it does not use the compressed or GPTQ version. Repo description says it is still in progress. | "ORT-web engine at src/engine/omnivoice-engine.js" not confirmed. |
| AFun9/Omnivoice-onnx | https://github.com/AFun9/Omnivoice-onnx | Repo exists (name indicates ONNX export). | Description not captured. Treat as "exists, export claim unverified". |
| ServeurpersoCom/omnivoice.cpp | https://github.com/ServeurpersoCom/omnivoice.cpp | C++17 port of OmniVoice on GGML, 646 languages. | Confirmed. |
| FerrisMind/omnivoice-rs | https://github.com/FerrisMind/omnivoice-rs | Rust implementation of the OmniVoice inference model. | Confirmed. |
| onnx-community/OmniVoice-Onnx | https://huggingface.co/onnx-community/OmniVoice-Onnx | ONNX export, tagged as quantized from k2-fsa/OmniVoice, Apache-2.0. | "int4 + fp16" not confirmed from captured text. |

## Summary for the caller

- Bib entries: 51. Table rows with a verified URL: 51 (26 references, 25 new papers). Same keys in both.
- Prior-art ports: 7 checked. 2 confirmed in full, 5 partially confirmed or unverified.
