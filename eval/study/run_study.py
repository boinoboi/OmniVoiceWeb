"""Resumable OmniVoice quantization study. One CSV row per generation. See README.md.

    tools/.venv/bin/python eval/study/run_study.py
"""

from __future__ import annotations

import contextlib
import csv
import io
import json
import math
import os
import random
import re
import subprocess
import sys
import tarfile
import time
import unicodedata
from pathlib import Path

os.environ.setdefault("CUDA_DEVICE_ORDER", "PCI_BUS_ID")
os.environ.setdefault("CUDA_VISIBLE_DEVICES", "1")

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent
MODELS = REPO / "tools" / "models"
WAV = HERE / "wav"
CSV = HERE / "results.csv"
SENTENCES = HERE / "sentences.json"
CU12 = REPO / "tools" / ".venv" / "cu12" / "nvidia"
SAMPLE_SEED = 1234
FIELDS = [
    "condition", "steps", "seed", "sid", "group", "lang", "frames", "audio_s", "gen_s", "rtf",
    "status", "wer", "cer", "wer_tl", "cer_tl", "ref", "hyp", "wav", "error",
]
BACKBONES = {
    "fp32": "bidir/llm_decoder.onnx",
    "fp16": "bidir/llm_decoder_fp16.onnx",
    "int8": "bidir/llm_decoder_int8.onnx",
    "int4": "bidir/llm_decoder_int4.onnx",
    "causal_int4": "int4/llm_decoder.onnx",
}
FLEURS = {"en": "en_us", "hi": "hi_in", "mr": "mr_in"}
FOX = "The quick brown fox jumps over the lazy dog."

# Authored for this study; needs native-speaker review.
MIXED = {
    "hi": [
        "कल मेरी office में एक important meeting है।",
        "मुझे अपना phone charge करना है।",
        "क्या तुमने आज का homework complete किया?",
        "इस weekend हम movie देखने चलेंगे।",
        "मेरा laptop बहुत slow चल रहा है।",
        "Please मुझे वह file email कर दो।",
        "आज traffic की वजह से मैं late हो गया।",
        "हमारे college की exam अगले month से start होगी।",
        "यह new app download करना बहुत easy है।",
        "Doctor ने मुझे daily exercise करने को कहा है।",
    ],
    "mr": [
        "उद्या माझी office मध्ये important meeting आहे.",
        "मला माझा phone charge करायचा आहे.",
        "तू आजचा homework complete केलास का?",
        "या weekend ला आपण movie बघायला जाऊ.",
        "माझा laptop खूप slow चालतोय.",
        "Please मला ती file email कर.",
        "आज traffic मुळे मला late झाला.",
        "आमच्या college ची exam पुढच्या month पासून start होणार आहे.",
        "हे new app download करणं खूप easy आहे.",
        "Doctor ने मला daily exercise करायला सांगितलं आहे.",
    ],
}


# ---------- text: ports of src/engine/sanitize.ts and duration.ts ----------
def sanitize(text: str) -> str:
    o = unicodedata.normalize("NFKC", text)
    o = re.sub(r"<[^>]*>", " ", o)
    o = re.sub(r"\b(?:https?://|www\.)\S+", " ", o, flags=re.I)
    o = re.sub(r"\b[\w.+-]+@[\w-]+\.[\w.-]+\b", " ", o, flags=re.I)
    o = o.translate(str.maketrans({"\u2018": "'", "\u2019": "'", "\u201b": "'", "\u201c": '"', "\u201d": '"',
                                   "\u201f": '"', "\u2013": "-", "\u2014": "-", "\u2212": "-", "\u2026": "."}))
    o = re.sub(r"[\u00a0\u2007\u202f\t]+", " ", o)
    o = re.sub(r"[\r\n]+", ". ", o)
    # keep letters, marks, numbers, whitespace and the app's punctuation set (also drops emoji)
    o = "".join(c if unicodedata.category(c)[0] in "LMN" or c.isspace() or c in ".,!?;:'\"%&()-।" else " " for c in o)
    o = re.sub(r"([.,!?;:])\1+", r"\1", o)
    o = re.sub(r"\s+([.,!?;:।])", r"\1", o)
    o = re.sub(r"([.,!?;:।])(?=[^\s.,!?;:।])", r"\1 ", o)
    o = re.sub(r"\.\s*\.", ".", o)
    o = re.sub(r"\s{2,}", " ", o).strip()
    if o and not re.search(r"[.!?;:।]$", o):
        o += "."
    return o


def char_weight(text: str) -> float:
    w = 0.0
    for ch in text:
        c = ord(ch)
        cjk = 0x4E00 <= c <= 0x9FFF or 0x3040 <= c <= 0x30FF or 0xAC00 <= c <= 0xD7AF
        w += 0.3 if c == 32 else 1.6 if cjk else 1.0 if c < 128 else 1.3
    return w


def estimate_target_tokens(text: str) -> int:
    tokens = char_weight(text) * (25 / char_weight("Nice to meet you."))
    if tokens < 50:
        tokens = 50 * (tokens / 50) ** (1 / 3)
    return max(8, min(1200, math.floor(tokens + 0.5)))


# ---------- scoring ----------
def normalise(text: str) -> str:
    t = unicodedata.normalize("NFC", text).lower().replace("\u200c", "").replace("\u200d", "")
    t = "".join(" " if unicodedata.category(c)[0] in "PS" else c for c in t)
    return " ".join(t.split())


def romanise(text: str) -> str:
    from indic_transliteration import sanscript

    out = []
    for word in normalise(text).split():
        if re.search(r"[\u0900-\u097f]", word):
            w = unicodedata.normalize("NFD", word).replace("\u093c", "")
            w = w.translate(str.maketrans({"ऑ": "ओ", "ॉ": "ो", "ऍ": "ए", "ॅ": "े"}))
            w = sanscript.transliterate(w, sanscript.DEVANAGARI, sanscript.IAST)
            w = "".join(c for c in unicodedata.normalize("NFD", w) if not unicodedata.combining(c)).lower()
            if len(w) > 2 and w.endswith("a") and not word.endswith("ा"):
                w = w[:-1]  # final schwa
            word = w
        out.append(word)
    return " ".join(out)


def edit_rate(ref, hyp) -> float:
    prev = list(range(len(hyp) + 1))
    for i, r in enumerate(ref, 1):
        cur = [i]
        for j, h in enumerate(hyp, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (r != h)))
        prev = cur
    return prev[-1] / max(1, len(ref))


def scores(ref: str, hyp: str, mixed: bool) -> dict:
    r, h = normalise(ref), normalise(hyp)
    out = {"wer": edit_rate(r.split(), h.split()), "cer": edit_rate(r, h), "wer_tl": "", "cer_tl": ""}
    if mixed:
        rr, rh = romanise(ref), romanise(hyp)
        out["wer_tl"], out["cer_tl"] = edit_rate(rr.split(), rh.split()), edit_rate(rr, rh)
    return out


def self_check() -> None:
    assert normalise("Hello, World!  ठीक है।") == "hello world ठीक है"
    assert edit_rate("a b c".split(), "a x c".split()) == 1 / 3
    assert sanitize("hi  there") == "hi there."
    assert estimate_target_tokens(FOX) in (64, 65), estimate_target_tokens(FOX)


# ---------- ASR worker (separate process: CTranslate2 needs CUDA 12 libs, ORT needs CUDA 13) ----------
def asr_worker() -> None:
    from faster_whisper import WhisperModel

    model = WhisperModel("large-v3", device="cuda", compute_type="float16", local_files_only=True)
    print("@ready", flush=True)
    for line in sys.stdin:
        q = json.loads(line)
        try:
            segs, _ = model.transcribe(q["wav"], language=q["lang"], beam_size=5, temperature=0.0,
                                       condition_on_previous_text=False)
            a = {"hyp": " ".join(s.text.strip() for s in segs)}
        except Exception as e:  # noqa: BLE001
            a = {"error": repr(e)}
        print("@" + json.dumps(a), flush=True)


class ASR:
    def __init__(self):
        env = dict(os.environ)
        env["LD_LIBRARY_PATH"] = ":".join(str(CU12 / p / "lib") for p in ("cublas", "cudnn", "cuda_nvrtc"))
        self.p = subprocess.Popen([sys.executable, __file__, "--asr-worker"], env=env, text=True,
                                  stdin=subprocess.PIPE, stdout=subprocess.PIPE)
        self._read()

    def _read(self) -> str:
        while line := self.p.stdout.readline():
            if line.startswith("@"):
                return line[1:].strip()
        raise RuntimeError("ASR worker died")

    def __call__(self, wav: Path, lang: str) -> str:
        self.p.stdin.write(json.dumps({"wav": str(wav), "lang": lang}) + "\n")
        self.p.stdin.flush()
        a = json.loads(self._read())
        if "error" in a:
            raise RuntimeError(a["error"])
        return a["hyp"]


# ---------- test set ----------
def build_sentences() -> None:
    items = []
    for lang, code in FLEURS.items():
        d = MODELS / "fleurs" / "data" / code
        rows = {}
        for line in (d / "test.tsv").read_text(encoding="utf-8").splitlines():
            f = line.split("\t")
            sid, fname, raw = int(f[0]), f[1], f[2].strip()
            if 6 <= len(raw.split()) <= 20 and not any(c.isdigit() for c in raw):
                rows.setdefault(sid, (fname, raw))  # first recording of each sentence
        picked = random.Random(SAMPLE_SEED).sample(sorted(rows), 10)
        out = d / "wav"
        out.mkdir(exist_ok=True)
        want = {rows[s][0] for s in picked}
        with tarfile.open(d / "audio" / "test.tar.gz") as tar:
            for m in tar:
                name = Path(m.name).name
                if m.isfile() and name in want:
                    (out / name).write_bytes(tar.extractfile(m).read())
        for sid in picked:
            fname, raw = rows[sid]
            items.append({"sid": f"{lang}-{sid}", "group": lang, "lang": lang, "text": raw,
                          "source": "google/fleurs " + code + " test", "fleurs_id": sid, "recording": fname})
    for lang, texts in MIXED.items():
        for i, t in enumerate(texts, 1):
            items.append({"sid": f"{lang}-en-{i:02d}", "group": f"{lang}-en", "lang": lang, "text": t,
                          "source": "authored for this study; grammar checked, no formal native-speaker review"})
    SENTENCES.write_text(json.dumps(items, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


# ---------- synthesis ----------
class Synth:
    def __init__(self):
        import onnxruntime as ort

        ort.preload_dlls()
        sys.path.insert(0, str(REPO / "tools"))
        import generate_cfg as g
        from tokenizers import Tokenizer

        self.ort, self.g = ort, g
        t = Tokenizer.from_file(str(MODELS / "int4" / "tokenizer.json"))
        self.tok = type("T", (), {"encode": lambda _s, x, add_special_tokens=False: t.encode(x, add_special_tokens=False).ids})()
        self.emb = self.session("int4/audio_embeddings_encoder.onnx")
        self.heads = self.session("int4/audio_heads_decoder.onnx")
        self.dec = self.session("audio_tokenizer/higgs_decoder.onnx")
        self.llm, self.name = None, None

    def session(self, rel):
        o = self.ort.SessionOptions()
        o.log_severity_level = 3
        s = self.ort.InferenceSession(str(MODELS / rel), sess_options=o, providers=[
            ("CUDAExecutionProvider", {"arena_extend_strategy": "kSameAsRequested"}), "CPUExecutionProvider"])
        assert s.get_providers()[0] == "CUDAExecutionProvider", "CUDA EP not active for " + rel
        return s

    def load(self, name):
        if name != self.name:
            self.llm = None
            self.llm, self.name = self.session(BACKBONES[name]), name
            self("Warm up the model before timing.", 0, 4)

    def __call__(self, text, seed, steps):
        text = sanitize(text)
        assert len(text) <= 200  # longer input would be chunked by the app
        frames = estimate_target_tokens(text)
        cond, cm, uncond, um, start = self.g.build_prompt(self.tok, text, target=frames)
        cfg = {"scale": 2.0, "layer_penalty": 5.0, "position_temperature": 5.0, "num_step": steps,
               "t_shift": 0.1, "seed": seed}
        t0 = time.perf_counter()
        with contextlib.redirect_stdout(io.StringIO()):
            codes = self.g.generate(self.emb, self.llm, self.heads, cond, cm, uncond, um, start, frames, cfg)
        wav = self.dec.run(["waveform_24k"], {"codes": codes[:, None, :].astype("int64")})[0].squeeze()
        return wav, frames, time.perf_counter() - t0


def plan(items):
    """(condition, steps, seed, item). Seed 0 of everything first, so a partial run is still usable."""
    for it in items:
        if it["group"] in FLEURS:
            yield "human", "", "", it
    for seed in (0, 1, 2):
        for cond in ("int4", "fp32", "fp16", "int8"):
            for it in items:
                yield cond, 32, seed, it
        if seed == 0:
            for it in items:
                yield "causal_int4", 32, 0, it
            for steps in (8, 16, 24):
                for it in items:
                    yield "int4", steps, 0, it
    for seed in (1, 2):  # extra step-ablation seeds, paired with the 32-step seeds
        for steps in (16, 24):
            for it in items:
                yield "int4", steps, seed, it


def main() -> None:
    import soundfile as sf

    self_check()
    if not SENTENCES.exists():
        build_sentences()
    items = json.loads(SENTENCES.read_text(encoding="utf-8"))
    assert len(items) == 50
    WAV.mkdir(exist_ok=True)
    synth, asr = Synth(), ASR()

    gate = {}
    for name in ("int4", "causal_int4"):
        synth.load(name)
        wav, frames, _ = synth(FOX, 0, 32)
        p = WAV / f"gate_{name}.wav"
        sf.write(p, wav, 24000)
        hyp = asr(p, "en")
        gate[name] = {"hyp": hyp, "frames": frames, "exact": normalise(hyp) == normalise(FOX)}
    (HERE / "gate.json").write_text(json.dumps(gate, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print("gate", gate, flush=True)
    if not gate["int4"]["exact"] or gate["causal_int4"]["exact"]:
        sys.exit("SANITY GATE FAILED")

    done = set()
    if CSV.exists():
        with CSV.open(encoding="utf-8") as f:
            done = {(r["condition"], r["steps"], r["seed"], r["sid"]) for r in csv.DictReader(f)}
    todo = list(plan(items))
    print(f"planned {len(todo)} rows, done {len(done)}", flush=True)
    new = not CSV.exists()
    with CSV.open("a", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, FIELDS)
        if new:
            w.writeheader()
        for n, (cond, steps, seed, it) in enumerate(todo, 1):
            if (cond, str(steps), str(seed), it["sid"]) in done:
                continue
            row = dict.fromkeys(FIELDS, "")
            row.update(condition=cond, steps=steps, seed=seed, sid=it["sid"], group=it["group"],
                       lang=it["lang"], ref=it["text"], status="ok")
            try:
                if cond == "human":
                    p = MODELS / "fleurs" / "data" / FLEURS[it["group"]] / "wav" / it["recording"]
                    info = sf.info(p)
                    row["audio_s"] = round(info.frames / info.samplerate, 3)
                else:
                    synth.load(cond)
                    wav, frames, gen = synth(it["text"], seed, steps)
                    p = WAV / f"{cond}_s{steps}_r{seed}_{it['sid']}.wav"
                    sf.write(p, wav, 24000)
                    dur = len(wav) / 24000
                    row.update(frames=frames, audio_s=round(dur, 3), gen_s=round(gen, 3), rtf=round(gen / dur, 4))
                row["wav"] = str(p.relative_to(REPO))
                hyp = asr(p, it["lang"])
                row["hyp"] = hyp
                row.update(scores(it["text"], hyp, "-" in it["group"]))
            except Exception as e:  # noqa: BLE001 - failures are data
                row.update(status="fail", error=repr(e)[:500])
            w.writerow(row)
            f.flush()
            if n % 25 == 0:
                print(f"{n}/{len(todo)} {cond} s{steps} r{seed} {time.strftime('%T')}", flush=True)
    asr.p.stdin.close()
    print("DONE", flush=True)


if __name__ == "__main__":
    asr_worker() if "--asr-worker" in sys.argv else main()
