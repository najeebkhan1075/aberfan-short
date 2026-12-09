# Aberfan Disaster - soundtrack cue sheet

All sound is original: synthesized in numpy/scipy by `sfx_gen.py` / `instruments.py`, placed by `sfx.py` / `music.py`, mixed lean (`render_cache.py` + `lean_mix.py` + ffmpeg limiter) to avoid OOM on a busy VM.
Voice = `voice/voice.wav` (avocado_v2:vdc_3756, speed 135), gain only. Music +3 dB standard section targets (ducked -3 dB under speech), SFX events -6 dB under naive level, ambience beds unreduced. Somber score: no march, dead stop as the tip sinks, silence through the toll.

## Master
- mix.wav: **-14.0 LUFS** integrated, true peak **-1.5 dBFS** (ffmpeg ebur128 verified; ceiling spec -1.2 dBTP), 48 kHz stereo 24-bit, exactly 66.861 s.
- Premaster -19.48 LUFS / TP -1.85; master gain +5.9 dB into ffmpeg alimiter (limit 0.84).
- Voice stem reference -19.51 LUFS before master gain.

## Music cues
| time s | cue |
|---|---|
| 0.00 | hook/setting: slow somber pads Bb-Gm-Eb, sparse vibes, no march |
| 13.45 | colliery/warnings/rain: darker pads, plucked notes under rain |
| 29.88 | DEAD STOP as the tip sinks - silence through slide, toll, no-joke |
| 41.04 | rescue/tribunal: warm low pads return, steady vibes |
| 50.92 | removal/garden/lesson: gentle major pads, music-box, final Bb chord |

## SFX cues
| time s | frame | cue | what | kind | naive LU | applied LU | measured rel voice |
|---|---|---|---|---|---|---|---|
| 0.00 | 0 | amb_valley | valley air: breeze, distant birds (hook-setting-school) | bed | -30 | -30.0 | -30.0 |
| 10.10 | 303 | school_bell | soft distant school bell, morning before | event | -13 | -19.0 | -19.0 |
| 14.05 | 422 | cart_rattle | spoil cart rattle on tramway | event | -11 | -17.0 | -17.0 |
| 19.65 | 590 | petition_paper | petition paper held out, quiet | event | -14 | -20.0 | -20.0 |
| 23.20 | 696 | amb_rain | steady rain bed over the soaked tip | bed | -24 | -24.0 | -24.0 |
| 26.40 | 792 | sandcastle_slump | sandcastle walls slump in rain (analogy, gentle) | event | -12 | -18.0 | -18.0 |
| 29.88 | 896 | amb_rumble | distant low rumble as slurry moves (gentle, far, respectful) | bed | -20 | -20.0 | -20.0 |
| 29.88 | 896 | tip_sinks | soft deep thud as tip sinks, then quiet | event | -10 | -16.0 | -16.0 |
| 33.84 | 1015 | distant_arrival | very distant muffled arrival, no crash detail | event | -14 | -20.0 | -20.0 |
| 42.20 | 1266 | digging | shovel in spoil, digging by hand 1/3 | event | -12 | -18.0 | -18.0 |
| 43.10 | 1293 | digging | shovel in spoil, digging by hand 2/3 | event | -12 | -18.0 | -18.0 |
| 44.00 | 1320 | digging | shovel in spoil, digging by hand 3/3 | event | -12 | -18.0 | -18.0 |
| 45.96 | 1379 | tribunal_papers | tribunal papers, gavel tap | event | -12 | -18.0 | -18.0 |
| 51.62 | 1549 | digger_work | digger/truck removing tips, distant | event | -12 | -18.0 | -18.0 |
| 55.70 | 1671 | amb_garden | memorial garden air: breeze, soft birds | bed | -30 | -30.0 | -30.0 |
| 56.70 | 1701 | garden_chime | soft garden chime among flowers | event | -14 | -20.0 | -20.0 |
| 65.56 | 1967 | final_chime | soft triangle chime on final chord | event | -13 | -19.0 | -19.0 |
