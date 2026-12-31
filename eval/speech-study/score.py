#!/usr/bin/env python3
"""Score the speech study CSVs (asr.csv, mt.csv, cascade.csv) -> summary.json + markdown tables.

Deterministic: same CSVs + run-meta.json -> same summary.json (fixed bootstrap seed).
Run: eval/speech-study/.venv/bin/python -I eval/speech-study/score.py
"""
import csv
import json
import re
import sys
import unicodedata
from pathlib import Path

import numpy as np
from sacrebleu.metrics import BLEU, CHRF

HERE = Path(__file__).resolve().parent
SEED = 20260101
B = 10000
ALPHA = 0.05
LOOP_NGRAM = 3      # word 3-gram
LOOP_REPEATS = 4    # same 3-gram this many times -> loop
LOOP_LEN_RATIO = 3  # output words > 3x reference words (+10) -> loop

_PUNCT = lambda ch: unicodedata.category(ch).startswith('P')  # includes danda U+0964/U+0965


def norm(s):
    s = unicodedata.normalize('NFC', s or '').lower()
    s = ''.join(' ' if _PUNCT(ch) else ch for ch in s)  # strip punctuation (incl. danda) to space
    return re.sub(r'\s+', ' ', s).strip()


def edit_distance(a, b):
    prev = list(range(len(b) + 1))
    for i, x in enumerate(a, 1):
        cur = [i] + [0] * len(b)
        for j, y in enumerate(b, 1):
            cur[j] = min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x != y))
        prev = cur
    return prev[-1]


def is_loop(hyp, ref):
    w = hyp.split()
    if len(w) > LOOP_LEN_RATIO * len(ref.split()) + 10:
        return True
    grams = {}
    for i in range(len(w) - LOOP_NGRAM + 1):
        g = tuple(w[i:i + LOOP_NGRAM])
        grams[g] = grams.get(g, 0) + 1
    return bool(grams) and max(grams.values()) >= LOOP_REPEATS


def read_csv(name):
    with open(HERE / name, encoding='utf-8', newline='') as f:
        return list(csv.DictReader(f))


def boot_idx(n):
    rng = np.random.default_rng(SEED)
    return rng.integers(0, n, size=(B, n))


def ci(samples):
    lo, hi = np.percentile(samples, [100 * ALPHA / 2, 100 * (1 - ALPHA / 2)])
    return float(lo), float(hi)


def flags(rows, refs, hyps):
    fail = sum(1 for r in rows if r['error'])
    empty = sum(1 for h in hyps if not h.strip())
    loops = sum(1 for h, r in zip(hyps, refs) if h.strip() and is_loop(h, r))
    return fail, empty, loops


# ---------------- ASR: WER / CER with corpus-level bootstrap ----------------
def asr_block():
    rows = read_csv('asr.csv')
    meta = json.loads((HERE / 'run-meta.json').read_text(encoding='utf-8'))
    out, worst = [], {}
    systems = []
    for r in rows:
        k = (r['system'], r['lang'])
        if k not in systems:
            systems.append(k)
    for sys_name, lang in systems:
        rs = [r for r in rows if r['system'] == sys_name and r['lang'] == lang]
        rs.sort(key=lambda r: int(r['id']))
        refs = [r['ref'] for r in rs]
        hyps = [r['hyp'] for r in rs]
        nref = [norm(x) for x in refs]
        nhyp = [norm(x) for x in hyps]
        wE = np.array([edit_distance(a.split(), b.split()) for a, b in zip(nhyp, nref)], float)
        wR = np.array([len(a.split()) for a in nref], float)
        cE = np.array([edit_distance(list(a), list(b)) for a, b in zip(nhyp, nref)], float)
        cR = np.array([len(a) for a in nref], float)
        idx = boot_idx(len(rs))
        res = {}
        for name, E, R in (('wer', wE, wR), ('cer', cE, cR)):
            point = E.sum() / R.sum()
            samp = E[idx].sum(1) / R[idx].sum(1)
            lo, hi = ci(samp)
            res[name] = {'point': float(point), 'ci95': [lo, hi]}
        fail, empty, loops = flags(rs, nref, nhyp)
        times = np.array([float(r['time_s']) for r in rs])
        durs = np.array([float(r['duration_s']) for r in rs])
        sysmeta = next(s for s in meta['asr_models'] if s['system'] == sys_name)
        out.append({
            'system': sys_name, 'model_id': sysmeta['model_id'], 'hf_id': sysmeta['hf_id'],
            'dtype': sysmeta['dtype'], 'lang': lang, 'n': len(rs),
            'wer': res['wer'], 'cer': res['cer'],
            'failures': fail, 'empty_outputs': empty, 'repetition_loops': loops,
            'time_per_clip_s_mean': float(times.mean()), 'time_per_clip_s_median': float(np.median(times)),
            'clip_duration_s_mean': float(durs.mean()), 'rtf_cpu': float(times.sum() / durs.sum()),
        })
        for i in sorted(range(len(rs)), key=lambda i: (-(wE[i] / wR[i]), int(rs[i]['id'])))[:5]:
            worst.setdefault(f'{sys_name}|{lang}', []).append({
                'id': rs[i]['id'], 'wer': round(float(wE[i] / wR[i]), 4), 'ref': refs[i], 'hyp': hyps[i],
                'error': rs[i]['error'],
            })
    return out, worst


# ---------------- MT: chrF++ and BLEU with sentence-level bootstrap ----------------
CHRF_M = CHRF(word_order=2)
BLEU_M = BLEU()


def stats_for(metric, hyps, refs):
    return metric._extract_corpus_statistics(hyps, [refs])


def agg(metric, S, sel):
    return metric._aggregate_and_compute([S[i] for i in sel]).score


def mt_block(rows, group_key, label_of):
    out = []
    worst = {}
    groups = []
    for r in rows:
        k = group_key(r)
        if k not in groups:
            groups.append(k)
    for g in groups:
        rs = [r for r in rows if group_key(r) == g]
        rs.sort(key=lambda r: int(r['id']))
        refs = [r['ref'] for r in rs]
        hyps = [r['hyp'] for r in rs]
        nrefs = [norm_mt(x) for x in refs]
        nhyps = [norm_mt(x) for x in hyps]
        res = {}
        Sc = stats_for(CHRF_M, nhyps, nrefs)
        Sb = stats_for(BLEU_M, nhyps, nrefs)
        idx = boot_idx(len(rs))
        for name, metric, S in (('chrf_pp', CHRF_M, Sc), ('bleu', BLEU_M, Sb)):
            point = metric._aggregate_and_compute(S).score
            samp = np.array([agg(metric, S, row) for row in idx])
            lo, hi = ci(samp)
            res[name] = {'point': float(point), 'ci95': [lo, hi]}
        fail, empty, loops = flags(rs, nrefs, nhyps)
        times = np.array([float(r['time_s']) for r in rs])
        out.append(dict(label_of(rs[0]), n=len(rs), **res, failures=fail, empty_outputs=empty,
                        repetition_loops=loops, time_per_sentence_s_mean=float(times.mean()),
                        time_per_sentence_s_median=float(np.median(times))))
        sent = [CHRF_M.sentence_score(h, [r]).score for h, r in zip(nhyps, nrefs)]
        order = sorted(range(len(rs)), key=lambda i: (sent[i], int(rs[i]['id'])))[:5]
        worst[label_of(rs[0])['key']] = [{
            'id': rs[i]['id'], 'chrf_pp': round(sent[i], 2), 'src_text': rs[i].get('src_text', ''),
            'ref': refs[i], 'hyp': hyps[i], 'error': rs[i]['error'],
        } for i in order]
    return out, worst


def norm_mt(s):
    # MT is scored on NFC text, case and punctuation kept (sacreBLEU default tokenisation)
    return unicodedata.normalize('NFC', s or '').strip()


def cascade_block(mt_rows, cas_rows):
    out = []
    for cas, src in [(c, l) for c in ('cascade', 'cascade-best') for l in ('hi', 'mr')]:
        cs = sorted([r for r in cas_rows if r['system'] == cas and r['src'] == src], key=lambda r: int(r['id']))
        ts = sorted([r for r in mt_rows if r['engine'] == 'nllb' and r['direction'] == f'{src}-en'], key=lambda r: int(r['id']))
        assert [r['id'] for r in cs] == [r['id'] for r in ts], 'cascade/text ids differ'
        refs = [norm_mt(r['ref_en']) for r in cs]
        casH = [norm_mt(r['nllb_out']) for r in cs]
        txtH = [norm_mt(r['hyp']) for r in ts]
        Sc = stats_for(CHRF_M, casH, refs)
        St = stats_for(CHRF_M, txtH, refs)
        idx = boot_idx(len(cs))
        pc = CHRF_M._aggregate_and_compute(Sc).score
        pt = CHRF_M._aggregate_and_compute(St).score
        sc = np.array([agg(CHRF_M, Sc, row) for row in idx])
        st = np.array([agg(CHRF_M, St, row) for row in idx])
        d = sc - st
        fc = flags(cs, refs, casH)
        ft = flags(ts, refs, txtH)
        asr_err = sum(1 for r in cs if r['error'].startswith('asr:'))
        out.append({
            'pair': f'{src}-en', 'asr': {'cascade': 'whisper-small', 'cascade-best': 'whisper-large-v3-turbo'}[cas], 'n': len(cs),
            'cascade_to_nllb': {'chrf_pp': {'point': float(pc), 'ci95': list(ci(sc))}, 'failures': fc[0], 'empty_outputs': fc[1], 'repetition_loops': fc[2], 'asr_failures': asr_err},
            'text_input_nllb': {'chrf_pp': {'point': float(pt), 'ci95': list(ci(st))}, 'failures': ft[0], 'empty_outputs': ft[1], 'repetition_loops': ft[2]},
            'delta_cascade_minus_text_chrf_pp': {'point': float(pc - pt), 'ci95': list(ci(d))},
        })
    return out


def main():
    meta = json.loads((HERE / 'run-meta.json').read_text(encoding='utf-8'))
    asr, asr_worst = asr_block()

    mt_rows = read_csv('mt.csv')
    cas_rows = read_csv('cascade.csv')

    def mt_label(r):
        return {'key': f"{r['engine']}|{r['direction']}", 'engine': r['engine'], 'direction': r['direction']}

    mt, mt_worst = mt_block(mt_rows, lambda r: (r['engine'], r['direction']), mt_label)
    cascade = cascade_block(mt_rows, cas_rows)
    summary = {
        'seed': SEED, 'bootstrap_resamples': B, 'ci': '95% percentile bootstrap over sentences',
        'normalisation': {
            'asr': 'NFC, lowercase, every Unicode P* punctuation char (incl. danda U+0964/U+0965) -> space, collapse spaces. WER on words, CER on characters (spaces kept).',
            'mt': 'NFC, strip outer whitespace; case and punctuation kept; sacreBLEU default BLEU (13a) and chrF++ (word_order=2).',
            'loop': f'output word {LOOP_NGRAM}-gram repeated >= {LOOP_REPEATS}x, or output words > {LOOP_LEN_RATIO}x reference words + 10',
            'failure': 'translate/transcribe threw; output counted as empty and kept in scores',
        },
        'run_meta': meta,
        'asr': asr,
        'mt': mt,
        'unsupported': meta['unsupported'],
        'cascade': cascade,
        'error_analysis': {'asr_worst5_by_wer': asr_worst, 'mt_worst5_by_chrf_pp': mt_worst},
    }
    (HERE / 'summary.json').write_text(json.dumps(summary, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

    # markdown tables for README (printed, not written)
    f = lambda x: f'{x:.3f}'
    ci_s = lambda d: f"{f(d['point'])} [{f(d['ci95'][0])}, {f(d['ci95'][1])}]"
    print('ASR (lower is better)')
    print('| system | model (HF repo) | lang | n | WER [95% CI] | CER [95% CI] | fail | empty | loops | s/clip mean | clip s mean | RTF |')
    print('|---|---|---|---|---|---|---|---|---|---|---|---|')
    for a in asr:
        print(f"| {a['system']} | {a['hf_id']} | {a['lang']} | {a['n']} | {ci_s(a['wer'])} | {ci_s(a['cer'])} | {a['failures']} | {a['empty_outputs']} | {a['repetition_loops']} | {a['time_per_clip_s_mean']:.3f} | {a['clip_duration_s_mean']:.2f} | {a['rtf_cpu']:.3f} |")
    print('\nMT (higher is better)')
    print('| system | direction | n | chrF++ [95% CI] | BLEU [95% CI] | fail | empty | loops | s/sent mean |')
    print('|---|---|---|---|---|---|---|---|---|')
    for m in mt:
        print(f"| {m['engine']} | {m['direction']} | {m['n']} | {ci_s(m['chrf_pp'])} | {ci_s(m['bleu'])} | {m['failures']} | {m['empty_outputs']} | {m['repetition_loops']} | {m['time_per_sentence_s_mean']:.3f} |")
    print('\nCascade vs text input (chrF++ vs English ref)')
    print('| pair | ASR | cascade -> NLLB | text-input NLLB | delta (cascade - text) [95% CI] |')
    print('|---|---|---|---|')
    for c in cascade:
        print(f"| {c['pair']} | {c['asr']} | {ci_s(c['cascade_to_nllb']['chrf_pp'])} | {ci_s(c['text_input_nllb']['chrf_pp'])} | {ci_s(c['delta_cascade_minus_text_chrf_pp'])} |")
    print('\nunsupported:', json.dumps(meta['unsupported'], ensure_ascii=False))


if __name__ == '__main__':
    sys.exit(main())
