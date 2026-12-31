# Speech study: ASR and MT quality of the shipped models (CPU, node)

Measures the models the app ships (`src/engine/speech/models.ts`) on public FLEURS test data.
Same functions as the app (`asr.ts` `loadAsr`/`transcribe`, `translate.ts` `translate`, `models.ts` `routeTranslation`), run in node on CPU.

## Files

- `run.mjs`: runner. Builds the 100-id set, transcribes, translates, cascades. Resumable.
- `hf-cpu-shim.mjs`: node-only shim, see Limits.
- `score.py`: scores the CSVs, writes `summary.json`, prints the tables below.
- `asr.csv` (600 rows), `mt.csv` (600 rows), `cascade.csv` (200 rows): raw outputs and timings.
- `hyps/*.jsonl`: resume store written by `run.mjs` (same data as the CSVs).
- `run-meta.json`: versions, CPU, model ids and dtypes, unsupported pairs, id list.
- `summary.json`: all scores, CIs, failure counts, 5 worst outputs per system.
- `.venv/`: Python venv (uv, Python 3.12.13), git-ignored.
- Raw FLEURS archives, extracted clips and `manifest.json` live outside git in `~/.cache/omnivoice-speech-study/`.

## Commands

```sh
# data + models (once)
hf download google/fleurs --repo-type dataset --local-dir ~/.cache/omnivoice-speech-study/fleurs \
  --include "data/en_us/test.tsv" --include "data/en_us/audio/test.tar.gz" \
  --include "data/hi_in/test.tsv" --include "data/hi_in/audio/test.tar.gz" \
  --include "data/mr_in/test.tsv" --include "data/mr_in/audio/test.tar.gz"
for r in onnx-community/whisper-base onnx-community/whisper-small Xenova/opus-mt-en-hi Xenova/opus-mt-hi-en Xenova/nllb-200-distilled-600M; do
  hf download $r --local-dir node_modules/@huggingface/transformers/.cache/$r --include "*.json" --include merges.txt --include vocab.json --include sentencepiece.bpe.model --include "onnx/encoder_model_quantized.onnx" --include "onnx/decoder_model_merged_quantized.onnx"
done

# python env
uv venv --python 3.12 eval/speech-study/.venv
uv pip install --python eval/speech-study/.venv/bin/python sacrebleu numpy huggingface_hub

# run (resumable; about 1.5 h on this machine)
OMP_NUM_THREADS=12 taskset -c 0-11 node --experimental-strip-types eval/speech-study/run.mjs
# score (deterministic; reproduces summary.json)
eval/speech-study/.venv/bin/python -I eval/speech-study/score.py
```

## Versions and machine

- Node v26.13.0; `@huggingface/transformers` 4.3.0 (the app's pinned version); onnxruntime-node 1.30.0.
- Python 3.12.13; sacrebleu 2.6.0; numpy 2.6.0.
- CPU: Intel(R) Core(TM) i9-14900K, 32 logical CPUs. Process pinned to CPUs 0-11 (`taskset`), `OMP_NUM_THREADS=12`, ORT `intraOpNumThreads=12`, `interOpNumThreads=1`.
- The GPUs were not used.
- Another process (`eval/study`, Python, about 100% of one core, then more) shared the machine during the run, so timings are noisy. Use them as rough CPU figures only.

## Setup

- Data: `google/fleurs` test split, languages en_us, hi_in, mr_in. The 100 ids are the first 100 numeric ids (ascending) present in all three languages, one recording per id. Reference = FLEURS `raw_transcription` (punctuation kept; normalisation applied at scoring). Ids: see `run-meta.json`.
- ASR systems: `asr-tiny` = `onnx-community/whisper-base`, `asr-standard` = `onnx-community/whisper-small`, both dtype `q8` (`model.dtype.wasm`). `asr-best` (large-v3-turbo) is WebGPU-only and was not run. Language passed explicitly (`en`, `hi`, `mr`). Task `transcribe`, `chunk_length_s` 30, `stride_length_s` 5 (as in `asr.ts`).
- MT: `routeTranslation` decides what is run. Opus-MT (`mt-lite`, `Xenova/opus-mt-{src}-{tgt}`, dtype q8): en-hi and hi-en. NLLB-200 distilled 600M (`mt-global`, `Xenova/nllb-200-distilled-600M`, dtype q8): all four directions. `translate()` as in the app (sentence split at 400 chars, `max_new_tokens` 512).
- Cascade: `asr-standard` transcript of hi and mr audio, then NLLB to en. Compared with the text-input NLLB score on the same ids.
- Timings: wall-clock per `transcribe`/`translate` call in node (`performance.now`). Model load and one warm-up translation are excluded. This is not browser timing.
- Normalisation: ASR = NFC, lowercase, every Unicode `P*` character (includes danda U+0964/U+0965) turned into a space, spaces collapsed. WER on words, CER on characters with spaces. MT = NFC and trim; case and punctuation kept; sacreBLEU defaults (BLEU 13a; chrF++ with `word_order=2`).
- Failures = call threw; output set to empty, kept in all scores. Empty output = empty string. Repetition loop = a word 3-gram occurs 4+ times, or output words exceed 3x reference words + 10. Counts are in the tables.
- CI: 95% percentile bootstrap over the 100 sentences, 10,000 resamples, `numpy.random.default_rng(20260101)`. Corpus-level scores (WER = sum of edits / sum of reference words; chrF++ and BLEU recomputed from sentence statistics). The same resample indices are used for cascade vs text-input, so the delta CI is paired.

## Results

ASR (lower is better)
| system | model (HF repo) | lang | n | WER [95% CI] | CER [95% CI] | fail | empty | loops | s/clip mean | clip s mean | RTF |
|---|---|---|---|---|---|---|---|---|---|---|---|
| asr-tiny | onnx-community/whisper-base | en | 100 | 0.104 [0.083, 0.127] | 0.046 [0.035, 0.058] | 0 | 0 | 0 | 1.181 | 10.25 | 0.115 |
| asr-tiny | onnx-community/whisper-base | hi | 100 | 1.675 [1.364, 2.035] | 1.513 [1.228, 1.853] | 0 | 0 | 14 | 3.542 | 11.71 | 0.302 |
| asr-tiny | onnx-community/whisper-base | mr | 100 | 1.580 [1.243, 2.020] | 1.211 [1.027, 1.473] | 0 | 0 | 6 | 2.562 | 13.71 | 0.187 |
| asr-standard | onnx-community/whisper-small | en | 100 | 0.065 [0.050, 0.081] | 0.027 [0.019, 0.035] | 0 | 0 | 0 | 2.162 | 10.25 | 0.211 |
| asr-standard | onnx-community/whisper-small | hi | 100 | 0.834 [0.664, 1.039] | 0.494 [0.365, 0.641] | 0 | 0 | 8 | 6.418 | 11.71 | 0.548 |
| asr-standard | onnx-community/whisper-small | mr | 100 | 1.343 [1.160, 1.581] | 0.557 [0.451, 0.687] | 0 | 0 | 6 | 7.012 | 13.71 | 0.512 |

MT (higher is better)
| system | direction | n | chrF++ [95% CI] | BLEU [95% CI] | fail | empty | loops | s/sent mean |
|---|---|---|---|---|---|---|---|---|
| opus | en-hi | 100 | 27.927 [25.373, 30.480] | 10.188 [8.102, 12.354] | 0 | 0 | 0 | 0.687 |
| opus | hi-en | 100 | 40.832 [38.355, 43.293] | 16.804 [13.836, 19.916] | 0 | 0 | 0 | 0.747 |
| nllb | en-hi | 100 | 50.111 [47.069, 52.990] | 26.245 [22.135, 29.435] | 0 | 0 | 2 | 5.570 |
| nllb | en-mr | 100 | 41.660 [39.018, 44.193] | 11.073 [8.892, 13.219] | 0 | 0 | 0 | 4.971 |
| nllb | hi-en | 100 | 60.589 [58.080, 63.184] | 35.646 [32.232, 39.159] | 0 | 0 | 0 | 4.056 |
| nllb | mr-en | 100 | 57.060 [54.319, 59.634] | 32.254 [28.887, 35.531] | 0 | 0 | 0 | 3.980 |

Cascade vs text input (chrF++ vs English ref)
| pair | cascade whisper-small -> NLLB | text-input NLLB | delta (cascade - text) [95% CI] |
|---|---|---|---|
| hi-en | 23.951 [19.740, 28.770] | 60.589 [58.080, 63.184] | -36.638 [-41.571, -31.284] |
| mr-en | 19.342 [16.844, 21.931] | 57.060 [54.319, 59.634] | -37.718 [-41.002, -34.210] |

Unsupported in the app (not run): `opus en-mr` and `opus mr-en`. `routeTranslation` returns null: Opus-MT has no `mr` pair and the app has no pivot for Marathi. NLLB covers all four directions.

## Five worst outputs per system

ASR: worst by per-clip WER. MT: lowest per-sentence chrF++. Full text in `summary.json` (`error_analysis`).

| system | FLEURS id | score (WER / sentence chrF++) | reference | hypothesis |
|---|---|---|---|---|
| ASR asr-tiny|en | 1779 | 0.6875 | The announcement was made after Trump had a phone conversation with Turkish President Rec… | The announcement was made after Trump had a phone conversation with President Turgus, Pre… |
| ASR asr-tiny|en | 1736 | 0.5556 | Rolando Mendoza fired his M16 rifle at the tourists. | Rolando meant those of fire his M16 rifle at the tourist. |
| ASR asr-tiny|en | 1669 | 0.4286 | Police superintendent Chandra Shekhar Solanki said the accused appeared in court with cov… | Police superintendent Shana Shankhar Solansky said he accused the peer in court with cove… |
| ASR asr-tiny|en | 1724 | 0.4091 | Its renown for being an epicenter of luxury began in about 400 A.D. and lasted up until a… | This re now for being an epicenter of luxury, we gained in about 400 AD and lasted up unt… |
| ASR asr-tiny|en | 1758 | 0.4091 | The archipelago lies 120 km north of the Peninsula. The largest is King George Island wit… | There are keep palicles ice 120 kilometers north of peninsula. The largest is King George… |
| ASR asr-tiny|hi | 1736 | 12.25 | रोलैंडो मेंडोज़ा ने अपनी M16 राइफल से पर्यटकों के ऊपर फायर किया। | अप्रो लो लो लो लो लो लो लो लो लो लो लो लो लो लो लो लो लो लो लो लो लो लो लो लो लो लो लो लो… |
| ASR asr-tiny|hi | 1755 | 11.3 | एक बम गवर्नर जनरल के कार्यालय के बाहर फटा था. | 1 bomb gvrn gvrn gvrn gvrn gvrn gvrn gvrn gvrn gvrn gvrn gvrn gvrn gvrn gvrn gvrn gvrn gv… |
| ASR asr-tiny|hi | 1721 | 7.7895 | 1963 में बाँध बनने के बाद, मौसमी बाढ़ जो पूरे नदी में तलछट फैला देगी वह रुक गई थी. | 1937-1937-1937-1937-1937-1937-1937-1937-1937-1937-1937-1937-1937-1937-1937-1937-1937-1937… |
| ASR asr-tiny|hi | 1723 | 7.4138 | 1889 में यह बंदरगाह कुख्यात नौसैनिक गतिरोध का ठिकाना था उस समय जर्मनी, अमेरिका और ब्रिटेन… | 1819-1919-1919-1919-1919-1919-1919-1919-1919-1919-1919-1919-1919-1919-19-19-19-19-19-19-1… |
| ASR asr-tiny|hi | 1773 | 7.0385 | नींद की रुकावट आपके सामान्य नींद की अवधि के दौरान आपको जगाने की प्रक्रिया है और थोड़े समय… | Neendaki Rukawad, apke samanne neendaki abdhi ke dhoran, apke jagane ki prakliya hai, apk… |
| ASR asr-tiny|mr | 1692 | 18.5 | जपानच्या अणू एजन्सी नुसार, प्रकल्पामध्ये किरणोत्सारी सिजीयम आणि आयोडीन आढळून आलेले आहे. | Japan, Japan, Japan, Japan, Japan, Japan, Japan, Japan, Japan, Japan, Japan, Japan, Japan… |
| ASR asr-tiny|mr | 1765 | 13.875 | 1537 मध्ये असुनसिऑनची स्थापना झाल्यापासून, पराग्वेने आपले स्वदेशी लोकं आणि ओळख टिकवून ठेव… | 15.7.19.19.19.19.19.19.19.19.19.19.19.19.19.19.19.19.19.19.19.19.19.19.19.19.19.19.19.19.… |
| ASR asr-tiny|mr | 1712 | 8.88 | 1966 पासून सुंदरबन वन्यजीव अभयारण्य आहे आणि असा कयास आहे की इथे या भागात आत्ता 400 बंगाली… | 1.6.8.8.10.10.10.10.10.10.10.10.10.10.10.10.10.10.10.10.10.10.10.10.10.10.10.10.10.10.10.… |
| ASR asr-tiny|mr | 1670 | 5.6154 | "त्यांचे औष्णिक वर्तन, नेहमी तापमान स्थिर ठेवणाऱ्या पृथ्वीवरील मोठ्या गुहांसारखे नाही, पण… | 10. Aosunik vartan nehmi tapman sthir.S. U.S. U.S. U.S. U.S. U.S. U.S. U.S. U.S. U.S. U.S… |
| ASR asr-tiny|mr | 1769 | 3.913 | तिसऱ्या शतकात इ.स.पू. इजिप्शियन लोकांनी निर्माण केलेले, ग्रेट पिरॅमिड हे मृत फराओहच्या सन… | 30 ndagat, ndagat, ndagat, ndagat, ndagat, ndagat, ndagat, ndagat, ndagat, ndagat, ndagat… |
| ASR asr-standard|en | 1737 | 0.4167 | Lions are the most social cats, living in large groups called prides. | I enter the most social cat's living in large groups called Pride. |
| ASR asr-standard|en | 1724 | 0.3636 | Its renown for being an epicenter of luxury began in about 400 A.D. and lasted up until a… | It's renowned for being an epicenter of luxury. It began in about 400 AD and lasted up un… |
| ASR asr-standard|en | 1750 | 0.3333 | The find also grants insight into the evolution of feathers in birds. | The find also grabs the inside into the evolution of feathers and birds. |
| ASR asr-standard|en | 1776 | 0.3333 | Through the night between 150 and 200 copies were made, now known as "Dunlap broadsides". | For the night between 150 and 200 copies were made now known as the Inlap Broad Sides. |
| ASR asr-standard|en | 1753 | 0.2439 | While this is often only an inaccurate stereotype, the best way to get along in Paris sti… | While it is often an inaccurate stereotype, the best way to get along in Paris is to stil… |
| ASR asr-standard|hi | 1721 | 7.7895 | 1963 में बाँध बनने के बाद, मौसमी बाढ़ जो पूरे नदी में तलछट फैला देगी वह रुक गई थी. | अगर तो तो तो तो तो तो तो तो तो तो तो तो तो तो तो तो तो तो तो तो तो तो तो तो तो तो तो तो त… |
| ASR asr-standard|hi | 1718 | 4.7241 | ऐसी कोई वैश्विक परिभाषा नहीं है जिसके लिए निर्मित सामान एंटीक होते हैं. कुछ कर एजेंसियाँ … | आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप… |
| ASR asr-standard|hi | 1681 | 3.4615 | हालाँकि यह अकेला नहीं है, प्रयोग करना, और प्रयोग एक ऐसा परीक्षण होता है जिसका इस्तेमाल कर… | आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप… |
| ASR asr-standard|hi | 1722 | 3.2963 | इस साल की शुरुआत में 53 साल के कुओमो ने अपना शासनकाल शुरू किया और पिछले महीने समलैंगिक वि… | अद्री बाद बाद बाद बाद बाद बाद बाद बाद बाद बाद बाद बाद बाद बाद बाद बाद बाद बाद बाद बाद बाद… |
| ASR asr-standard|hi | 1730 | 2.8718 | इंटर-डिस्ट्रिक्ट बस स्टेशन (जो नदी के उस पार है) से दिन भर बसें चलती हैं, हालांकि ज़्यादा… | अदी अदी अदी अदी अदी अदी अदी अदी अदी अदी अदी अदी अदी अदी अदी अदी अदी अदी अदी अदी अदी अदी अ… |
| ASR asr-standard|mr | 1770 | 11.4167 | हे बुद्धिसंगत वाटते, कारण पृथ्वीला ती फिरत असल्यासारखे वाटत नाही, वाटते का? | आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप आप… |
| ASR asr-standard|mr | 1723 | 5.88 | हे बंदर 1889 मध्ये घडलेल्या कुख्यात नाविक घटना घडली हे स्थान आहे जेव्हा जर्मनीच्या, अमेरि… | आप दर अपना दर दर दर पर पर पर पर पर पर पर पर पर पर पर पर पर पर पर पर पर पर पर पर पर पर पर … |
| ASR asr-standard|mr | 1709 | 5.0 | या अहवालात इराकच्या बाबतीत एक्झिक्युटीवच्या वर्तमान धोरणाच्या जवळपास प्रत्येक पैलूवर प्रख… | या अवालात अद अद अद अद अद अद अद अद अद अद अद अद अद अद अद अद अद अद अद अद अद अद अद अद अद अद अ… |
| ASR asr-standard|mr | 1684 | 4.6842 | अपिया ही सामोआ ची राजधानी आहे. हे शहर उपोलू बेटावर आहे आणि याची लोकसंख्या फक्त 40000 च्या… | अप्या प्या प्या प्या प्या प्या प्या प्या प्या प्या प्या प्या प्या प्या प्या प्या प्या प्य… |
| ASR asr-standard|mr | 1753 | 2.5294 | "सहसा हे केवळ चुकीचे स्टिरिओटाइप असते, तरीही पॅरिसमध्ये राहण्याचा उत्तम मार्ग म्हणजे तुम्… | तर रहाने चा उत्तम नाद, मनजे तुनी सर्वोट्क्रष्त वर्दनू करने आई ने बेन एल्हेव चांगले संगो प… |
| MT opus|en-hi | 1778 | 0.79 | टेलीविजन रिपोर्टों में प्लांट से निकलने वाला सफेद धुआँ दिखाया गया है। | टी. वी. |
| MT opus|en-hi | 1687 | 3.3 | अलगाव और पुनर्संयोजन भिन्नता प्रत्येक पीढ़ी के साथ दो पूलों के बीच आगे-पीछे होती रहती है। | Smggation और रिग अन्तित |
| MT opus|en-hi | 1780 | 5.46 | कुंडलिनी योग के द्वारा कुंडलिनी ऊर्जा (ज्ञान ऊर्जा) को योग मुद्राओं, श्वास अभ्यास, मंत्रो… | इस पूरे देश में, कुल मिलाकर हर साल करीब 1,00,000 लोग रहते हैं । |
| MT opus|en-hi | 1742 | 5.83 | हांगकांग द्वीप हांगकांग के क्षेत्र को उसका नाम देता है और यह वह स्थान है जिसे कई पर्यटक म… | हवाई - अड्डे पर, हवाई - अड्डे पर एक छोटा - सा छोटा - सा इलाका है । |
| MT opus|en-hi | 1698 | 6.59 | ब्रह्मांड की सभी वस्तुएँ पदार्थ से बनी हैं. सारे पदार्थ सूक्ष्तम कणों से बनें हैं, जिन्हे… | विश्‍वमंडल में हर चीज़ एक चीज़ से होती है । |
| MT opus|hi-en | 1678 | 1.85 | Oliver Sacks, in his paper The President's Speech, indicated how people who are unable to… | Olier S. S. S. S. |
| MT opus|hi-en | 1708 | 13.73 | Huhne has resigned and he will be replaced in the Cabinet by Ed Davey MP. Norman Lamb MP … | Hunan has quit. In the conference they will replace roud Adrienne. |
| MT opus|hi-en | 1684 | 18.01 | Apia is the capital of Samoa. The town is on the island of Upolu and has a population of … | The capital of the Republic of California. |
| MT opus|hi-en | 1748 | 19.02 | Fire rescue crews eventually doused the fire by 11:35 pm. | The fireball team finally burned fire at 9:35. |
| MT opus|hi-en | 1728 | 19.47 | The cabbage juice changes color depending on how acidic or basic (alkaline) the chemical … | The biscules of the same esinth is changed by chemicals. |
| MT nllb|en-hi | 1763 | 8.59 | जैसे चाँद पृथ्वी पर एक खिंचाव पैदा कर, ज्वार-भाटे का कारण बनता है, वैसे ही मिल्की वे भी ध… | जैसे चन्द्रमा पृथ्वी पर ताज़ा ताज़ा ताज़ा ताज़ा ताज़ा ताज़ा ताज़ा ताज़ा ताज़ा ताज़ा ताज़ा… |
| MT nllb|en-hi | 1748 | 11.11 | 11:35 बजे अग्नि बचाव दल ने अंततः आग बुझा दी थी. | अग्निशमन बचाव दल ने आखिरकार रात 11:30 बजे तक आग को बुझाते हुए आग को बुझाते हुए आग को बुझा… |
| MT nllb|en-hi | 1754 | 14.67 | पपड़ी पतली होने के कारण आस-पास पर कई मारिया होंगी. लावा के लिए सतह पर बढ़ना आसान था. | निकटवर्ती पक्ष पर अधिक मारिया हो सकती है क्योंकि क्रस्ट पतला होता है। |
| MT nllb|en-hi | 1766 | 20.15 | कुछ अणुओं में अस्थिर केंद्रक होता है, जिसका मतलब यह है कि उनमें थोड़े या बिना किसी झटके स… | कुछ परमाणुओं के नाभिक अस्थिर होते हैं जिसका अर्थ है कि वे बहुत कम या कोई धक्का के साथ टूट… |
| MT nllb|en-hi | 1708 | 21.48 | हुन ने इस्तीफा दे दिया है. मंत्रिमंडल में उनकी जगह सांसद एड डेवी लेंगे. सांसद नॉर्मन लैंब… | हून ने इस्तीफा दे दिया है और उन्हें कैबिनेट में एड डेवी सांसद द्वारा बदल दिया जाएगा। |
| MT nllb|en-mr | 1695 | 8.36 | विशेषतः उन्हाळ्यामध्ये साधे प्रसिद्ध रात्रीचे जेवण करण्याचे ठिकाण म्हणजे पा अंब ऑली: ऑलिव… | खास करून उन्हाळ्यात पांब ओली हा एक साधा लोकप्रिय डिनर आहे. |
| MT nllb|en-mr | 1771 | 9.85 | लक्षात असू द्या की, जरी मुख्य मंचावरील संगीत संपलेले असले तरी उत्सवातील काही भागांमध्ये र… | या दिवशी संगीत वाजवण्यात येईल. |
| MT nllb|en-mr | 1734 | 10.33 | शास्त्रज्ञ हे प्रतिपादन करण्यात यशस्वी ठरले की गडद पदार्थ इतर गडद पदार्थांना तसेच परिणाम … | अंधारातल्या वस्तूचा प्रभाव सामान्य वस्तूवर होतो. |
| MT nllb|en-mr | 1763 | 12.86 | ज्याप्रमाणे चंद्र आणि पृथ्वीमधील गुरुत्वाकर्षणामुळे समुद्राला भरती येते त्याचप्रमाणे आकाश… | पृथ्वीवर चंद्राचा प्रभाव पडतो आणि ती जलप्रलय निर्माण करते. |
| MT nllb|en-mr | 1732 | 17.15 | घटना घडल्याच्या काळाचा उल्लेख सामान्यत: युरोपीय इतिहासाचा ११, १२ आणि १३ व्या शतकातील (AD … | जेथे घटना घडल्या त्या वयाला सामान्यतः उच्च मध्ययुगीन असे संबोधले जाते. |
| MT nllb|hi-en | 1757 | 30.83 | Only mutations in germ-line cells can be passed on to children, while mutations elsewhere… | Only germline cell growth can reach children whereas other growths can kill cells or lead… |
| MT nllb|hi-en | 1760 | 31.95 | Mosasaurus was the apex predator of its time, so it feared nothing, except other mosasaur… | Mosesorus was the greatest hunter of his time, so he was afraid of none other than Moseso… |
| MT nllb|hi-en | 1724 | 35.58 | Its renown for being an epicenter of luxury began in about 400 A.D. and lasted up until a… | It was known from about 400 A.D. to 1100 A.D. as a hub of luxury. |
| MT nllb|hi-en | 1748 | 36.2 | Fire rescue crews eventually doused the fire by 11:35 pm. | At 11:35 a.m., the fire rescue team finally extinguished the fire. |
| MT nllb|hi-en | 1761 | 36.67 | The photographers later took the place of an aged lady as she needed the lavatory. Mendoz… | Photographers later replaced an elderly woman who had to go to the bathroom. Mendoza was … |
| MT nllb|mr-en | 1672 | 25.25 | Be careful not to allow fabric to become too hot (which can cause shrinkage, or in extrem… | Make sure that the fabric does not get too hot (or else it will catch on, or worse, burn). |
| MT nllb|mr-en | 1753 | 27.48 | While this is often only an inaccurate stereotype, the best way to get along in Paris sti… | "It's usually just the wrong stereotype, but the best way to live in Paris is to behave y… |
| MT nllb|mr-en | 1761 | 28.22 | The photographers later took the place of an aged lady as she needed the lavatory. Mendoz… | The photographer took her place because the elderly woman wanted to go to the bathroom. |
| MT nllb|mr-en | 1700 | 28.47 | It is thinner under the maria and thicker under the highlands. | It is thick in the slender and steep areas near Maria. |
| MT nllb|mr-en | 1763 | 29.24 | Just like the moon exerts a pull on the earth, causing tides, so does the Milky Way exert… | Just as the gravity between the moon and the earth fills the ocean, so gravity between th… |

## Limits

- Node CPU, not the browser. Timings are not app timings. Shared machine (see above).
- Device: app code passes device `wasm` (its dtype key). Node transformers has no `wasm` device, so `hf-cpu-shim.mjs` maps it to `cpu` and caps ORT threads. The dtype is the app's `q8`. The shim is node-only and not used by the app.
- Model revisions are not pinned. Files came from the local transformers cache (populated before this run) plus `hf download` for the missing q8 files. No revision hash was recorded.
- 100 sentences per language, one recording per id, FLEURS read speech only. CIs are wide; differences inside a CI are not established.
- Whisper was given the language explicitly. The app's language detection path (`detectLanguage`) was not exercised.
- `src/engine/speech/asr.ts` has uncommitted edits by another worker (language detection, silence and loop handling). Its mtime is after the ASR phase finished (ASR records last written 20:04, file mtime 20:15). The ASR numbers come from the version loaded at process start, which matched the tracked version (HEAD `b131ef4` at session start; the file was clean then). Re-run ASR if the app's `asr.ts` changes.
- Opus-MT warns that MarianTokenizer is not the fast tokenizer. Output is as the app gets it.
- Loop and failure heuristics are simple counts, not a manual annotation.
- Cascade uses `asr-standard` only, and only hi and mr audio.
- Git: study built on HEAD `b131ef4` at session start (branch `final`; HEAD is `1965d87` at report time). Other workers' uncommitted changes exist in the tree.
- Not committed or pushed.
