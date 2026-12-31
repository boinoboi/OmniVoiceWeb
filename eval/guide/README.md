# Guide-voice study

Question: OmniVoice without a voice prompt often returns non-speech for very short text. Does a short built-in prompt stop it?

- `refs.npz`: two guides (English, Hindi) as codec tokens. The INT4 model generated both; no recorded person is involved.
  The English carrier failed for 2 of 3 seeds, so the seed that the judge transcribed exactly was kept.
- `run_guide.py`: 40 short phrases (10 each: English, Hindi, Marathi, Hindi-English; written before any scoring) with and
  without a guide, plus the 50 study sentences with a guide. 16 and 32 steps, seeds 0-2. 780 clips.
- `analyse.py`: failures (CER >= 0.5), mean CER, paired differences with 95% bootstrap intervals -> `summary.json`.
- Judge and metric: as in `eval/study` (Whisper large-v3; romanised CER for mixed text).

Findings: short English fails 23/30 without a guide (both step counts) and 0/30 with it. Hindi and Marathi do not fail without
one and score slightly worse with it. Rule shipped in `src/engine/guide.ts`: Latin text always gets the English guide; mixed or
other scripts get the Hindi guide when the clip is 75 frames or less; pure Devanagari gets none.

Limits: the rule was chosen on these same clips. The two pure-Hindi "failures" are the word "station" transcribed in Latin
letters. Other languages were only spot-checked (3-5 phrases each) and are not part of this data set. Whether a guide fits the
listener's taste is not measured.
