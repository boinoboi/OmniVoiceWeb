# Final report outline and open markers

File: `docs/final-report/FINAL_REPORT.md` (Markdown, convert to .docx in the college format later). Every number has an HTML comment naming its source file. Figures are Mermaid blocks (Fig. x.y), tables are "Table x.y".

## Outline

- Front matter: title page, institute and department vision/mission, POs/PSOs (verbatim), certificate, acknowledgement, abstract, index, list of figures, list of tables.
- Ch1 Introduction: idea, motivation, brief description (+Fig 1.1), need, objectives, scope, organisation, team table.
- Ch2 Literature survey: neural TTS, compression, ASR/MT (Whisper, OPUS-MT, Marian, NLLB), web platform; comparison table; knowledge gap.
- Ch3 Problem statement and requirements: stakeholders, 15 FR, 11 NFR, software/hardware tables, constraints and licensing.
- Ch4 System design: architecture, module table, DFD 0/1, use-case, sequence (Speak, Converse), component, activity (first run), data stores, Swiss UI rationale and tokens.
- Ch5 Implementation: model pipeline (bidirectional re-export, int4), browser runtime (CFG loop, workers, WASM limit), speech engine, offline PWA and caching, memory manager, i18n, 5 algorithms in pseudo-code, tech stack, team roles.
- Ch6 Testing: 139 unit tests (16 files, from `npm test`), e2e scripts, emulated device profiles, 27 test cases (TC-01..19 filled from existing results, TC-20..27 pending).
- Ch7 Results: precision ladder (eval/results.json), parity, cloning, speech e2e, device matrix placeholders, gate comparison.
- Ch8 Conclusion, features, limitations, future scope.
- References [1]-[25] (IEEE), Appendix A user manual, B deployment, C export/eval commands, D glossary.

## Marker list

### [FILL] (data or text only the team can supply)
1. Title page and certificate: final capstone course name and code; Principal name (blank in initiation report).
2. Index, list of figures, list of tables: page numbers after .docx conversion.
3. NFR-03: numeric performance targets, if the guide set any.
4. Section 4.6: screenshots of each tab (use `scripts/screenshots.mjs` or `npm run mobile --out`).
5. Section 5.6: whether UI translations were reviewed by native speakers.
6. Table 6.4 TC-20..TC-27: results of the emulated device matrix (`npm run mobile`), real Android phone (`--adb`), iPhone/iPad Safari 18, airplane-mode run, PWA install, RTL review, long-input run, Whisper tiers.
7. Section 7.1: larger code-switched (Hinglish, Marathi-English) results and UTMOS, if time permits.
8. Table 7.4: ASR and MT latencies.
9. Table 7.5: per device load time, TTFA, RTF, peak memory, WER (desktop RTX 3090 row also needs RTF/TTFA/memory numbers).
10. Table 7.6: Whisper, Opus-MT, NLLB and Converse latencies per device.
11. Section 7.5: paste the table written by `npm run mobile`.
12. Table 7.7: RTF, TTFA, peak memory rows.

### [VERIFY] (check against the real source)
1. Refs [4] to [25]: author lists, venues, URLs, access dates. [7] MaskGIT link to OmniVoice is the team's interpretation. [16] IndicTrans2, [18] Qwen3, [23] OmniVoice paper (if any), [24] Higgs Audio V2 citation.
2. Table 7.1: "2.56 s" is `duration_s` (audio length) in eval/results.json. The initiation report, PRODUCT.md and AGENTS.md call it "generation time". The report treats it as clip duration; real generation time on the 3090 needs measuring (RESULTS.md gives about 3.7 s for Python fp32, 66 frames). The runtime of the Python int4 rows is not stated in the sources.
3. Profile sizes: docs/ARCHITECTURE.md says Lite about 423 MB and Full about 735 MB (download); README.md says about 470 MB and about 1.12 GB. Report uses ARCHITECTURE.md. Check against `src/engine/manifest.ts` totals.
4. Opus-MT size: decisions.md says about 75 MB per pair; `models.ts` says 80. Report uses 80.

### [CONFIRM WITH TEAM]
1. Role split: speech/translation UI (Listen, Translate, Converse) to Vinay (browser runtime); offline/PWA/benchmark to Pranav (systems). Tables 1.1 and 5.5.
2. Whether INT8 and mixed variants were done. The initiation plan lists them; no result exists in docs. Report lists FP32/FP16/INT4 only (Sections 1.6, 7.6, 8.2).
3. LRU eviction: initiation promised it; code has prune/delete only. Report lists automatic LRU as future work (Section 5.4).
4. Runpod sponsored cluster and actual project cost (Tables 3.4, 3.5).
5. Benchmark: no in-app benchmark export or benchmark code was found in `src/` or `scripts/` (only TTFA/RTF display, Lab dashboard, `mobile.mjs`). Section 7.5 assumes an export will exist. Add it or reword.
6. Module descriptions (Table 4.1), component wiring (Fig. 4.8), Converse gesture and stages (Fig. 4.7), onboarding planner branches (Fig. 4.9, Algorithm 5), Table 6.1 area labels, user manual wording (Appendix A) against `en.ts` and source.
7. Subject teacher line in acknowledgement; optional subtitle on title page; which branch is deployed (`final` vs `main`).

## Facts that changed since the initiation report (for guide discussion)
- Backbone shipped is int4 (280 MB), FP16 unusable on adapters without `shader-f16`.
- WASM TTS does not complete; WebGPU required for TTS. Speech features run on WASM or WebGPU.
- Scope grew: Whisper, Opus-MT, NLLB-200, Converse, PWA, onboarding, 20-language UI, Swiss design.
- IndicTrans2 deferred.
