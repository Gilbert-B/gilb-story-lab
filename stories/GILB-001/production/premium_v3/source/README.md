# GILB-001 premium video: editable source
1. `npm install`
2. `python audio/make_audio.py` (numpy, scipy, ffmpeg) writes `public/mix.wav`: voice + original score + effects
3. `node render.mjs out/picture.mp4`, then mux `public/mix.wav` as AAC 256k

- Voice: `audio/voice_44k.wav`, separated from the first GILB-001 master with HTDemucs (`audio/separate.py`). To use a clean recording, replace this file (same timing).
- Music and effects: synthesised in `audio/make_audio.py`; no samples or third-party audio.
- Match data and beat timings: `timing/make_cues.py <repo>/stories` writes `src/data/cues.json` and `captions.json`.
- No club crests, kits, player likenesses or match footage are used.

The isolated voice file is not in Git because the repository is public; it is kept on GilB's computer.
Only sounds listed in `audio/fix_s.py` as `KEEP` are protected from the "s" repair; update those times if the narration changes.
