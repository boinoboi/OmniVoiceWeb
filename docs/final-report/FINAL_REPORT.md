<!-- FINAL REPORT DRAFT. Source-of-truth rule: every number carries an HTML comment naming its file. [FILL]/[VERIFY]/[CONFIRM] markers are listed in OUTLINE.md. -->

<div align="center">

# A PROJECT REPORT ON

## “OmniVoice Web: On-Device Multilingual Code-Switched Text-to-Speech Using Quantized OmniVoice”

**PROGRAM CODE:** CO 5 K
**COURSE NAME:** [FILL: final capstone course name, as printed in the college format]
**COURSE CODE:** [FILL: final capstone course code]

**DEPARTMENT OF COMPUTER ENGINEERING**

(2026-2027)

**BY**

| Roll No. | Name of Students | Sign. |
|---|---|---|
| 2456 | Pranav Jagtap | |
| 2407 | Vinay Vijay Bankar | |
| 2433 | Atharva Pramod Deshmukh | |

**UNDER THE GUIDANCE OF**
Mrs. V. R. Sonar

AISSMS Polytechnic, Pune

</div>

<!-- Title, team and guide reused verbatim from /home/boi/Downloads/Project_Initiation_Report.pdf. Subtitle: the title is unchanged as approved; add expanded subtitle only if the guide asks [CONFIRM WITH TEAM]. -->

---

# VISION AND MISSION OF THE INSTITUTE

**VISION:**
Achieve excellence in quality technical education by imparting knowledge, skills and abilities to build a better technocrat.

**MISSION:**
M1: Empower the students by inculcating various technical and soft skills.
M2: Upgrade teaching-learning process and industry-institute interaction continuously.

# VISION AND MISSION OF THE COMPUTER DEPARTMENT

**VISION:**
“Enhance skills by providing value based technical education for fulfilling global needs in the field of computer engineering.”

**MISSION:**
M1: To provide quality education in computer engineering by improving psychomotor skills.
M2: To develop positive attitude, communication skills, team spirit and entrepreneurship.
M3: To develop awareness about societal and ethical responsibility for professionalism.

# PROGRAM OUTCOMES (POs)

- **PO1: Basic and Discipline specific knowledge:** Apply knowledge of basic mathematics, science and engineering fundamentals and engineering specialization to solve the engineering problems.
- **PO2: Problem analysis:** Identify and analyze well-defined engineering problems using codified standard methods.
- **PO3: Design/ development of solutions:** Design solutions for well-defined technical problems and assist with the design of systems components or processes to meet specified needs.
- **PO4: Engineering Tools, Experimentation and Testing:** Apply modern engineering tools and Appropriate technique to conduct standard tests and measurements.
- **PO5: Engineering practices for society, sustainability and environment:** Apply appropriate Technology in context of society, sustainability, environment and ethical practices.
- **PO6: Project Management:** Use engineering management principles individually, as a Team member or a leader to manage projects and effectively communicate about well-defined engineering activities.
- **PO7: Life-long learning:** Ability to analyse individual needs and engage in updating in the context of technological changes.

# PROGRAM SPECIFIC OUTCOMES (PSO)

The Diploma in Computer Engineering will prepare students to attain:

- **PSO 1:** Use state-of-the-art technologies for operation and application of computer software and hardware.
- **PSO 2:** Maintain computer engineering related software and hardware systems.

---

# CERTIFICATE

This is to certify that Group Project entitled “OmniVoice Web: On-Device Multilingual Code-Switched Text-to-Speech Using Quantized OmniVoice” has been completed under [FILL: final capstone course name] for the Computer Engineering Department, Batch 2026-27.

The members of the team:

| Roll No | Student Name | Enrollment Number |
|---|---|---|
| 2456 | Pranav Jagtap | 24211080386 |
| 2407 | Vinay Vijay Bankar | 25211080395 |
| 2433 | Atharva Pramod Deshmukh | 25211080399 |

| Sign of Project guide | Signature of Project coordinator |
|---|---|
| Mrs. V. R. Sonar | Dr. A. N. Gedam |

| Head of Department | Principal |
|---|---|
| Prof. V. N. Kukre | [FILL: Principal name, as printed in the college format; the initiation report leaves it blank] |

<!-- Names and enrollment numbers copied from the initiation report certificate page. -->

---

# ACKNOWLEDGEMENT

We take this opportunity to express our sincere gratitude to our project guide, Mrs. V. R. Sonar, for her valuable guidance, constant encouragement and technical direction throughout the development of our project, “OmniVoice Web: On-Device Multilingual Code-Switched Text-to-Speech Using Quantized OmniVoice”.

We are thankful to Mrs. P. P. Bastawade, Subject Teacher of the Seminar and Project Initiation course, for her support and for reviewing our work at every stage of the initiation process, which gave this project its foundation.

We sincerely thank the Capstone Project Co-Ordinator Prof. A. N. Gedam and the Head of the Computer Engineering Department, Prof. V. N. Kukre, for providing the platform, laboratory resources and timely suggestions that helped us shape and complete this project.

We are also grateful to the management and the Principal of AISSMS Polytechnic, Pune, for providing an excellent academic environment and the facilities required for our work.

Finally, we thank our families, friends and the open-source community behind OmniVoice, ONNX Runtime, Hugging Face, Transformers.js, Whisper, Opus-MT and NLLB, whose work made this project possible.

Pranav Jagtap
Vinay Vijay Bankar
Atharva Pramod Deshmukh

<!-- Reused from the initiation report with tense updated and the open-source list extended with the libraries added since. Subject-teacher line retained; confirm it still applies [CONFIRM WITH TEAM]. -->

---

# ABSTRACT

Multilingual Indian users switch between languages inside a single sentence, yet most text-to-speech (TTS) engines handle one language at a time. OmniVoice, a 0.6-billion-parameter diffusion-based TTS model, handles this code-switching well, but it occupies about 1.77 GB in FP32 and normally needs a GPU server. <!-- 1.77 GB: docs/RESULTS.md, README.md -->

This project presents OmniVoice Web, a static website that runs a quantized OmniVoice entirely inside the browser using ONNX Runtime Web with WebGPU. During the work the team found that the publicly available ONNX export of the model uses causal attention and therefore ignores the input text; the backbone was re-exported with a full bidirectional attention mask, the 32-step classifier-free-guidance unmasking loop was ported to TypeScript, and the backbone was quantized to INT4. The resulting 280 MB model reproduced the PyTorch reference with a Whisper round-trip word error rate of 0.00 on the test sentence, at 6.3 times smaller than FP32. <!-- docs/RESULTS.md; eval/results.json -->

Beyond the initiation scope, the project grew into an offline speech toolkit. It now also provides speech-to-text (Whisper through Transformers.js), text translation (Opus-MT language pairs and NLLB-200), and a face-to-face voice-translation mode called “Converse” that chains speech recognition, translation and OmniVoice synthesis. The application is an installable Progressive Web App (PWA) with an offline-pack onboarding flow, a 20-language user interface with right-to-left support, and a Swiss-style, mobile-first design. After a one-time download, all features work without a network, an account or a server, and no text or audio leaves the device. The report documents the requirements, design, implementation, testing and results, and lists the measurements that remain to be taken on physical devices. <!-- docs/progress.md; PRODUCT.md -->

**Keywords:** on-device text-to-speech, code-switching, ONNX Runtime Web, WebGPU, quantization, Whisper, NLLB-200, Opus-MT, Progressive Web App, offline-first.

---

# INDEX

| Chapter | Topics | Page No. |
|---|---|---|
| | Certificate, Acknowledgement, Abstract, List of Figures, List of Tables | [FILL after conversion] |
| 1 | **Introduction** | [FILL] |
| | 1.1 Idea of Project | |
| | 1.2 Motivation of Project | |
| | 1.3 Brief Description | |
| | 1.4 Need of the Project | |
| | 1.5 Objectives | |
| | 1.6 Scope | |
| | 1.7 Organization of the Report | |
| 2 | **Literature Survey** | |
| | 2.1 Literature Survey for Problem Identification | |
| | 2.2 Comparison of Existing Approaches | |
| | 2.3 Summary of the Survey and Knowledge Gap | |
| 3 | **Problem Statement and Requirements** | |
| | 3.1 Problem Statement | |
| | 3.2 Stakeholders | |
| | 3.3 Functional Requirements | |
| | 3.4 Non-Functional Requirements | |
| | 3.5 Software Requirements | |
| | 3.6 Hardware Requirements | |
| | 3.7 Constraints, Assumptions, Ethical and Licensing Considerations | |
| 4 | **System Design** | |
| | 4.1 Architecture | |
| | 4.2 Module Decomposition | |
| | 4.3 Data Flow Diagrams | |
| | 4.4 UML Diagrams | |
| | 4.5 Data Design | |
| | 4.6 User Interface Design | |
| 5 | **Implementation** | |
| | 5.1 Model Pipeline | |
| | 5.2 Browser Runtime | |
| | 5.3 Speech Engine | |
| | 5.4 Offline PWA and Caching | |
| | 5.5 Memory Manager | |
| | 5.6 Internationalization | |
| | 5.7 Key Algorithms | |
| | 5.8 Technology Stack | |
| | 5.9 Team Roles | |
| 6 | **Testing** | |
| | 6.1 Test Strategy | |
| | 6.2 Unit Tests | |
| | 6.3 End-to-End and Device Tests | |
| | 6.4 Test Cases | |
| 7 | **Results and Discussion** | |
| 8 | **Conclusion, Limitations and Future Scope** | |
| | References | |
| | Appendix A: User Manual | |
| | Appendix B: Deployment Guide | |
| | Appendix C: Model Export and Evaluation Commands | |
| | Appendix D: Glossary | |

---

# LIST OF FIGURES

| Fig. No. | Title | Page |
|---|---|---|
| 1.1 | Feature overview of OmniVoice Web | [FILL] |
| 4.1 | System architecture | |
| 4.2 | Module decomposition | |
| 4.3 | Data flow diagram, level 0 | |
| 4.4 | Data flow diagram, level 1 | |
| 4.5 | Use-case diagram | |
| 4.6 | Sequence diagram: Speak (text to speech) | |
| 4.7 | Sequence diagram: Converse (voice translation) | |
| 4.8 | Component diagram | |
| 4.9 | Activity diagram: first run and offline pack | |
| 4.10 | Data storage map | |
| 5.1 | Causal versus bidirectional attention export | |
| 5.2 | Masked-diffusion generation loop | |
| 5.3 | Translation routing | |
| 5.4 | Offline serving path (service worker) | |
| 5.5 | Resumable model download | |

# LIST OF TABLES

| Table No. | Title | Page |
|---|---|---|
| 1.1 | Team members and responsibilities | [FILL] |
| 2.1 | Summary of literature | |
| 2.2 | Comparison of existing approaches | |
| 3.1 | Functional requirements | |
| 3.2 | Non-functional requirements | |
| 3.3 | Software requirements | |
| 3.4 | Development hardware | |
| 3.5 | End-user device requirements | |
| 4.1 | Module responsibilities | |
| 4.2 | Application tabs and routes | |
| 4.3 | Client-side data stores | |
| 4.4 | OmniVoice model profiles | |
| 4.5 | Design tokens | |
| 5.1 | OmniVoice ONNX sub-models | |
| 5.2 | Generation configuration | |
| 5.3 | Speech model catalogue | |
| 5.4 | Technology stack | |
| 5.5 | Team roles after the project grew | |
| 6.1 | Unit tests by file | |
| 6.2 | Automated end-to-end scripts | |
| 6.3 | Emulated device profiles | |
| 6.4 | Test cases | |
| 7.1 | Size and quality across the precision ladder | |
| 7.2 | Operator parity (WASM vs CPU reference) | |
| 7.3 | Voice cloning results | |
| 7.4 | Speech engine end-to-end results | |
| 7.5 | Device matrix: TTS speed and memory | |
| 7.6 | Device matrix: speech and translation | |
| 7.7 | Initiation quality gates versus outcome | |

---

# CHAPTER 1: INTRODUCTION

## 1.1 Idea of Project

The idea is to build OmniVoice Web, a fully client-side speech toolkit whose core is text-to-speech that speaks code-switched text (for example Hindi, Marathi and English mixed in one sentence) without sending any text or audio to a server. A quantized version of the OmniVoice model is exported to ONNX, reduced to about 280 MB with INT4 weights, and executed by ONNX Runtime Web on the user’s GPU through WebGPU. <!-- 280 MB: docs/RESULTS.md, README.md --> The same page also converts speech to text, translates text between languages, and translates spoken conversation, all on the device and all usable offline after a first online visit. <!-- PRODUCT.md "Product Purpose" -->

## 1.2 Motivation of Project

- **Natural code-switching:** people in India routinely mix languages, but language-segmented TTS engines sound broken when they meet a mixed sentence.
- **Heavy models:** the original model is about 1.77 GB in FP32 and GPU-bound, which excludes ordinary phones and laptops. <!-- docs/RESULTS.md -->
- **Privacy and offline use:** text typed by a student, patient or customer should not need to leave the device, and a static page can keep working without a network once cached.
- **Low cost:** a static site hosted on GitHub Pages with model files on Hugging Face needs no inference server. <!-- AGENTS.md "Repo / deployment" -->
- **Face-to-face communication:** travellers, migrants and local people on low-end phones with patchy internet need to talk across languages without a cloud service. <!-- PRODUCT.md "Users" -->

## 1.3 Brief Description

OmniVoice uses a Qwen3-0.6B backbone that predicts audio tokens through a 32-step masked-diffusion loop with classifier-free guidance (scale 2.0). The tokens are decoded by the Higgs Audio V2 codec (8 codebooks, 24 kHz output). <!-- docs/ALGORITHM.md; AGENTS.md "Model contract" --> After the bidirectional-attention re-export and INT4 quantization, the model shrinks from 1.77 GB (FP32) to 885 MB (FP16) and 280 MB (INT4), a 6.3 times reduction, while the Whisper-measured word error rate stayed at 0.00 on the test sentence. <!-- README.md results table; docs/RESULTS.md -->

Since the initiation report, the application has been extended with four further capabilities:

1. **Listen:** offline speech-to-text using Whisper models run through Transformers.js.
2. **Translate:** offline text translation using Opus-MT language-pair models (lite) or NLLB-200 distilled 600M (global, 200 languages).
3. **Converse:** a face-to-face interpreter that records speech, transcribes it, translates it and speaks the result with OmniVoice, keeping a local history.
4. **Installable offline PWA:** a service-worker-based app shell, an offline-pack onboarding flow that lets the user choose languages and features before downloading, a 20-language interface with right-to-left support, and a Swiss, mobile-first visual design.

<!-- docs/decisions.md 2026-12-05 entries; docs/progress.md; PRODUCT.md "Capabilities and Constraints" -->

**Fig. 1.1: Feature overview of OmniVoice Web**

```mermaid
flowchart LR
    U([User]) --> SP[Speak<br/>text to speech]
    U --> LI[Listen<br/>speech to text]
    U --> TR[Translate<br/>text to text]
    U --> CO[Converse<br/>voice to voice]
    CO --> LI
    CO --> TR
    CO --> SP
    U --> MO[Models<br/>download and storage]
    U --> LA[Lab<br/>diagnostics and results]
    SP --- OV[(OmniVoice int4)]
    LI --- WH[(Whisper)]
    TR --- MT[(Opus-MT / NLLB-200)]
```

<!-- Tabs: PRODUCT.md "Capabilities and Constraints"; src/ui/tabs/*.tsx; Converse chain: docs/progress.md -->

## 1.4 Need of the Project

Speech interfaces are becoming the default way many people interact with phones, learning apps and accessibility tools. In India, spoken content is rarely monolingual: a sentence such as a Hindi instruction with English technical terms, or a Marathi sentence with an English brand name, is entirely normal. A TTS engine that must be told in advance which language to use reads such text with the wrong pronunciation, an unnatural accent shift, or fails completely.

At the same time, the best current models are large. Running them needs a GPU server, a monthly cloud bill and an internet connection, and every sentence the user types is sent to a third party. For schools, small clinics, rural kiosks and individual developers this is expensive and raises privacy concerns. A model that runs inside the browser removes the server, the recurring cost and the privacy risk together.

- **Technical need:** compress a 1.77 GB model to a size and memory footprint that a browser tab can hold without crashing.
- **Usability need:** one page, no account, installable, works after the first visit even without internet.
- **Inclusion need:** a phone in airplane mode should let a person type or speak in their language and be understood in another; the interface itself must be available in many languages, including right-to-left scripts. <!-- PRODUCT.md "Product Purpose" -->
- **Research need:** a reproducible study that reports size, quality and speed together on real devices, which is missing in existing literature.

## 1.5 Objectives

1. To study the OmniVoice and Higgs Audio V2 inference paths and record baselines.
2. To export parity-verified ONNX graphs and, where the public export is unfaithful, re-export them correctly.
3. To produce FP16 and INT4 backbone variants and a size, quality and speed comparison table.
4. To implement the complete OmniVoice inference algorithm (prompt, classifier-free guidance, schedule, unmasking) in TypeScript for ONNX Runtime Web with WebGPU.
5. To build a download, cache and memory manager that makes large models usable in a browser tab.
6. To add offline speech-to-text, text translation and voice translation on top of the TTS engine.
7. To deliver an installable offline PWA with a localized, accessible, mobile-first interface.
8. To test on desktop and mobile profiles and report quality, speed and memory.

<!-- Objectives 1-3 and 8 follow the initiation report section 3.2; 4-7 are the growth recorded in docs/progress.md and docs/decisions.md. -->

## 1.6 Scope

**In scope:** OmniVoice and Higgs architecture study; ONNX export with parity checks; precision ladder (FP32, FP16, INT4); TypeScript browser runtime with WebGPU; download, cache and memory management; voice cloning from a user-provided reference clip with a consent notice; offline speech-to-text; offline text translation; voice translation; PWA; internationalization; in-app diagnostics and results.

**Out of scope:** model training or fine-tuning; building a new codec or translation model; any server back end; IndicTrans2 integration (deferred because Transformers.js lacks the architecture and only unvetted community exports exist). <!-- docs/decisions.md "Translation engines" -->

> Note for guide review: the initiation report listed INT8 and mixed-precision variants. The repository records FP32, FP16 and INT4 only. See Section 8.2. [CONFIRM WITH TEAM whether INT8/mixed work was done; docs/RESULTS.md has no INT8 entry beyond a pending listening test in docs/PRIOR_ART.md.]

## 1.7 Organization of the Report

Chapter 1 introduces the idea, motivation, need, objectives and scope. Chapter 2 reviews the literature and states the knowledge gap. Chapter 3 gives the problem statement and the functional and non-functional requirements. Chapter 4 describes the system design with architecture, data flow and UML diagrams, data design and interface design. Chapter 5 explains the implementation of the model pipeline, browser runtime, speech engine, offline PWA, memory manager and internationalization, with key algorithms. Chapter 6 describes testing. Chapter 7 presents results. Chapter 8 concludes with limitations and future scope. References and appendices (user manual, deployment guide, export commands, glossary) follow.

**Table 1.1: Team members and responsibilities**

| Team member | Area | Responsibilities |
|---|---|---|
| Atharva Pramod Deshmukh | Model pipeline | OmniVoice architecture study; ONNX bidirectional re-export; quantization ladder; parity and WER results analysis |
| Vinay Vijay Bankar | Browser inference runtime and speech UI | TypeScript diffusion loop; WebGPU execution; code-switching pipeline; streaming and voice cloning; Listen, Translate and Converse tabs [CONFIRM WITH TEAM] |
| Pranav Jagtap | Systems, offline and evaluation | Cache and memory manager; device-tier selection; offline PWA and offline-pack onboarding; metrics harness, device-matrix and benchmark; deployment [CONFIRM WITH TEAM] |

<!-- Roles from the initiation report section 3.10; the added duties for speech/translation UI and for offline/PWA/benchmark are the assignment requested for this draft and are NOT yet confirmed by the team. -->

---

# CHAPTER 2: LITERATURE SURVEY

## 2.1 Literature Survey for Problem Identification

Prior work on neural speech synthesis, model compression, speech recognition, machine translation and in-browser machine learning was reviewed to identify what is already solved and what remains open.

**Neural speech synthesis**
- Ren et al., FastSpeech 2 (2021) [2]: non-autoregressive TTS with explicit duration, pitch and energy predictors gives fast synthesis, but each model is trained for one language and does not address code-switched input.
- Kong et al., HiFi-GAN (2020) [3]: a GAN vocoder producing high-fidelity audio efficiently; it shows that waveform generation can be light, yet it needs an acoustic front-end that handles mixed scripts.
- Défossez et al., EnCodec (2023) [4] and similar neural codecs: discrete multi-codebook audio codecs let language-model-style networks generate speech as tokens, the design principle followed by OmniVoice and Higgs Audio V2.
- Chang et al., MaskGIT (2022) [7]: iterative, confidence-ordered unmasking of discrete tokens; the same decoding principle underlies the OmniVoice 32-step loop. [VERIFY that the OmniVoice authors cite MaskGIT; the link here is the project team's interpretation.]
- Ho and Salimans, classifier-free guidance (2022) [8]: combining conditional and unconditional predictions with a guidance scale; OmniVoice uses scale 2.0 <!-- docs/ALGORITHM.md -->.

**Compression and in-browser inference**
- Dettmers et al., LLM.int8() (2022) [5] and Frantar et al., GPTQ (2023) [9]: weight quantization reduces transformer memory by large factors with small quality loss, motivating the FP16/INT4 ladder.
- ONNX Runtime Web and WebGPU documentation [10], [11], [12]: in-browser inference with external-data weights and GPU acceleration, with limits on graph size and memory.
- W3C WebGPU specification [12]: the GPU API that makes browser inference practical; shader-level feature support (for example `shader-f16`) varies by adapter, which affected this project (Section 7.1). <!-- docs/RESULTS.md "Browser parity on a real GPU" -->

**Speech recognition and translation**
- Radford et al., Whisper (2023) [6]: a robust multilingual speech recognizer trained by large-scale weak supervision; used here both for objective evaluation of synthesized audio (word error rate) and, since the project grew, as the product’s speech-to-text engine.
- Tiedemann and Thottingal, OPUS-MT (2020) [13] and Junczys-Dowmunt et al., Marian (2018) [14]: compact per-language-pair translation models trained with the Marian framework; the project uses their ONNX conversions (“Xenova/opus-mt-*”) as the lite translation engine. <!-- src/engine/speech/models.ts -->
- NLLB Team, No Language Left Behind (2022) [15]: a single model translating among 200 languages; the project uses the distilled 600M variant as the global engine. The model licence is CC-BY-NC. <!-- src/engine/speech/models.ts -->
- Gala et al., IndicTrans2 (2023) [16]: translation for 22 Indian languages; considered but deferred. [VERIFY citation details]
- Vaswani et al., Attention Is All You Need (2017) [17]: the Transformer architecture underlying all models above.
- Qwen Team, Qwen3 technical report (2025) [18]: the language-model family from which the OmniVoice backbone is taken. [VERIFY citation details]

**Web platform**
- W3C Service Workers and Web App Manifest specifications and MDN Web Docs on PWAs, Cache Storage and IndexedDB [19]-[21]: the basis for installable, offline-first web applications.
- Hugging Face Transformers.js documentation [22]: in-browser model execution for the speech engine; version 4 is used here. <!-- package.json -->

**Table 2.1: Summary of literature**

| Ref. | Work | Contribution used | Gap relative to this project |
|---|---|---|---|
| [2] | FastSpeech 2 | Fast non-autoregressive TTS | One language per model |
| [3] | HiFi-GAN | Efficient vocoder | Needs a mixed-script front-end |
| [4] | EnCodec | Token-based audio codec idea | Not a complete product |
| [5], [9] | LLM.int8(), GPTQ | Weight quantization | Effect on diffusion TTS unmeasured |
| [6] | Whisper | ASR and WER metric | Large models need care in-browser |
| [7], [8] | MaskGIT, CFG | Decoding principles | Algorithmic, not browser-specific |
| [13]-[15] | OPUS-MT, Marian, NLLB | Translation engines | Need packaging for offline, per-pair downloads |
| [10]-[12], [22] | ORT Web, WebGPU, Transformers.js | Runtime | Large-graph memory and download handling |
| [19]-[21] | Service workers, manifest, Cache API | Offline PWA | Large model storage needs a policy |

## 2.2 Comparison of Existing Approaches

**Table 2.2: Comparison of existing approaches**

| Approach | Strength | Weakness for our goal |
|---|---|---|
| Cloud TTS and translation APIs | High quality, many voices, no local setup | Needs internet, recurring cost, text and audio leave the device |
| Classic on-device engines (e.g. Android system TTS) | Small, fast, offline | Robotic voice, one language per utterance, poor code-switching |
| Single-language neural models (FastSpeech 2 + HiFi-GAN) | Natural voice, fast | Separate model per language, no mixed-language handling |
| Large multilingual diffusion TTS (OmniVoice) | Handles code-switching, expressive | Multi-GB size, GPU-bound, public ONNX export is causal and ignores the text |
| Existing browser OmniVoice demos | Show that the model can run in a browser | Main model about 2.3 GB or unverified quantization; no offline speech toolkit <!-- docs/PRIOR_ART.md --> |
| **Proposed: OmniVoice Web** | Code-switching, offline, private, no server, TTS + STT + translation in one installable app | Needs careful compression, caching and memory control; WebGPU required for usable TTS |

## 2.3 Summary of the Survey and Knowledge Gap

The survey shows that the building blocks exist: expressive multilingual TTS models, neural codecs, weight-quantization methods, compact speech recognizers and translators, and a browser GPU API. What does not exist is an integrated, measured and reproducible pipeline that joins them in one offline, private application. The earlier prior-art review (docs/PRIOR_ART.md) found that running OmniVoice in a browser had already been demonstrated by others, so the contribution of this project is not the demonstration itself but (a) the diagnosis and fix of the causal-attention export, (b) a task-level evaluation of the precision ladder in the browser, (c) a managed cache and memory runtime, and (d) combining TTS with offline speech recognition and translation in an installable, localized application.

**Identified knowledge gap.** No existing open system combines code-switched multilingual synthesis, a diffusion-based model compressed to a browser-sized artefact, and a complete offline, privacy-preserving runtime with cache management, speech recognition and translation. Published results rarely report size, quality and speed together on real phones and laptops.

---

# CHAPTER 3: PROBLEM STATEMENT AND REQUIREMENTS

## 3.1 Problem Statement

Multilingual Indian users code-switch constantly, but TTS engines are language-segmented. OmniVoice solves the language problem but is multi-gigabyte and GPU-bound, and its public ONNX export cannot condition on text. Running a 0.6B diffusion TTS together with a neural codec in a browser needs a correct export, compression without quality loss and careful memory management. Beyond synthesis, people on low-end phones with patchy internet also need to transcribe and translate speech without a cloud service. The project builds a static, offline, privacy-preserving browser application for code-switched TTS, speech-to-text, text translation and voice translation, and studies the size, quality and speed trade-offs.

## 3.2 Stakeholders

- **Students (team):** build, measure and document the system.
- **Guide and faculty:** technical direction, reviews and assessment.
- **Polytechnic institute:** academic outcome and lab resources.
- **End users:** everyday people on low-end Android phones with patchy internet, travellers and migrants who need to talk across languages, and students or people with reading or vision difficulty. <!-- PRODUCT.md "Users" -->
- **Developers and researchers:** an open toolkit and reproducible results.

## 3.3 Functional Requirements

**Table 3.1: Functional requirements**

| ID | Requirement | Module |
|---|---|---|
| FR-01 | The system shall synthesize speech from text containing one or more languages in one sentence, using one consistent voice. | Speak |
| FR-02 | The system shall convert romanized input (e.g. Hinglish) to native script where required and sanitize input text. | Engine: transliterate, sanitize |
| FR-03 | The system shall split long text into sentence chunks and allow cooperative cancellation. | Engine: streaming |
| FR-04 | The system shall allow voice cloning from a user-provided reference clip or a precomputed voice, only after the user confirms consent. | Speak, Engine: cloning |
| FR-05 | The system shall record or accept audio and transcribe it to text offline, with a choice of model size. | Listen |
| FR-06 | The system shall translate text between supported languages offline using either per-pair (Opus-MT) or global (NLLB-200) engines, pivoting through English when no direct pair exists. | Translate |
| FR-07 | The system shall perform face-to-face voice translation: record, transcribe, translate and speak, and store conversation history locally. | Converse |
| FR-08 | The system shall let the user choose languages and features, show download sizes before downloading, and download, list and delete models. | Onboarding, Models |
| FR-09 | The system shall resume interrupted model downloads and verify them. | Engine: cache |
| FR-10 | The system shall detect device capabilities (WebGPU, memory, tier) and select or recommend a model profile. | Engine: capabilities |
| FR-11 | The system shall release inference sessions when idle. | Engine: memory |
| FR-12 | The system shall be installable as a PWA and run offline after first load. | PWA |
| FR-13 | The system shall provide the interface in 20 languages including right-to-left scripts and remember the choice. | i18n |
| FR-14 | The system shall display audio metrics, time to first audio and real-time factor, and an in-app results dashboard. | Lab |
| FR-15 | The system shall offer a system-voice (browser speech synthesis) fallback where OmniVoice cannot run. | Speak |

<!-- FR sources: PRODUCT.md; docs/progress.md; commit 1d8226c "offline pack onboarding, install app, readiness status, system-voice fallback"; src/ui/tabs; src/engine/*. FR-15 is taken from the commit message and src/ui/tabs/SystemVoice.tsx. -->

## 3.4 Non-Functional Requirements

**Table 3.2: Non-functional requirements**

| ID | Category | Requirement |
|---|---|---|
| NFR-01 | Privacy | No text or audio shall be uploaded; models are fetched from Hugging Face and cached; no account. <!-- PRODUCT.md principle 4 --> |
| NFR-02 | Offline | Offline is the default state; after the first online load, all features whose models are cached shall work without a network. <!-- PRODUCT.md principle 1 --> |
| NFR-03 | Performance | Time to first audio, real-time factor and peak memory shall be measured and reported per device. [FILL: numeric targets agreed with the guide, if any] |
| NFR-04 | Memory | The app shall keep inference within tab memory limits using profiles and idle release. <!-- docs/ARCHITECTURE.md --> |
| NFR-05 | Usability | Plain wording, large touch targets (at least 44 px, primary 56 px), phone-first layout. <!-- DESIGN.md --> |
| NFR-06 | Accessibility | WCAG 2.1 AA target, screen-reader labels, reduced-motion respected, right-to-left support. <!-- PRODUCT.md "Accessibility & Inclusion" --> |
| NFR-07 | Portability | Chrome/Edge 113+, Safari 18+, Firefox 141+ on desktop; Safari 18+ on iOS; Chrome on Android. <!-- README.md "Device support" --> |
| NFR-08 | Honesty | Show download sizes and device limits before asking for them. <!-- PRODUCT.md principle 3 --> |
| NFR-09 | Reproducibility | Every reported metric shall be regenerated by a script in `tools/` or `scripts/`. |
| NFR-10 | Licensing | Application code MIT; model weights are never bundled; OmniVoice and NLLB weights are CC-BY-NC. <!-- PRODUCT.md; README.md --> |
| NFR-11 | Deployability | Static hosting only (GitHub Pages), no special HTTP headers. |

## 3.5 Software Requirements

**Table 3.3: Software requirements**

| Sr. No. | Resource | Configuration |
|---|---|---|
| 1 | Front-end framework | Node.js, Vite 8, TypeScript 6, React 19 <!-- package.json --> |
| 2 | TTS runtime | ONNX Runtime Web 1.30 (WebGPU and WASM) <!-- package.json --> |
| 3 | Speech runtime | Hugging Face Transformers.js 4.3 (bundles its own ONNX Runtime Web 1.31-dev) <!-- package.json; docs/known-issues.md --> |
| 4 | PWA | vite-plugin-pwa 2 (Workbox generateSW) <!-- package.json; docs/decisions.md --> |
| 5 | Model tooling | Python, PyTorch (CUDA 12.8 build), ONNX, ONNX Runtime and its quantization tools (separate virtual environments) <!-- AGENTS.md --> |
| 6 | Evaluation | faster-whisper, soundfile, scipy <!-- AGENTS.md "Dev machine" and tool venvs --> |
| 7 | Testing | Vitest 3, puppeteer-core 24, system Chrome <!-- package.json --> |
| 8 | Lint | oxlint <!-- package.json --> |
| 9 | Version control and CI | Git, GitHub, GitHub Actions deploy workflow <!-- .github/workflows/deploy.yml --> |
| 10 | Hosting | GitHub Pages (code), Hugging Face Hub (models) |

## 3.6 Hardware Requirements

**Table 3.4: Development hardware**

| Sr. No. | Resource | Configuration |
|---|---|---|
| 1 | GPUs | NVIDIA RTX 3090 (24 GB) and RTX 5060 Ti (16 GB) <!-- AGENTS.md "Dev machine" --> |
| 2 | Workstation | Intel i9-14900K (24 cores, 32 threads), 125 GB DDR5 RAM <!-- AGENTS.md --> |
| 3 | Cloud compute | Sponsored Runpod cluster, as stated in the initiation report [CONFIRM WITH TEAM whether it was used] |

**Table 3.5: End-user device requirements**

| Item | Requirement |
|---|---|
| Browser | Modern browser; WebGPU needed for usable OmniVoice TTS (Chrome/Edge 113+, Safari 18+, Firefox 141+) <!-- README.md --> |
| Memory | Lite TTS profile about 423 MB download; full (cloning) about 735 MB; FP16 about 1.2 GB for the backbone <!-- docs/ARCHITECTURE.md, src/engine/manifest.ts --> |
| Storage | Per-feature, user-chosen: Whisper base about 77 MB, small about 250 MB, large-v3-turbo about 564 MB; Opus-MT about 80 MB per pair; NLLB-200 about 895 MB <!-- src/engine/speech/models.ts --> |
| Microphone | Needed for Listen and Converse |
| Cost | The initiation estimate of Rs. 1,000 to 1,500 for electricity and miscellaneous items; no new hardware purchased. [CONFIRM WITH TEAM actual spend] |

## 3.7 Constraints, Assumptions, Ethical and Licensing Considerations

- GitHub Pages cannot set COOP/COEP headers, so the WebAssembly back end runs single-threaded. <!-- AGENTS.md -->
- Private by construction: all processing happens on the device.
- Licensing: site code is MIT; OmniVoice and NLLB weights are CC-BY-NC (non-commercial), stated in the interface and documentation; Opus-MT models are CC-BY-4.0 and Whisper models MIT as listed in the model catalogue. <!-- src/engine/speech/models.ts license fields -->
- Voice cloning requires the user’s explicit consent confirmation and a notice against impersonation; the repository ships one synthetic demo voice generated by the team and no third-party voice. <!-- docs/RESULTS.md "Browser voice cloning"; AGENTS.md "Licensing" -->
- The base model weights are used as released; no training is done.
- The project must be completed in the academic year 2026-27; final submission date recorded in CLAUDE.md is 2026-12-15.

---

# CHAPTER 4: SYSTEM DESIGN

## 4.1 Architecture

The application is a single-page web app served from static hosting. Two Web Workers keep heavy computation off the main thread: an inference worker that owns every OmniVoice ONNX session, and a speech worker that owns Whisper and translation pipelines. Each worker uses its own ONNX Runtime copy (TTS: app’s 1.30; speech: the 1.31-dev build pulled in by Transformers.js). <!-- docs/decisions.md; docs/known-issues.md; src/worker/*.ts --> Models are downloaded once from Hugging Face and kept in browser caches; a service worker serves the application shell offline.

**Fig. 4.1: System architecture**

```mermaid
flowchart TB
    subgraph Browser["Browser tab / installed PWA"]
        subgraph Main["Main thread (React UI)"]
            SH[Shell: hash routes + tabs]
            TABS[Speak / Listen / Translate / Converse / Models / Lab]
            OB[Onboarding + offline pack]
            I18[i18n provider 20 locales, RTL]
        end
        subgraph W1["inference.worker"]
            PIPE[engine/pipeline<br/>tokenizer, prompt, CFG loop]
            ORT1[ONNX Runtime Web 1.30<br/>WebGPU / WASM]
            MEM[IdleReleaser<br/>session release]
        end
        subgraph W2["speech.worker"]
            ASR[Whisper via Transformers.js]
            MTE[Opus-MT / NLLB-200]
            ORT2[ONNX Runtime Web 1.31-dev]
        end
        SW[Service worker<br/>app shell precache]
        CS[(Cache Storage<br/>omnivoice-models-v1<br/>transformers-cache)]
        IDB[(IndexedDB ov-converse)]
        LS[(localStorage<br/>locale, pack, prefs)]
    end
    HF[(Hugging Face Hub<br/>model files)]
    GH[(GitHub Pages<br/>static app)]
    TABS --> W1
    TABS --> W2
    W1 --> CS
    W2 --> CS
    CS -. first online visit .-> HF
    SW -. first online visit .-> GH
    TABS --> IDB
    OB --> LS
    I18 --> LS
```

<!-- Structure: docs/ARCHITECTURE.md "Threading / lifecycle"; src/worker/inference.worker.ts, speech.worker.ts; cache names: src/engine/cache.ts (omnivoice-models-v1), src/engine/speech/storage.ts (transformers-cache); IndexedDB 'ov-converse': src/ui/converse/history.ts; localStorage keys: src/ui/i18n/I18nProvider.tsx ('omnivoice.locale'), src/ui/onboarding/pack.ts ('ov.pack'), src/ui/speech/handoff.ts (loadPref). -->

**Architectural principles** <!-- PRODUCT.md "Product Principles" -->: offline is the default state; the phone in the user’s hand is the primary device; honest about cost; private by construction; usable by anyone.

## 4.2 Module Decomposition

**Fig. 4.2: Module decomposition**

```mermaid
flowchart LR
    APP[App / Shell] --> UI[src/ui]
    APP --> ENG[src/engine]
    APP --> WRK[src/worker]
    UI --> T1[tabs: Speak Listen Translate Converse Models Lab]
    UI --> T2[onboarding + install]
    UI --> T3[i18n]
    UI --> T4[speech helpers: mic, language picker, model gate]
    ENG --> E1[TTS core: tokenizer, prompt, algorithm, backbone, pipeline, duration]
    ENG --> E2[audio, cloning, metrics, streaming, sanitize, transliterate]
    ENG --> E3[runtime: ort, cache, manifest, memory, capabilities, probe]
    ENG --> E4[speech: asr, translate, models, storage]
    WRK --> W1[inference.worker]
    WRK --> W2[speech.worker]
```

<!-- Folder map: CLAUDE.md; file lists from src/engine, src/ui, src/worker. -->

**Table 4.1: Module responsibilities**

| Module | Path | Responsibility |
|---|---|---|
| Tokenizer, prompt | `src/engine/tokenizer.ts`, `prompt.ts` | Qwen2 tokenizer; OmniVoice special-token prompt, reference text and masks |
| Diffusion loop | `src/engine/algorithm.ts` | Time-step schedule, CFG scoring, layer penalty, Gumbel position sampling, top-k unmasking |
| Backbone | `src/engine/backbone.ts` | One forward step through embeddings, LLM and heads sub-models |
| Pipeline | `src/engine/pipeline.ts` | Orchestration, progress events, `generate` and `generateStream` |
| Duration | `src/engine/duration.ts` | Target-length estimator (port of the reference rule estimator) |
| Audio | `src/engine/audio.ts`, `metrics.ts` | WAV encode/decode, playback, in-app audio metrics |
| Cloning | `src/engine/cloning.ts`, `voices.ts` | Reference preprocessing and Higgs encoding; precomputed voices |
| Text handling | `streaming.ts`, `sanitize.ts`, `transliterate*.ts` | Sentence chunking, input sanitizing, romanized-to-native script |
| Runtime | `ort.ts`, `capabilities.ts`, `probe.ts` | ONNX Runtime setup, WebGPU/device detection, runtime validation |
| Cache and manifest | `cache.ts`, `manifest.ts` | Registry of model files and sizes; resumable download; prune |
| Memory | `memory.ts` | `IdleReleaser` and session lifecycle |
| Speech engine | `src/engine/speech/*` | Whisper ASR, translation routing, speech model catalogue, cache inspection |
| Workers | `src/worker/*` | Off-main-thread execution and message protocol |
| UI shell | `src/ui/shell/*` | Hash router, language switcher, tab frame |
| Onboarding | `src/ui/onboarding/*`, `install/*` | Offline-pack planner and downloader, install prompt, readiness |
| Converse | `src/ui/converse/*` | Turn state machine, history in IndexedDB, voice output |
| i18n | `src/ui/i18n/*` | Locale provider and 20 locale dictionaries |

<!-- Paths: directory listings of src/. Responsibilities: docs/ARCHITECTURE.md plus reading of file names; confirm per-file descriptions with module owners [CONFIRM WITH TEAM]. -->

**Table 4.2: Application tabs and routes**

| Tab | Route | Purpose |
|---|---|---|
| Speak | `#/speak` | Text to speech, code-switching, transliteration preview, voice cloning with consent, system-voice fallback |
| Listen | `#/listen` | Speech to text (record or upload) |
| Translate | `#/translate` | Text translation with engine choice |
| Converse | `#/converse` | Face-to-face voice translation and history |
| Models | `#/models` | Download, storage and deletion of models |
| Lab | `#/lab` | Diagnostics (engine lab) and results dashboard |

<!-- Routes: scripts/mobile.mjs ROUTES; tab descriptions: PRODUCT.md, DESIGN.md "Layout", src/ui/tabs/*. -->

## 4.3 Data Flow Diagrams

**Fig. 4.3: Data flow diagram, level 0**

```mermaid
flowchart LR
    USER([User]) -- text, audio, language choices --> SYS((OmniVoice Web<br/>on-device system))
    SYS -- speech audio, transcript, translation --> USER
    HFH([Hugging Face Hub]) -- model files, first visit only --> SYS
    GHP([GitHub Pages]) -- app shell, first visit only --> SYS
```

**Fig. 4.4: Data flow diagram, level 1**

```mermaid
flowchart TB
    USER([User])
    P1((1.0 Onboarding<br/>and model download))
    P2((2.0 Speech<br/>recognition))
    P3((3.0 Translation))
    P4((4.0 Speech<br/>synthesis))
    P5((5.0 Converse<br/>orchestration))
    D1[(D1 Model cache)]
    D2[(D2 Conversation history)]
    D3[(D3 Preferences)]
    HFH([Hugging Face Hub])
    USER -- language and feature choice --> P1
    HFH -- model files --> P1
    P1 --> D1
    P1 --> D3
    USER -- microphone audio --> P2
    D1 --> P2
    P2 -- transcript --> USER
    USER -- text, language pair --> P3
    D1 --> P3
    P3 -- translation --> USER
    USER -- text, voice choice --> P4
    D1 --> P4
    P4 -- audio --> USER
    USER -- speech turn --> P5
    P5 --> P2
    P2 -- transcript --> P5
    P5 --> P3
    P3 -- translation --> P5
    P5 --> P4
    P5 --> D2
    D3 --> P5
```

<!-- Process names correspond to the worker and UI modules in Table 4.1; stores correspond to Table 4.3. -->

## 4.4 UML Diagrams

**Fig. 4.5: Use-case diagram**

```mermaid
flowchart LR
    USER([User])
    subgraph SYS[OmniVoice Web]
        UC1(Choose language and offline pack)
        UC2(Download or delete models)
        UC3(Install app)
        UC4(Speak text)
        UC5(Clone voice with consent)
        UC6(Transcribe speech)
        UC7(Translate text)
        UC8(Converse by voice)
        UC9(Change interface language)
        UC10(View diagnostics and results)
    end
    USER --- UC1
    USER --- UC2
    USER --- UC3
    USER --- UC4
    USER --- UC5
    USER --- UC6
    USER --- UC7
    USER --- UC8
    USER --- UC9
    USER --- UC10
    UC8 -. include .-> UC6
    UC8 -. include .-> UC7
    UC8 -. include .-> UC4
    UC5 -. extend .-> UC4
    UC4 -. include .-> UC2
    UC6 -. include .-> UC2
    UC7 -. include .-> UC2
```

**Fig. 4.6: Sequence diagram: Speak (text to speech)**

```mermaid
sequenceDiagram
    actor U as User
    participant UI as Speak tab
    participant W as inference.worker
    participant C as Cache Storage
    participant O as ONNX Runtime Web
    U->>UI: type text, press Speak
    UI->>UI: sanitize, transliterate, split into sentences
    UI->>W: generate(text, options)
    W->>C: read model files (download if missing)
    C-->>W: model bytes
    W->>O: create sessions (embeddings, LLM, heads, decoder)
    loop each sentence chunk
        loop 32 diffusion steps
            W->>O: conditional and unconditional forward
            O-->>W: logits
            W->>W: CFG score, unmask top-k positions
        end
        W->>O: Higgs decoder(codes)
        O-->>W: 24 kHz waveform
        W-->>UI: chunk message
        UI-->>U: growing audio, playback can start early
    end
    W->>W: IdleReleaser.touch()
```

<!-- Chunked generation and early playback: docs/RESULTS.md "Feature work landed"; loop: docs/ALGORITHM.md. -->

**Fig. 4.7: Sequence diagram: Converse (voice translation)**

```mermaid
sequenceDiagram
    actor A as Speaker A
    participant UI as Converse tab
    participant S as speech.worker
    participant W as inference.worker
    participant H as IndexedDB history
    actor B as Speaker B
    A->>UI: hold to talk (stage: listening)
    UI->>S: transcribe(audio, language A)
    Note over UI: stage: understanding
    S-->>UI: transcript
    UI->>S: translate(text, A to B, engine)
    Note over UI: stage: translating
    S-->>UI: translation
    UI->>W: generate(translation, language B)
    Note over UI: stage: speaking
    W-->>UI: audio (or system voice)
    UI-->>B: play translated speech
    UI->>H: store turn with per-stage timings
```

<!-- Stages: src/ui/converse/logic.ts (Stage = idle, listening, understanding, translating, speaking); history store: history.ts; system voice: useVoiceOut.ts, SystemVoice.tsx. The exact push-to-talk gesture must be confirmed against ConverseTab.tsx [CONFIRM WITH TEAM]. -->

**Fig. 4.8: Component diagram**

```mermaid
flowchart LR
    subgraph UIc[UI components]
        Shell
        SpeakTab
        ListenTab
        TranslateTab
        ConverseTab
        ModelsTab
        LabTab
        Onboarding
    end
    subgraph Hooks
        useSynthesizer
        useSpeech
        useModelManager
        useCapabilities
        useOffline
    end
    subgraph Workers
        inferenceWorker[inference.worker]
        speechWorker[speech.worker]
    end
    subgraph Engine
        pipeline
        cacheMod[cache + manifest]
        memoryMod[memory]
        speechEng[speech asr / translate]
    end
    SpeakTab --> useSynthesizer --> inferenceWorker --> pipeline
    ListenTab --> useSpeech --> speechWorker --> speechEng
    TranslateTab --> useSpeech
    ConverseTab --> useSpeech
    ConverseTab --> useSynthesizer
    ModelsTab --> useModelManager --> cacheMod
    Onboarding --> useOffline --> cacheMod
    Shell --> useCapabilities
    pipeline --> cacheMod
    pipeline --> memoryMod
```

<!-- Hook and component names from src/ui/*.ts(x) listing. Wiring simplified; verify arrows against imports [CONFIRM WITH TEAM]. -->

**Fig. 4.9: Activity diagram: first run and offline pack**

```mermaid
flowchart TB
    A([Open site online]) --> B[Service worker installs and precaches app shell]
    B --> C{Pack already chosen?}
    C -- yes --> Z([Use the app])
    C -- no --> D[Onboarding: choose languages and features]
    D --> E[Planner computes items and total MB from device capabilities]
    E --> F{Low-end device or over storage quota?}
    F -- yes --> G[Warn, drop heavy items, suggest lite options]
    F -- no --> H[Show sizes and ask for confirmation]
    G --> H
    H --> I[Download models with progress, retry and resume]
    I --> J[Request persistent storage]
    J --> K[Store pack choice in localStorage]
    K --> L[Readiness status: ready offline]
    L --> Z
```

<!-- Planner: src/ui/onboarding/pack.ts (planPack, isLowEnd, effectiveFeatures; fields lowEnd, overQuota, missing); persistent storage: docs/decisions.md; resume: docs/RESULTS.md. Branch details of the "warn/drop" step must be confirmed against pack.ts [CONFIRM WITH TEAM]. -->

## 4.5 Data Design

The application has no server database. All state lives in the browser.

**Fig. 4.10: Data storage map**

```mermaid
flowchart LR
    subgraph CacheStorage[Cache Storage]
        C1[omnivoice-models-v1<br/>OmniVoice ONNX + external data]
        C2[transformers-cache<br/>Whisper, Opus-MT, NLLB files]
        C3[workbox precache<br/>app shell, fonts]
        C4[omnivoice-runtime<br/>ORT wasm and mjs]
    end
    IDBs[(IndexedDB ov-converse<br/>store turns, index conv)]
    LSs[(localStorage<br/>omnivoice.locale, ov.pack, tab preferences)]
```

**Table 4.3: Client-side data stores**

| Store | Name | Content | Key / policy |
|---|---|---|---|
| Cache Storage | `omnivoice-models-v1` | OmniVoice model files (ONNX and `.data`) | Key `<origin>/__omnivoice_models__/<path>`; pruning of other models available <!-- src/engine/cache.ts --> |
| Cache Storage | `transformers-cache` | Speech and translation model files | Looked up by Hugging Face id; deletable per model <!-- src/engine/speech/storage.ts --> |
| Cache Storage | `omnivoice-runtime` | ONNX Runtime WASM and module files | Cache-first, range requests <!-- vite.config.ts --> |
| Cache Storage | Workbox precache | HTML, JS, CSS, SVG, JSON, PNG, woff2, manifest | Generated by vite-plugin-pwa <!-- vite.config.ts globPatterns --> |
| IndexedDB | `ov-converse` v1, store `turns` | Conversation turns: id, conversation, time, side, languages, text, translation, voice, per-stage ms | keyPath `id`, index `conv` <!-- src/ui/converse/history.ts; src/ui/converse/logic.ts Turn --> |
| localStorage | `omnivoice.locale` | Interface language | <!-- src/ui/i18n/I18nProvider.tsx --> |
| localStorage | `ov.pack` | Chosen offline pack | <!-- src/ui/onboarding/pack.ts --> |
| localStorage | per-tab preference keys | Language and engine choices | via `loadPref` <!-- src/ui/speech/handoff.ts --> |

**Table 4.4: OmniVoice model profiles**

| Profile | Backbone | Codec | Download |
|---|---|---|---|
| `lite` (auto-voice) | INT4 | FP16 decoder only | about 423 MB |
| `full` (cloning) | INT4 | plus 3 FP16 encoders | about 735 MB |
| `fp16` (quality) | FP16 | FP16 | about 1.2 GB for the backbone |

<!-- docs/ARCHITECTURE.md "Model profiles". README.md quotes about 470 MB (Lite) and about 1.12 GB (Full) for memory; the two documents disagree, so the manifest values are used here and the README values are flagged in OUTLINE.md [VERIFY against src/engine/manifest.ts totals]. -->

## 4.6 User Interface Design

The design follows the International Typographic (Swiss) style, requested for a simple interface designed first for mobile phones and then for laptops and tablets. <!-- PRODUCT.md "Brand Commitments"; DESIGN.md --> Structure comes from whitespace, a strict grid and 1 px hairline rules; there are no shadows, gradients, glows, pills or rounded cards (radius 0). <!-- DESIGN.md -->

**Rationale.**
- *Mobile first:* the target users hold low-end phones; fixed bottom tab bar (six tabs, 56 px, safe-area aware) below 768 px; left text navigation from 768 px; label-plus-content columns from 1100 px. <!-- DESIGN.md "Layout" -->
- *Low-literacy friendly:* plain wording, large targets (44 px minimum, 56 px primary), one accent colour used only for the primary action, active tab, progress, focus and errors. <!-- DESIGN.md "Tokens" -->
- *Offline is neutral:* offline status is never shown in red. <!-- DESIGN.md "Rules" -->
- *Localizable:* strings are kept as JSX literals for i18n; only logical CSS properties are used so that right-to-left layouts mirror correctly; reduced-motion removes transitions. <!-- DESIGN.md "Rules" -->
- *Scripts:* IBM Plex Sans and IBM Plex Sans Devanagari are self-hosted (about 200 KB) and precached so that text renders offline. <!-- DESIGN.md "Type" -->

**Table 4.5: Design tokens**

| Token | Light | Dark |
|---|---|---|
| Background | #fff | #0c0c0c |
| Foreground | #111 | #f2f2f2 |
| Grey | #5f5f5f | #a3a3a3 |
| Rule | #d6d6d6 | #333 |
| Accent fill (Swiss red) | #e3000f | #e3000f |
| Accent ink | #c8000d | #ff5a63 |

<!-- DESIGN.md "Tokens". Contrast of white text on the accent fill is stated there as 5.3:1. -->

Screenshots of each tab (phone and desktop) will be inserted here: [FILL: screenshots, produced with `scripts/screenshots.mjs` or the mobile harness].

---

# CHAPTER 5: IMPLEMENTATION

## 5.1 Model Pipeline

### 5.1.1 The OmniVoice model contract

OmniVoice consists of a Qwen3-0.6B backbone, an 8-codebook audio codec (Higgs Audio V2) and a 32-step masked-diffusion unmasking loop producing 24 kHz audio. The public ONNX export splits the model into the sub-models in Table 5.1. The audio mask token id is 1024, the codebook weights are [8, 8, 6, 6, 4, 4, 2, 2] and the codec runs at 25 frames per second. <!-- AGENTS.md "Model contract"; src/engine/algorithm.ts CODEBOOK_WEIGHTS -->

**Table 5.1: OmniVoice ONNX sub-models**

| Sub-model | Inputs | Outputs |
|---|---|---|
| `audio_embeddings_encoder` | `input_ids` int64 [B,8,S], `audio_mask` bool [B,S] | `inputs_embeds` f32 [B,S,1024] |
| `llm_decoder` | `inputs_embeds` [B,S,1024], attention mask, position ids | `hidden_states` [B,S,1024] |
| `audio_heads_decoder` | `hidden_states` [B,S,1024] | `logits` [B,8,S,1025] |
| Higgs encoders (cloning) | `waveform_24k` / `waveform_16k` | codes |
| `higgs_decoder` | `codes` [8,1,T] int64 | `waveform_24k` |

<!-- AGENTS.md "Model contract" table. -->

### 5.1.2 The bidirectional re-export finding

The first complete port of the algorithm to the browser produced audio that did not follow the text; with the public export, the reference sentence was transcribed as “Please, please, please, please, please.” while the PyTorch reference was transcribed exactly. <!-- docs/RESULTS.md "Ground truth vs ONNX port" --> The cause was traced to the exported `llm_decoder`: it uses the ONNX Runtime `GroupQueryAttention` operator with a two-dimensional causal mask, whereas OmniVoice is a masked-diffusion language model that attends over the whole sequence in both directions. Under a causal mask the target positions cannot use the bidirectional context the model was trained on, and conditioning on the text collapses. <!-- docs/RESULTS.md; AGENTS.md "THE critical finding" -->

The fix is `tools/export_llm.py`, which re-exports the Qwen3 core with a four-dimensional all-zero additive attention mask (full non-causal attention). The re-exported graph contains no `GroupQueryAttention` nodes, and with the full prompt and classifier-free guidance it reproduced the reference transcription exactly. <!-- docs/RESULTS.md "BREAKTHROUGH" --> The corrected models are hosted on Hugging Face (`PranavBoi/omnivoice-web`, with INT4, FP16 and FP32 variants and a model card). <!-- AGENTS.md; commit e33eeb2 -->

**Fig. 5.1: Causal versus bidirectional attention export**

```mermaid
flowchart LR
    subgraph Public["Public onnx-community export"]
        P1[GroupQueryAttention<br/>2-D causal mask] --> P2[Text ignored<br/>ASR: Please, please...]
    end
    subgraph Ours["tools/export_llm.py"]
        O1[Plain attention<br/>4-D all-zero additive mask] --> O2[Text followed<br/>ASR: exact]
    end
```

<!-- Outcomes: docs/RESULTS.md tables "Ground truth vs ONNX port" and "BREAKTHROUGH". -->

### 5.1.3 Quantization

The re-exported backbone exists in FP32 (1.77 GB), FP16 (885 MB, via native export) and INT4 (280 MB). <!-- README.md; docs/RESULTS.md --> An earlier note of “2652 MB” for FP16 was a size-print bug that also summed the FP32 data file. <!-- docs/RESULTS.md --> INT4 is produced by weight-only block quantization into `MatMulNBits` using `tools/quantize_llm_legacy.py` with ONNX Runtime 1.20 and ONNX 1.16.2 (`tools/.venv-quant`), because the new quantizer in ONNX Runtime 1.30 fails with “must be 8-bit before packing”. <!-- AGENTS.md; docs/RESULTS.md --> The INT4 graph keeps FP32 activations and therefore does not need the WebGPU `shader-f16` feature. FP16 was found unusable on the test adapter because it lacks `shader-f16` (`scripts/feat.mjs` reported `f16:false`), so INT4 became the browser default. <!-- docs/RESULTS.md "Browser parity on a real GPU" -->

Two export defects were also recorded: the community `audio_tokenizer/fp16/semantic_encoder.onnx` is malformed (a `LayerNormalization` node bound to both float and float16), so the FP32 semantic encoder is used; and the INT4 embeddings use `GatherBlockQuantized`, which has no WebAssembly kernel in the WebGPU bundle. <!-- docs/RESULTS.md "Export defects found"; AGENTS.md "Known gotchas" -->

### 5.1.4 Parity checks

Numerical parity between ORT Web (WASM) and the Python reference was checked per sub-model with golden vectors (`tools/golden.py`, `scripts/parity.mjs`) and for the first diffusion step (`scripts/generation-parity.mjs`). Results are in Section 7.2.

## 5.2 Browser Runtime

### 5.2.1 Algorithm port

The reference algorithm (`omnivoice.models.omnivoice`) was ported to TypeScript (`docs/ALGORITHM.md` records the specification). The prompt is built from special tokens (`<|denoise|>`, `<|lang_start|>`, `<|lang_end|>`, `<|instruct_start|>`, `<|instruct_end|>`, `<|text_start|>`, `<|text_end|>`), the optional reference text, and a run of mask tokens for each of the 8 codebooks. <!-- docs/ALGORITHM.md "Special tokens", "Prompt construction" -->

**Table 5.2: Generation configuration**

| Parameter | Value | Meaning |
|---|---|---|
| `num_step` | 32 | Unmasking steps |
| `guidance_scale` | 2.0 | Classifier-free guidance strength |
| `t_shift` | 0.1 | Time-step schedule shaping |
| `layer_penalty_factor` | 5.0 | Lower codebooks unmask first |
| `position_temperature` | 5.0 | Gumbel noise scaling on confidence |
| `class_temperature` | 0.0 | Greedy token choice |
| `audio_mask_id` | 1024 | Mask token |
| `num_audio_codebook` | 8 | Codebooks |

<!-- docs/ALGORITHM.md "Generation config (defaults)". -->

### 5.2.2 Diffusion loop and classifier-free guidance

Each step runs the backbone twice: once with the full conditional prompt and once with the unconditional input (only the target mask region). The two log-probabilities are combined with the guidance scale, the mask token is excluded, the arg-max token and its confidence are taken per position, a layer penalty and Gumbel noise are applied to the scores, already-filled positions are excluded, and the top-k positions are written back into both inputs. <!-- docs/ALGORITHM.md section 3; src/engine/algorithm.ts iterativeUnmaskCfg -->

**Fig. 5.2: Masked-diffusion generation loop**

```mermaid
flowchart TB
    S([Start: target frames all MASK]) --> K[Compute k for this step from schedule]
    K --> F1[Forward conditional: embeddings, LLM, heads]
    K --> F2[Forward unconditional]
    F1 --> G[CFG: lp = log_softmax c + scale * c - u]
    F2 --> G
    G --> M[Mask id removed; pred = argmax, conf = max]
    M --> SC[score = conf - layer * penalty, plus Gumbel noise]
    SC --> X[Exclude filled positions]
    X --> T[Top-k positions: write pred into cond and uncond]
    T --> Q{Any MASK left / steps < 32?}
    Q -- yes --> K
    Q -- no --> D[Higgs decoder: codes to 24 kHz waveform]
    D --> E([WAV])
```

<!-- Flow: docs/ALGORITHM.md section 3. -->

### 5.2.3 Duration, streaming, cloning

- **Duration:** the target length is estimated by a port of the reference rule-based estimator with a boost for short text (`low_threshold=50`, boost 3); the reference sentence estimates 64 to 65 frames against the reference’s 66. <!-- docs/RESULTS.md -->
- **Streaming:** `engine/streaming.ts` splits text at Latin and Devanagari sentence delimiters; the worker posts a `chunk` message per sentence so playback can begin early. <!-- docs/RESULTS.md "Feature work landed" -->
- **Cloning:** the reference clip is decoded in the browser by WebAudio and resampled with `OfflineAudioContext`, preprocessed to the reference recipe (RMS normalization, edge-silence trim, hop trim), and encoded through the acoustic (24 kHz), semantic (16 kHz) and quantizer encoders into [8, t] codes. A bug in which the conditional audio mask covered only the target frames and not the reference frames produced noise; the fix marks the reference frames as audio (`cond_audio_start_idx = cond_total_len − target − ref_len`). <!-- docs/RESULTS.md "Voice cloning fixed"; commits 18b9c2b, b97f39b, b4cac93 --> A consent checkbox must be ticked before a reference clip can be selected. <!-- commit 6b205f6 -->
- **Transliteration:** romanized words are converted to the native script in the browser (for example Hinglish to Devanagari) with multi-script support and special handling of English words that collide with Hindi dictionary entries (“the”, “is”, “us”). <!-- git log: 66bbb6f, 2951c78, ff57aa9 -->

### 5.2.4 Workers and execution providers

All OmniVoice sessions live in one Web Worker (`src/worker/inference.worker.ts`). The main thread sends commands and receives progress, chunk and encoded messages. <!-- docs/ARCHITECTURE.md --> The ORT Web factory (`src/engine/ort.ts`) selects the WebGPU bundle or the plain WASM bundle, sets `wasmPaths` to the base-relative `ort/` folder, passes `externalData` as an array, and acquires the WebGPU adapter itself using `featureLevel: 'compatibility'` and injects it into ORT (`env.webgpu.adapter`). <!-- src/engine/ort.ts; commits e0f9389, 19ef328 --> Because GitHub Pages cannot send COOP/COEP headers, `ort.env.wasm.numThreads` is 1 unless the page is cross-origin isolated. <!-- AGENTS.md; src/engine/ort.ts line 68 -->

**WASM limitation.** On devices without WebGPU, the app loads FP32 embeddings and the plain WASM module, but the CPU diffusion loop did not progress in the browser (more than 5 minutes without a step). A 120-second watchdog in `useSynthesizer` aborts with a message to use a WebGPU browser. <!-- AGENTS.md "Known gotchas"; src/ui/useSynthesizer.ts --> The speech engine, by contrast, runs on WASM; see Section 5.3. The Speak tab offers the browser’s system voice as a fallback. <!-- commit 1d8226c -->

## 5.3 Speech Engine

The speech engine (`src/engine/speech/`, `src/worker/speech.worker.ts`) uses Transformers.js 4.3 in a dedicated worker. Transformers.js’s own WebAssembly files are served locally from `public/ort-tjs/` because its default is a CDN, which would break offline use. <!-- docs/decisions.md; package.json -->

**Table 5.3: Speech model catalogue**

| Id | Kind | Model | Approx. size | WebGPU only | Licence |
|---|---|---|---|---|---|
| `asr-tiny` | ASR | Whisper Base, q8 | 77 MB | no | MIT |
| `asr-standard` | ASR | Whisper Small, q8 | 250 MB | no | MIT |
| `asr-best` | ASR | Whisper Large v3 Turbo, q4f16 encoder and decoder | 564 MB | yes | MIT |
| `mt-lite` | MT | Opus-MT, per language pair | about 80 MB per pair | no | CC-BY-4.0 |
| `mt-global` | MT | NLLB-200 distilled 600M, q8 | 895 MB | no | CC-BY-NC-4.0 |

<!-- src/engine/speech/models.ts SPEECH_MODELS. docs/decisions.md quotes about 75 MB per Opus-MT pair; the code says 80; code value used. The Turbo model uses q4f16 for both encoder and decoder because an fp16 encoder merges segments (transformers.js issue noted in the source). -->

**Device choice and fallback.** The speech worker requests a WebGPU adapter; if none exists, or WebGPU fails while loading or running, it posts a notice and retries on WASM. Work items are queued and run one at a time, with cooperative cancellation; models are disposed after an idle period. <!-- src/worker/speech.worker.ts -->

**Long audio.** Whisper is invoked with 30 s chunks and 5 s stride for long recordings. <!-- scripts/e2e-speech.mjs call: chunk_length_s 30, stride_length_s 5 -->

**Translation routing.** Opus-MT offers about 45 verified directional pairs, mostly to and from English. When no direct pair exists, the system pivots through English (two legs). NLLB-200 always translates directly using FLORES-200 language codes. <!-- src/engine/speech/models.ts routeTranslation, OPUS_PAIRS; the pair list was verified against the Hugging Face API per the source comment -->

**Fig. 5.3: Translation routing**

```mermaid
flowchart TB
    R([src, tgt, engine]) --> E{engine}
    E -- nllb --> N{both languages have FLORES code?}
    N -- yes --> N1[one leg: Xenova/nllb-200-distilled-600M]
    N -- no --> X([unsupported])
    E -- opus --> D{direct Opus-MT pair?}
    D -- yes --> D1[one leg: Xenova/opus-mt-src-tgt]
    D -- no --> P{src to en and en to tgt exist?}
    P -- yes --> P1[two legs via English]
    P -- no --> X
    R --> S{src = tgt?}
    S -- yes --> Z([no legs, return text])
```

<!-- Logic: src/engine/speech/models.ts routeTranslation. -->

## 5.4 Offline PWA and Caching

**Service worker.** `vite-plugin-pwa` (Workbox `generateSW`, `registerType: 'autoUpdate'`) precaches HTML, JavaScript, CSS, SVG, JSON, PNG, woff2 and the web manifest, and applies a cache-first strategy with range requests to the ONNX Runtime files under `ort/` and `ort-tjs/` at runtime (they are excluded from the precache). Navigation falls back to `index.html`. Manifest shortcuts open Speak, Listen, Translate and Converse directly. <!-- vite.config.ts -->

**Model files.** Model files are not precached; they stay in the application’s own caches (`omnivoice-models-v1` for OmniVoice and `transformers-cache` for the speech models), and the app requests persistent storage (`navigator.storage.persist()`) at start-up. <!-- docs/decisions.md; src/main.tsx -->

**Fig. 5.4: Offline serving path**

```mermaid
flowchart LR
    REQ[Request] --> SWK{Service worker}
    SWK -- app shell --> PC[Workbox precache]
    SWK -- ort and ort-tjs files --> RC[omnivoice-runtime cache-first]
    REQ --> APPC[App code asks for model file]
    APPC --> MC{In model cache?}
    MC -- yes --> USE[Use cached bytes]
    MC -- no, online --> DL[Download with retry and Range resume] --> USE
    MC -- no, offline --> ERR[Show offline notice, not an error colour]
```

**Fig. 5.5: Resumable model download**

```mermaid
flowchart TB
    A([Start file]) --> B{Partial bytes held?}
    B -- yes --> C[Send Range: bytes=start-]
    B -- no --> D[Plain request]
    C --> E[Stream, report progress, cancel supported]
    D --> E
    E --> F{Network error?}
    F -- yes, attempt below 24 --> G[Wait 300 ms times attempt] --> B
    F -- no --> H[Verify size, store in Cache Storage]
    H --> I([Done])
```

<!-- Retry limit and back-off: src/engine/cache.ts lines 192-223 (attempts = 24, delay 300 ms * attempt, Range header). Motivation: Hugging Face Xet ERR_NETWORK_CHANGED aborted multi-GB fetches (docs/RESULTS.md). Verification details to be confirmed against cache.ts [CONFIRM WITH TEAM]. -->

**Offline-pack onboarding.** On the first visit the user chooses languages and features (Speak, Listen, Translate, Converse). A planner (`src/ui/onboarding/pack.ts`) computes the list of required files and the total size from device capabilities, expands Converse to its dependencies (Speak, Listen, Translate), flags low-end devices (no WebGPU or 4 GB of memory or less), checks the storage quota, and the chosen pack is saved so that a readiness status can show whether everything needed is present. <!-- src/ui/onboarding/pack.ts: isLowEnd, effectiveFeatures, PackPlan fields; commit 1d8226c --> The app can also be installed to the home screen through a custom install button. <!-- src/ui/install/*; commit 1d8226c -->

**Cache policy.** The initiation report proposed LRU eviction. The implemented policy is explicit pruning (“Remove other models”), per-model deletion in the Models tab, and clearing the model cache; automatic LRU eviction by last-use time is not present in `src/engine/cache.ts`. <!-- src/engine/cache.ts pruneCache, clearModelCache; docs/RESULTS.md "Cache manager (P6)" --> [CONFIRM WITH TEAM whether automatic LRU should be claimed or listed as future work; this draft lists it as future work.]

## 5.5 Memory Manager

`IdleReleaser` (`src/engine/memory.ts`) arms a timer on every `touch()`; when the timeout elapses with no further activity it calls a release callback that disposes ONNX sessions and, on a best-effort basis, WebGPU buffers. `cancel()` stops the timer, and a re-entrancy flag prevents overlapping releases. An early bug in which the idle releaser disposed sessions in the middle of an operation was fixed by cancelling the timer during work and touching it on completion. <!-- src/engine/memory.ts; commit 0e18a21; src/engine/memory.test.ts 3 tests --> Sessions are created lazily and sequentially per stage. <!-- docs/ARCHITECTURE.md; docs/RESULTS.md -->

Device tiers (`phone`, `laptop`, `desktop`) are derived from WebGPU adapter information and device detection (`classifyTier` in `src/engine/capabilities.ts`); the onboarding planner and the capability panel use the tier, device memory and WebGPU availability to recommend a profile. <!-- src/engine/capabilities.ts; src/ui/onboarding/pack.ts --> Both workers use an idle timeout of 5 minutes (300 000 ms); the inference worker disposes the synthesizer sessions and posts a notice, and the speech worker disposes the Whisper and translation pipelines. <!-- src/worker/inference.worker.ts line 15; src/worker/speech.worker.ts line 54 -->

## 5.6 Internationalization

The interface is available in 20 locales: English and 19 translated dictionaries (Arabic, Bengali, German, Spanish, French, Gujarati, Hindi, Japanese, Kannada, Malayalam, Marathi, Punjabi, Portuguese, Russian, Swahili, Tamil, Telugu, Urdu, Simplified Chinese). <!-- src/ui/i18n/en.ts and src/ui/i18n/locales/*.ts; docs/progress.md "20 UI locales incl. hi/mr, RTL" --> The provider stores the choice in `localStorage` under `omnivoice.locale`. English strings are kept in `en.ts`, and a test (48 cases) checks all dictionaries. <!-- src/ui/i18n/i18n.test.ts --> Right-to-left languages (Arabic, Urdu) mirror the layout using logical CSS properties only. <!-- DESIGN.md "Rules"; src/engine/languages.ts rtl flag by script --> A quality review of machine-supplied translations by native speakers has not been done [FILL: reviewer names or state “machine translated, unreviewed”].

## 5.7 Key Algorithms

**Algorithm 1: Masked-diffusion generation with classifier-free guidance** <!-- docs/ALGORITHM.md -->

```text
input : text, language tag, optional reference codes and text, target length T, steps N = 32
t[i]  = tshift * s_i / (1 + (tshift - 1) * s_i),  s_i = i / N,  tshift = 0.1
ids   = [style tokens | text tokens | ref codes | MASK x T]  for 8 codebooks
total = 8 * T
for step in 0 .. N-1:
    k = ceil(total * (t[step+1] - t[step]));  last step takes the remainder
    c = log_softmax(model(cond ids));  u = log_softmax(model(uncond ids))
    lp = log_softmax(c + g * (c - u));  lp[MASK] = -inf          # g = 2.0
    pred = argmax(lp);  conf = max(lp)
    score = conf - codebook_index * 5.0
    score = score / 5.0 + gumbel_noise
    score[filled positions] = -inf
    write pred into the k highest-score positions of cond and uncond ids
return codes[8, T]  ->  Higgs decoder  ->  24 kHz waveform
```

**Algorithm 2: Resumable download** <!-- src/engine/cache.ts -->

```text
for attempt in 1 .. 24:
    try: request file with Range: bytes=received-; append stream; report progress
         if complete: verify size; put in Cache Storage; return
    except network error: wait 300 ms * attempt
raise download error
```

**Algorithm 3: Translation routing** <!-- src/engine/speech/models.ts -->

```text
route(src, tgt, engine):
    if src == tgt: return []
    if engine == nllb: return [direct NLLB leg] if both languages have FLORES codes else none
    direct = opus(src, tgt);  if direct: return [direct]
    a = opus(src, en);  b = opus(en, tgt)
    return [a, b] if both exist else none
```

**Algorithm 4: Idle release** <!-- src/engine/memory.ts -->

```text
touch():   clear timer; start timer(timeout)
on timer:  if not releasing: releasing = true; await onRelease(); releasing = false
```

**Algorithm 5: Offline pack planning** (outline) <!-- src/ui/onboarding/pack.ts -->

```text
features = expand(chosen features)       # converse adds speak, listen, translate
lowEnd   = no WebGPU or memory <= 4 GB
items    = OmniVoice files for device + ASR model + MT legs per language pair (+ NLLB if accepted)
total    = sum of item sizes;  overQuota = total > free storage
return plan
```

The exact selection of ASR size and fallback to system voice in Algorithm 5 must be filled from `pack.ts` [CONFIRM WITH TEAM].

## 5.8 Technology Stack

**Table 5.4: Technology stack**

| Layer | Technology | Version / note |
|---|---|---|
| Language | TypeScript | ~6.0 <!-- package.json --> |
| UI | React | 19.2 <!-- package.json --> |
| Build | Vite | 8.3 <!-- package.json --> |
| PWA | vite-plugin-pwa | 2.0 <!-- package.json --> |
| TTS runtime | onnxruntime-web | 1.30 <!-- package.json --> |
| Speech runtime | @huggingface/transformers | 4.3 <!-- package.json --> |
| Tests | Vitest, puppeteer-core | 3, 24 <!-- package.json --> |
| Lint | oxlint | 1.81 <!-- package.json --> |
| Typography | IBM Plex Sans, IBM Plex Sans Devanagari | self-hosted <!-- DESIGN.md --> |
| Model tooling | Python 3.11 or 3.12 virtual environments, PyTorch, ONNX, ONNX Runtime, faster-whisper | separate environments for reference, export, quantization <!-- AGENTS.md --> |
| Hosting | GitHub Pages, GitHub Actions (Node 22), Hugging Face Hub | <!-- .github/workflows/deploy.yml --> |

## 5.9 Team Roles

**Table 5.5: Team roles after the project grew**

| Team member | Area | Responsibilities |
|---|---|---|
| Atharva Pramod Deshmukh | Model pipeline and ONNX export | OmniVoice architecture study; bidirectional re-export (`tools/export_llm.py`); FP16 and INT4 quantization; parity and WER results analysis |
| Vinay Vijay Bankar | Browser inference runtime, speech and translation interface | TypeScript diffusion loop and CFG; WebGPU execution; code-switching pipeline; streaming and cloning; Listen, Translate and Converse tabs and speech worker integration [CONFIRM WITH TEAM] |
| Pranav Jagtap | Systems, offline PWA and evaluation | Cache and memory manager; device-tier selection; offline PWA and offline-pack onboarding; metrics harness, device-matrix and benchmark scripts; deployment [CONFIRM WITH TEAM] |

Guidance: Mrs. V. R. Sonar (project guide); reviews with Mrs. P. P. Bastawade; Capstone Project Coordinator Dr. A. N. Gedam. <!-- Initiation report section 3.10 -->

---

# CHAPTER 6: TESTING

## 6.1 Test Strategy

Testing is layered. (1) Unit tests (Vitest) cover pure logic in the engine and the interface. (2) Numerical parity tests compare the browser runtime with the Python reference on golden vectors. (3) Automated browser end-to-end scripts (puppeteer-core with system Chrome) test offline behaviour, mobile layout across emulated devices, the speech engine, and real-GPU TTS. (4) Task-level evaluation measures the word error rate of Whisper transcriptions of generated audio and spectral metrics. (5) Manual device tests on physical phones are listed as pending. <!-- AGENTS.md "Test recipes"; docs/progress.md --> The initiation report’s methodology (every metric regenerated by scripts) is retained. <!-- Initiation report section 3.4 -->

Environment notes: WebGPU without a real GPU can be emulated with SwiftShader (`--use-webgpu-adapter=swiftshader`), which validates operator support but not speed; headless Chrome exposes no WebGPU adapter on the development machine, so real-GPU runs use headful Chrome. <!-- AGENTS.md "Test recipes"; docs/RESULTS.md -->

## 6.2 Unit Tests

`npm test` (Vitest 3.2.7) was run for this report and passed: 16 test files, 139 tests, 0 failures. <!-- output of `npm test` run on 2026-12-05 in /home/boi/Projects/OmniVoiceWeb; docs/progress.md recorded 55/55 on the first day of the final phase, so the count has grown since -->

**Table 6.1: Unit tests by file**

| Test file | Tests | Area |
|---|---|---|
| `src/engine/memory.test.ts` | 3 | Idle release timer |
| `src/engine/manifest.test.ts` | 4 | Model registry |
| `src/engine/streaming.test.ts` | 8 | Sentence chunking |
| `src/engine/cache.test.ts` | 3 | Cache helpers |
| `src/engine/sanitize.test.ts` | 5 | Input sanitization |
| `src/ui/onboarding/pack.test.ts` | 9 | Offline pack planner |
| `src/ui/converse/logic.test.ts` | 10 | Converse state machine |
| `src/engine/cloning.test.ts` | 6 | Cloning preprocessing |
| `src/engine/algorithm.test.ts` | 3 | Diffusion loop with mock step |
| `src/engine/audio.test.ts` | 3 | WAV and audio helpers |
| `src/engine/metrics.test.ts` | 5 | Audio metrics |
| `src/ui/speech/speech.test.ts` | 6 | Speech UI helpers |
| `src/engine/cfg.test.ts` | 6 | CFG scoring |
| `src/engine/transliterate.test.ts` | 9 | Transliteration |
| `src/engine/speech/speech.test.ts` | 11 | Translation routing and model catalogue |
| `src/ui/i18n/i18n.test.ts` | 48 | Locale dictionaries |
| **Total** | **139** | |

<!-- Per-file counts: output of `npm test` run 2026-12-05. Area descriptions inferred from file names; verify [CONFIRM WITH TEAM]. -->

## 6.3 End-to-End and Device Tests

**Table 6.2: Automated end-to-end scripts**

| Script | npm alias | Purpose | Result source |
|---|---|---|---|
| `scripts/smoke.mjs` | `npm run smoke -- <url>` | UI smoke on desktop and iPhone/iPad emulation | initiation baseline |
| `scripts/offline.mjs` | `npm run offline` | Register service worker, go offline, reload, check the app shell renders | docs/progress.md: “OFFLINE OK” |
| `scripts/mobile.mjs` | `npm run mobile` | Device matrix across emulated profiles and all six routes; records FCP and LCP, horizontal overflow, touch-target count; `--adb` drives a real phone | harness exists; results pending |
| `scripts/e2e-speech.mjs` | n/a (node) | Node test of Opus-MT and NLLB en to hi translation and Whisper transcription of an espeak-ng generated clip | docs/progress.md |
| `scripts/e2e-tts.mjs` | n/a (node) | Full OmniVoice TTS in Chrome, with options for software or real GPU (`E2E_REALGPU`, `E2E_HEADFUL`, `E2E_PROFILE`) | docs/RESULTS.md |
| `scripts/e2e-clone.mjs` | n/a | Browser cloning flow | docs/RESULTS.md |
| `scripts/parity.mjs`, `generation-parity.mjs` | `npm run parity`, `parity:gen` | ORT-web versus Python reference | docs/RESULTS.md |
| `scripts/probe-gpu.mjs`, `feat.mjs` | n/a | WebGPU adapter and feature probes | docs/RESULTS.md |

<!-- package.json scripts; script headers; results as cited. -->

**Table 6.3: Emulated device profiles (`scripts/mobile.mjs`)**

| Profile | Viewport | CPU throttle | Network | Emulated memory / cores | WebGPU |
|---|---|---|---|---|---|
| lowend-android | 360 x 640 | 6x | slow 4G | 2 GB, 4 cores | removed |
| budget-android | 393 x 873 | 4x | fast 4G | 4 GB, 8 cores | removed |
| iphone-se | 375 x 667 | 2x | none set | `deviceMemory` undefined | not changed |
| pixel-8 | 412 x 915 | 1x | none set | not changed | not changed |
| ipad | 820 x 1180 | 1x | none set | not changed | not changed |
| laptop | 1366 x 768 | 1x | none set | not changed | not changed |
| desktop | 1920 x 1080 | none | none set | not changed | not changed |

<!-- scripts/mobile.mjs DEVICES array (lines 25-31): viewport, cpu, net (SLOW_4G latency 150 ms, 1.6 down; FAST_4G latency 60 ms, 9 down; units as in the script), emu. "Network none set" means no throttle key is present in the profile. -->

## 6.4 Test Cases

Only outcomes that exist in the project documents are filled in. Rows marked [FILL: device result] need a physical or emulated run before submission.

**Table 6.4: Test cases**

| ID | Input / action | Expected | Actual | Status | Source |
|---|---|---|---|---|---|
| TC-01 | `npm test` | All unit tests pass | 139 of 139 passed in 16 files | Pass | npm test run 2026-12-05 |
| TC-02 | Codec parity: 1 s synthetic waveform through `quantizer_encoder` (WASM vs reference) | Codes identical | 100% exact | Pass | docs/RESULTS.md |
| TC-03 | `higgs_decoder` parity | Cosine near 1 | max abs diff 4.68e-4, relative 9.0e-4, cosine 1.00000 | Pass | docs/RESULTS.md |
| TC-04 | Step-0 logits, int4 greedy, code-switched sentence “Hello, kaise ho tum? Let’s test.” | Cosine at least 0.999 | 0.999996 | Pass | docs/RESULTS.md |
| TC-05 | Public causal export, reference sentence | Exact transcription | “Please, please, please, please, please.” | Fail (root cause found, fixed by TC-06) | docs/RESULTS.md |
| TC-06 | Bidirectional re-export + CFG, reference sentence (Python) | Exact transcription | Exact, WER 0.00 | Pass | docs/RESULTS.md; eval/results.json |
| TC-07 | Browser int4 on real GPU, “The quick brown fox jumps over the lazy dog.” | Exact transcription | Exact, WER 0.00, 2.56 s audio | Pass | eval/results.json `browser-int4-bidir` |
| TC-08 | Browser fp32 on real GPU, same sentence | Exact | Exact, WER 0.00 | Pass | eval/results.json `browser-fp32-bidir` |
| TC-09 | Browser int4, short text “Hello world.” | Intelligible | Non-speech, WER 2.00 | Fail (known limitation) | eval/results.json `browser-int4-short`; docs/RESULTS.md |
| TC-10 | Code-switched sentence “Hola, kaise ho tum? Aaj hum ek test kar rahe hain.” (Python bidirectional) | Mixed-language speech | Transcribed as Devanagari “अला कैसे हो तुम आज हम एक टेस्ट कर रहे हैं” | Pass (qualitative) | docs/RESULTS.md |
| TC-11 | Cloning, precomputed voice | Exact | Exact, WER 0.00, 2.84 s | Pass | docs/RESULTS.md |
| TC-12 | Cloning, in-browser encode of an 8.4 s clip | Exact | Exact, WER 0.00; encode about 1.3 s | Pass | docs/RESULTS.md |
| TC-13 | Cloning, long paragraph (about 130 words) | Intelligible | 67.0 s audio, WER 0.53 (proper nouns garbled) | Partial | docs/RESULTS.md |
| TC-14 | Offline reload: register service worker, set offline, reload | App shell renders | “OFFLINE OK” | Pass | docs/progress.md |
| TC-15 | Translation en to hi with Opus-MT and NLLB (Node) | Devanagari output | “आज आप कैसे हैं?” (both engines) | Pass | docs/progress.md |
| TC-16 | Whisper base transcription of generated clip (Node) | Exact transcript | Exact transcript | Pass | docs/progress.md |
| TC-17 | Browser Translate tab en to hi | Devanagari output | “आज आप कैसे हैं?” | Pass | docs/progress.md (commit 06e6c9c) |
| TC-18 | Dtype catalogue check | Every dtype is a valid Transformers.js value | covered by the “catalog dtypes” unit test | Pass | docs/known-issues.md; speech.test.ts |
| TC-19 | WASM-only device, TTS | Audio or clear message | Watchdog aborts after 120 s with a message to use a WebGPU browser | Known limitation | AGENTS.md; useSynthesizer.ts |
| TC-20 | Device matrix, 7 emulated profiles x 6 routes: overflow, tap targets, FCP, LCP | No horizontal overflow; targets at least 44 px | [FILL: device result] | [FILL] | `npm run mobile` output |
| TC-21 | Real Android phone (Chrome, `--adb`) TTS int4 Lite | Audio, record RTF, TTFA, memory | [FILL: device result] | [FILL] | in-app benchmark export |
| TC-22 | iPhone/iPad Safari 18, TTS | Audio or fallback notice | [FILL: device result] | [FILL] | manual test |
| TC-23 | Airplane-mode run on a phone: Speak, Listen, Translate, Converse | All work from cache | [FILL: device result] | [FILL] | manual test |
| TC-24 | Install as PWA on Android and desktop | Installs, launches standalone | [FILL: device result] | [FILL] | manual test |
| TC-25 | RTL interface (Arabic, Urdu) screenshot review | Layout mirrored, no clipping | [FILL: device result] | [FILL] | manual review |
| TC-26 | Long-input stability (many sentences) | Completes or cancels cleanly | Hardening commit 1e04d99 (“safe chunking + cooperative cancel”); measured run [FILL: device result] | [FILL] | git log |
| TC-27 | Speech-to-text with each Whisper tier in the browser | Transcript | [FILL: device result] | [FILL] | manual test |

---

# CHAPTER 7: RESULTS AND DISCUSSION

## 7.1 Size and Quality Across the Precision Ladder

Test sentence: “The quick brown fox jumps over the lazy dog.” Round-trip WER is computed by transcribing the generated audio with faster-whisper `base` (CPU, int8) and comparing with the input. <!-- docs/RESULTS.md "Task-level evaluation"; tools/evaluate.py -->

**Table 7.1: Size and quality across the precision ladder**

| Variant | Backbone size | Runtime | Duration (s) | Speech-band energy | ASR round-trip | WER |
|---|---|---|---|---|---|---|
| PyTorch reference | n/a | CUDA | 2.64 | 90.2% | exact | 0.00 |
| Python fp32 bidirectional | 1.77 GB | CUDA | 2.64 | 76.5% | exact | 0.00 |
| Python fp16 bidirectional | 885 MB | CUDA | 2.64 | 68.7% | exact | 0.00 |
| Python int4 bidirectional | 280 MB | CPU/CUDA tool | 2.64 | 85.5% | exact | 0.00 |
| Browser fp32 bidirectional | 1.77 GB | WebGPU | 2.56 | 87.0% | exact | 0.00 |
| **Browser int4 bidirectional** | **280 MB** | **WebGPU** | **2.56** | **85.9%** | **exact** | **0.00** |
| Browser int4, “Hello world.” | 280 MB | WebGPU | 1.44 | 4.3% | none | 2.00 |
| Python int4 clone, synthetic reference | 280 MB | tool | 2.40 | 38.0% | “This is a Clone Fox jumps over speaking now.” | 0.57 |

<!-- eval/results.json (duration_s, speech_band, wer, asr); sizes README.md and docs/RESULTS.md. Duration is the length of the generated audio clip (duration_s), NOT the time taken to generate it; see OUTLINE.md [VERIFY] because the initiation report and PRODUCT.md call 2.56 s “generation time”. The runtime of the Python int4 row is not stated in the sources [VERIFY]. -->

**Discussion.** Every fp32, fp16 and int4 variant, in Python and in the browser, reproduces the sentence with WER 0.00, so the TypeScript port and the INT4 quantization are lossless at the task level for normal-length input. INT4 is 6.3 times smaller than FP32 (1.77 GB to 280 MB). <!-- docs/RESULTS.md; README.md --> Speech-band energy is a diagnostic only; it varies between variants without affecting intelligibility. The sample is a single sentence; broader code-switched test sets (Hinglish and Marathi-English) and a naturalness score (UTMOS) are not yet available [FILL: larger code-switched evaluation set results, if time permits].

Two failures are recorded honestly. Very short auto-voice input (“Hello world.”, 35 frames) decodes to non-speech, matching a limitation reported in prior art; a reference voice (cloning) stabilizes short input. Cloning from a synthetic, model-generated reference leaks reference words (WER 0.57). <!-- docs/RESULTS.md -->

## 7.2 Numerical Parity

**Table 7.2: Operator parity, ORT Web (WASM) versus Python CPU execution provider (int4 export)**

| Sub-model | Shape | Max abs diff | Relative diff | Cosine | Argmax agreement |
|---|---|---|---|---|---|
| `audio_embeddings_encoder` | [1,20,1024] | 0.0 | 0.0 | 1.00000 | n/a |
| `audio_heads_decoder` | [1,8,16,1025] | 7.25e-3 | 5.8e-3 | 0.99998 | 99.22% |
| `llm_decoder` (28 int4 layers) | [1,20,1024] | 1.04 | 6.4e-3 | 0.99999 | n/a |

<!-- docs/RESULTS.md "Parity: ORT-web WASM vs ORT Python CPU EP". Tolerance policy there: pass if relative max <= 1e-2 or cosine >= 0.999 or argmax >= 99.9%. -->

Codec parity (Higgs Audio V2): acoustic encoder relative difference 4.0e-4, semantic encoder 1.4e-3, quantizer codes 100% exact, decoder 9.0e-4 (see TC-02, TC-03). <!-- docs/RESULTS.md "Codec parity" -->

**Diffusion-loop fidelity.** For the greedy loop without CFG, the logits matched at step 0 (cosine 0.999996, passing the initiation gate of at least 0.999) yet 16.41% of arg-max tokens differed (agreement 83.59%), and agreement after 32 steps was 40.5%. <!-- docs/RESULTS.md "Diffusion loop fidelity" --> The finding is that weight-level error and even logit cosine are poor proxies for TTS quality; task-level metrics (round-trip WER) are the arbiter. <!-- docs/RESULTS.md "Interpretation" -->

**Real-GPU limitation.** On the test adapter (headful Chrome, NVIDIA Ampere), `shader-f16` was absent, so FP16 could not run in the browser; INT4 and FP32 ran. <!-- docs/RESULTS.md --> This is why INT4 is the shipped default.

## 7.3 Voice Cloning

**Table 7.3: Voice cloning results**

| Path | Mechanism | Encode time | Output | ASR | WER |
|---|---|---|---|---|---|
| Precomputed voice | `tools/precompute_voices.py` to `public/voices.json` | instant | 2.84 s | exact | 0.00 |
| In-browser encode | uploaded clip to `engine/cloning.ts` | about 1.3 s for an 8.4 s clip | 2.84 s | exact | 0.00 |

<!-- docs/RESULTS.md "Browser voice cloning". Encode detail there: acoustic 70 ms, semantic 160 ms, quantizer 30 ms on the RTX 3090. -->

## 7.4 Speech Engine End-to-End

**Table 7.4: Speech engine end-to-end results**

| Test | Environment | Result |
|---|---|---|
| Opus-MT en to hi, “How are you today?” | Node, CPU, `scripts/e2e-speech.mjs` | “आज आप कैसे हैं?” |
| NLLB-200 en to hi, same text | Node, CPU | “आज आप कैसे हैं?” |
| Whisper Base transcription of a synthetic clip | Node, CPU | exact transcript |
| Translate tab en to hi | Browser | “आज आप कैसे हैं?” |

<!-- docs/progress.md entries for commits 4005bfc and 06e6c9c; the e2e script prints both engine outputs. The Whisper clip text is “Hello, this is a test of the offline speech recognition system.” (scripts/e2e-speech.mjs). Timings were not recorded: [FILL: ASR and MT latency per tier from device runs]. -->

## 7.5 Device Matrix (to be filled)

The initiation report planned a device matrix (desktop with discrete GPU; laptop with integrated GPU; Android phone with WebGPU; iPhone or iPad with Safari 18; device without WebGPU). The measurements below require running the application on each device and exporting the numbers from the in-app results or the benchmark export. [CONFIRM WITH TEAM: this draft assumes a benchmark export exists in the final build; the repository snapshot used for this report contains in-app TTFA/RTF display and a results dashboard but no export function was found in `src/`.]

**Table 7.5: Device matrix, TTS speed and memory**

| Device | Browser | Profile | Backend | Load time | TTFA | RTF | Peak memory | WER |
|---|---|---|---|---|---|---|---|---|
| Desktop, RTX 3090 | Chrome (headful) | int4 Lite | WebGPU | [FILL] | [FILL] | [FILL] | [FILL] | 0.00 (eval/results.json) |
| Laptop, integrated GPU | [FILL] | int4 | WebGPU | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |
| Android phone with WebGPU | Chrome | int4 Lite | WebGPU | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |
| iPhone / iPad | Safari 18 | int4 Lite | WebGPU | [FILL] | [FILL] | [FILL] | [FILL] | [FILL] |
| Device without WebGPU | any | n/a | system-voice fallback | n/a | [FILL] | n/a | [FILL] | n/a |

**Table 7.6: Device matrix, speech and translation**

| Device | Whisper tier | ASR latency (s per 10 s of audio) | Opus-MT latency | NLLB latency | Converse round trip |
|---|---|---|---|---|---|
| Desktop | base / small / turbo | [FILL] | [FILL] | [FILL] | [FILL] |
| Laptop | base / small | [FILL] | [FILL] | [FILL] | [FILL] |
| Android phone | base | [FILL] | [FILL] | [FILL] | [FILL] |
| Low-end phone | base | [FILL] | [FILL] | n/a | [FILL] |

**Emulated layout results** from `npm run mobile` (FCP, LCP, overflow, tap targets per profile): [FILL: paste the table written by the script].

## 7.6 Comparison with the Initiation Quality Gates

**Table 7.7: Initiation quality gates versus outcome**

| Gate (initiation report 3.11) | Target | Outcome | Evidence |
|---|---|---|---|
| Model size | INT4 about 280 MB; FP16 about 885 MB | 280 MB and 885 MB | README.md |
| Logit parity | Step-0 cosine at least 0.999 | 0.999996 | docs/RESULTS.md |
| WER | Close to FP32 baseline | 0.00 for fp32, fp16 and int4 on the test sentence | eval/results.json |
| RTF | Reported per device | [FILL: device result] | benchmark export |
| TTFA | Reported per device and profile | [FILL: device result] | benchmark export |
| Peak memory | Within profile budgets | [FILL: device result] | benchmark export |
| MOS proxy (UTMOS) | Compared across variants | Not measured | docs/PRIOR_ART.md lists UTMOS as open |
| Variants | FP16, INT8, INT4, mixed | FP16, INT4 (and FP32 reference); INT8 and mixed not reported | docs/RESULTS.md [CONFIRM WITH TEAM] |

**Discussion of the speech extension.** The extension adds three capabilities without adding a server: transcription, translation and voice translation. The design choice of two translation engines lets a user trade size for coverage: roughly 80 MB per pair for the lite engine against about 895 MB for one model covering 200 languages. <!-- src/engine/speech/models.ts --> The device choice (WebGPU with WASM fallback) in the speech worker means these features remain usable on phones without WebGPU, unlike OmniVoice TTS, which needs WebGPU for acceptable speed. <!-- src/worker/speech.worker.ts; AGENTS.md -->

---

# CHAPTER 8: CONCLUSION, LIMITATIONS AND FUTURE SCOPE

## 8.1 Conclusion

This project set out to run a code-switching, diffusion-based TTS model entirely inside a browser. The work found that the public ONNX export of OmniVoice is causal and therefore ignores the text, corrected it with a bidirectional re-export, ported the full classifier-free-guidance unmasking algorithm to TypeScript, and quantized the backbone to INT4. The resulting 280 MB model, 6.3 times smaller than FP32, reproduced the reference transcription exactly in the browser on a real GPU (WER 0.00). <!-- README.md; eval/results.json --> The project then grew into an offline speech toolkit with speech-to-text, translation and voice translation, an installable offline PWA with offline-pack onboarding, a 20-language interface and a mobile-first Swiss design. After the first online visit, all features run without a network, an account or a server, and no text or audio leaves the device. Automated tests (139 unit tests and end-to-end scripts) pass; measurements on physical devices are listed as pending in Chapter 7.

## 8.2 Features and Limitations

**Features**
- Runs fully on-device; text and audio never leave the browser.
- Code-switched TTS with one consistent voice; voice cloning with a consent step.
- Offline speech-to-text, text translation and face-to-face voice translation.
- Installable PWA, offline-pack onboarding that shows download sizes first.
- Resumable downloads, idle release of sessions, device-based recommendations.
- 20-language interface with right-to-left support.

**Limitations**
- OmniVoice TTS needs WebGPU for usable speed; the CPU (WASM) path did not complete generation in tests, and the app aborts it after 120 s. <!-- AGENTS.md -->
- FP16 requires the `shader-f16` GPU feature, which the test adapter lacked, so FP16 is not usable on every GPU.
- Very short text without a reference voice can decode to non-speech; cloning from a synthetic reference leaks reference words; long-form cloning garbles rare proper nouns (WER 0.53 on a long paragraph). <!-- docs/RESULTS.md -->
- Quality was measured on a single reference sentence and a few cloning clips; no UTMOS and no large code-switched test set yet.
- Physical device measurements (RTF, TTFA, peak memory on phones) are pending.
- INT8 and mixed-precision variants from the initiation plan were not reported. [CONFIRM WITH TEAM]
- Cache management is by explicit pruning and deletion, not automatic LRU.
- Two ONNX Runtime copies (1.30 and 1.31-dev) increase bundle size; the main JavaScript chunk is 714 kB and needs code-splitting. <!-- docs/known-issues.md -->
- OmniVoice and NLLB weights are non-commercial (CC-BY-NC).
- Interface translations were not reviewed by native speakers [FILL: confirm].
- IndicTrans2 is not integrated.

## 8.3 Future Scope

- WASM-safe backbone and embeddings so that TTS also works on devices without WebGPU.
- Progressive shard loading to reduce time to first audio on first use.
- Automatic LRU cache eviction and a storage quota advisor.
- IndicTrans2 integration once a vetted ONNX export exists.
- UTMOS and larger Hinglish and Marathi-English evaluation sets.
- Cloning with clean human references and reference-exact alignment checks.
- Code-splitting and a single shared ONNX Runtime copy.
- More languages and dialects; speaker-independent voice presets.

<!-- Future items derive from docs/progress.md, docs/RESULTS.md "Open", docs/known-issues.md, docs/decisions.md and the initiation report’s future scope. -->

---

# REFERENCES

References [1]-[6] are retained from the initiation report. Items marked [VERIFY] could not be confirmed from the project files and must be checked against the original source before submission.

[1] OmniVoice Web project repository, https://github.com/boinoboi/OmniVoiceWeb, accessed 2026.

[2] Y. Ren et al., “FastSpeech 2: Fast and High-Quality End-to-End Text to Speech,” in Proc. ICLR, 2021.

[3] J. Kong, J. Kim and J. Bae, “HiFi-GAN: Generative Adversarial Networks for Efficient and High Fidelity Speech Synthesis,” in Proc. NeurIPS, 2020.

[4] A. Défossez, J. Copet, G. Synnaeve and Y. Adi, “High Fidelity Neural Audio Compression,” Trans. Mach. Learn. Res., 2023. [VERIFY author list]

[5] T. Dettmers, M. Lewis, Y. Belkada and L. Zettlemoyer, “LLM.int8(): 8-bit Matrix Multiplication for Transformers at Scale,” in Proc. NeurIPS, 2022. [VERIFY author list]

[6] A. Radford et al., “Robust Speech Recognition via Large-Scale Weak Supervision,” in Proc. ICML, 2023.

[7] H. Chang, H. Zhang, L. Jiang, C. Liu and W. T. Freeman, “MaskGIT: Masked Generative Image Transformer,” in Proc. IEEE/CVF CVPR, 2022. [VERIFY]

[8] J. Ho and T. Salimans, “Classifier-Free Diffusion Guidance,” arXiv:2207.12598, 2022. [VERIFY]

[9] E. Frantar, S. Ashkboos, T. Hoefler and D. Alistarh, “GPTQ: Accurate Post-Training Quantization for Generative Pre-trained Transformers,” in Proc. ICLR, 2023. [VERIFY]

[10] ONNX Runtime documentation, “Quantize ONNX models” and large-model guidance, https://onnxruntime.ai/docs/, accessed 2026. [VERIFY URL and access date]

[11] ONNX Runtime Web documentation, external data and WebGPU execution provider, https://onnxruntime.ai/docs/tutorials/web/, accessed 2026. [VERIFY URL and access date]

[12] W3C, “WebGPU,” W3C Candidate Recommendation Draft, 2025, https://www.w3.org/TR/webgpu/. [VERIFY status and date]

[13] J. Tiedemann and S. Thottingal, “OPUS-MT: Building open translation services for the World,” in Proc. EAMT, 2020. [VERIFY]

[14] M. Junczys-Dowmunt et al., “Marian: Fast Neural Machine Translation in C++,” in Proc. ACL 2018, System Demonstrations, 2018. [VERIFY]

[15] NLLB Team, M. R. Costa-jussà et al., “No Language Left Behind: Scaling Human-Centered Machine Translation,” arXiv:2207.04672, 2022. [VERIFY]

[16] J. Gala et al., “IndicTrans2: Towards High-Quality and Accessible Machine Translation Models for all 22 Scheduled Indian Languages,” Trans. Mach. Learn. Res., 2023. [VERIFY]

[17] A. Vaswani et al., “Attention Is All You Need,” in Proc. NeurIPS, 2017. [VERIFY]

[18] Qwen Team, “Qwen3 Technical Report,” arXiv:2505.09388, 2025. [VERIFY]

[19] W3C, “Service Workers,” W3C Working Draft / Candidate Recommendation, https://www.w3.org/TR/service-workers/. [VERIFY status and date]

[20] W3C, “Web Application Manifest,” https://www.w3.org/TR/appmanifest/. [VERIFY status and date]

[21] MDN Web Docs, “Cache,” “IndexedDB API,” “Progressive web apps,” https://developer.mozilla.org/, accessed 2026. [VERIFY access date]

[22] Hugging Face, “Transformers.js documentation,” https://huggingface.co/docs/transformers.js, accessed 2026. [VERIFY access date]

[23] k2-fsa, “OmniVoice” model card and code, https://huggingface.co/k2-fsa/OmniVoice, accessed 2026. [VERIFY: add the OmniVoice paper citation if one exists]

[24] Boson AI, “Higgs Audio V2” (audio tokenizer used by OmniVoice). [VERIFY: exact title, authors, URL]

[25] Hugging Face Hub, model repositories `PranavBoi/omnivoice-web`, `onnx-community/whisper-*`, `Xenova/opus-mt-*`, `Xenova/nllb-200-distilled-600M`, accessed 2026. [VERIFY access date]

---

# APPENDIX A: USER MANUAL

<!-- Based on the tab structure in PRODUCT.md, DESIGN.md and src/ui/tabs. Wording of on-screen labels must be checked against the English strings in src/ui/i18n/en.ts before submission [CONFIRM WITH TEAM]. Screenshots: [FILL]. -->

## A.1 Before You Start

1. Use a recent browser (Chrome or Edge 113 or newer, Safari 18 or newer, Firefox 141 or newer). OmniVoice speech output needs WebGPU; listening and translation also work without it. <!-- README.md; speech.worker.ts -->
2. Connect to the internet for the first visit only. Models are downloaded once and stored in the browser.
3. Allow the microphone when asked, for Listen and Converse.

## A.2 First Run and Offline Install

1. Open the site (https://boinoboi.github.io/OmniVoiceWeb/). <!-- AGENTS.md -->
2. In the onboarding, select your languages and the features you want: Speak, Listen, Translate, Converse.
3. Read the list of downloads and the total size. A low-end phone will be advised to use the smaller options.
4. Confirm. A progress line shows the downloads; if the network drops, the download resumes.
5. Wait for the readiness status to show that the pack is ready for offline use.
6. Install the app with the Install button, or from the browser menu (Add to Home Screen / Install app). The app then opens like a normal app and works in airplane mode.

## A.3 Speak (text to speech)

1. Open the **Speak** tab.
2. Type or paste text. You may mix languages in one sentence. Romanized text (for example Hinglish) is shown converted to native script as a preview.
3. Press **Speak**. Playback starts when the first sentence is ready; progress, time to first audio and real-time factor are shown.
4. Optional voice cloning: tick the consent checkbox, then choose a short reference clip you own or are permitted to use, or pick a stored voice. Do not clone another person’s voice without their consent.
5. On a device without WebGPU, use the system voice option.

## A.4 Listen (speech to text)

1. Open the **Listen** tab and choose the spoken language and model size (Base is fastest; Small is more accurate; Large v3 Turbo needs WebGPU).
2. Press record, speak, and stop; or upload an audio file.
3. Read the transcript. It can be sent to Translate or Speak using the hand-off action.

## A.5 Translate (text to text)

1. Open the **Translate** tab, choose source and target languages and the engine: Lite (small per-pair download) or Global (NLLB-200, large download, 200 languages).
2. Type text and press Translate. If no direct pair exists, the lite engine goes through English automatically.
3. Send the result to Speak to hear it.

## A.6 Converse (voice translation)

1. Open the **Converse** tab and choose the two languages of the conversation.
2. The first speaker records a sentence. The screen shows the stages: listening, understanding, translating, speaking.
3. The translation is spoken for the other person. The second speaker answers in the same way.
4. Past conversations are kept on this device and can be reviewed or deleted.

## A.7 Models (download and storage)

Open the **Models** tab to see which models are stored, their sizes, and to download or delete them. Delete models you no longer need to free space.

## A.8 Lab (diagnostics and results)

Open the **Lab** tab to run a system check (WebGPU, memory, device tier), engine tests (test tone, decoder test), and view the results dashboard with the size, quality and speed table.

## A.9 Change the Interface Language

Use the language switcher in the header or navigation. Twenty languages are available, including right-to-left languages. The choice is remembered.

## A.10 Troubleshooting

| Symptom | Likely cause | Action |
|---|---|---|
| Speak shows a message to use a WebGPU browser | No WebGPU or CPU path too slow | Use Chrome or Edge on a device with WebGPU, or the system voice |
| Download stops | Network change | Reopen the page; the download resumes |
| Audio is silent for very short text | Short auto-voice limitation | Use a longer sentence or a reference voice |
| App does not open offline | Pack not downloaded or storage cleared | Reconnect once and finish the download |

<!-- Rows from docs/RESULTS.md, AGENTS.md, src/ui/useSynthesizer.ts. -->

---

# APPENDIX B: DEPLOYMENT GUIDE

<!-- Commands from AGENTS.md "Commands", README.md "Deployment", .github/workflows/deploy.yml. -->

## B.1 Local Development

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # tsc -b && vite build
npm run preview    # serves dist on http://localhost:4173
npm run lint
npm test
```

The ONNX Runtime WebAssembly files are copied into `public/ort/` by `scripts/copy-ort.mjs` (`npm run ort:copy`); this runs automatically before `dev` and `build`.

## B.2 Deploying to GitHub Pages

1. Push the repository to GitHub and set **Settings, Pages, Build and deployment, Source** to **GitHub Actions**.
2. Push to `main`. The workflow `.github/workflows/deploy.yml` uses Node 22, runs `npm ci`, `node scripts/copy-ort.mjs` and `npm run build` with `BASE_PATH=/<repository name>/`, uploads `dist`, and deploys.
3. The site is served at `https://<user>.github.io/<repository>/`; this project’s address is https://boinoboi.github.io/OmniVoiceWeb/.
4. GitHub Pages cannot set COOP/COEP headers; the WebAssembly back end therefore runs on a single thread. WebGPU is unaffected.

Note: the working branch for this report is `final`; the workflow deploys on pushes to `main`. [CONFIRM WITH TEAM which branch is deployed for the demonstration.]

## B.3 Verification After Deployment

```bash
npm run build && npm run preview
npm run offline            # expects OFFLINE OK against http://localhost:4173/
npm run mobile             # device matrix (add --adb for a connected phone)
npm run smoke -- <url>     # desktop and iPhone/iPad smoke test
```

## B.4 Hosting the Models

Models are not bundled. OmniVoice files are fetched from the Hugging Face repository `PranavBoi/omnivoice-web` (base URL `BIDIR_BASE` in `src/engine/manifest.ts`); speech models come from `onnx-community/whisper-*`, `Xenova/opus-mt-*` and `Xenova/nllb-200-distilled-600M`. <!-- AGENTS.md; src/engine/speech/models.ts -->

---

# APPENDIX C: MODEL EXPORT AND EVALUATION COMMANDS

<!-- Verbatim from AGENTS.md "Reference commands (tools/)"; paths relative to the repository root. Python environments are git-ignored and must be recreated (tools/.venv, tools/.venv-ref with torch cu128 + omnivoice, tools/.venv-quant with Python 3.12, onnxruntime 1.20.1, onnx 1.16.2). -->

```bash
# Generate speech with the bidirectional model (Python reference check)
tools/.venv/bin/python tools/generate_cfg.py --llm bidir/llm_decoder_fp16.onnx \
  --provider CUDAExecutionProvider --text "..." --target 66 --scale 2 --out out.wav

# Re-export the LLM with bidirectional attention
tools/.venv-ref/bin/python tools/export_llm.py --dtype fp32|fp16 --name llm_decoder_fp16.onnx

# INT4 quantization (legacy quantizer, ONNX Runtime 1.20)
tools/.venv-quant/bin/python tools/quantize_llm_legacy.py

# Evaluation: round-trip WER and spectral metrics
tools/.venv/bin/python tools/evaluate.py --manifest eval/manifest.json   # writes eval/results.json

# Precompute reference voices for public/voices.json
tools/.venv/bin/python tools/precompute_voices.py

# Real-GPU end-to-end TTS in headful Chrome
E2E_REALGPU=1 E2E_HEADFUL=1 E2E_PROFILE=<profile dir> node scripts/e2e-tts.mjs http://localhost:4173/

# Speech engine end-to-end test (Node)
node scripts/e2e-speech.mjs
```

ASR and WER check: faster-whisper `WhisperModel('base', cpu, int8)`; audio resampled to 16 kHz; `vad_filter=False`. <!-- AGENTS.md -->

The `tools/convert_fp16.py` converter path is superseded by the native export. <!-- AGENTS.md -->

---

# APPENDIX D: GLOSSARY

| Term | Meaning |
|---|---|
| TTS | Text-to-speech: converting written text into spoken audio |
| STT / ASR | Speech-to-text / automatic speech recognition |
| Code-switching | Mixing two or more languages within one sentence or conversation |
| Diffusion (masked) | Generation method that fills in masked audio tokens over repeated steps; here 32 steps |
| CFG | Classifier-free guidance: combines conditional and unconditional predictions with a scale (2.0 here) |
| Codec | Network converting audio to discrete tokens and back (Higgs Audio V2, 8 codebooks, 24 kHz) |
| Bidirectional attention | Attention in which every position sees every other position (not causal) |
| ONNX | Open Neural Network Exchange, a portable model format run by ONNX Runtime |
| Quantization | Storing weights with fewer bits (FP16, INT8, INT4) to reduce size and memory |
| MatMulNBits | ONNX Runtime operator for block-quantized low-bit weights |
| WebGPU | Browser API giving web pages access to the GPU |
| WASM | WebAssembly, the CPU execution back end of ONNX Runtime Web |
| `shader-f16` | WebGPU feature enabling 16-bit floating-point shaders |
| Whisper | OpenAI’s speech recognition model family |
| Opus-MT | Compact per-language-pair translation models |
| NLLB-200 | “No Language Left Behind” model translating among 200 languages |
| PWA | Progressive Web App: installable, offline-capable web application |
| Service worker | Script that intercepts requests and serves cached files offline |
| Cache Storage | Browser API for storing request/response pairs, used for model files |
| IndexedDB | Browser database used for conversation history |
| Web Worker | Background thread for heavy computation |
| i18n / RTL | Internationalization / right-to-left layout |
| WER | Word error rate: accuracy of transcribing speech back to the input text |
| RTF | Real-time factor: generation time divided by audio duration |
| TTFA | Time to first audio after pressing Speak |
| Swiss style | International Typographic Style: grid, whitespace, hairline rules |
| LRU | Least recently used cache policy |
