# Music: Market Hustle

The two original loops of the playable MVP, their editable projects and their provenance. All
audio here was written as MIDI-style project data and rendered by
[`owoevan-dev/music-skill`](https://github.com/owoevan-dev/music-skill); no recording, sample
pack or external music was used.

## Tooling

| | |
|---|---|
| Tool | `music-skill`, skill `music-production` |
| Version | **0.17.0** (`SKILL.md` metadata) |
| Commit | **`a1ac2f3688aad82f15b09450b843ba782cbcf656`** (`v0.17.0`) |
| License | **MIT** (the skill's own code and guidance) |
| Tooling root | `C:\Users\hp\AppData\Local\Temp\music-skill-tool` — outside this repo, not committed |

The tooling root holds `music-skill\` (the clone), `.venv\` (Python 3.13.5, NumPy 2.1.2),
`.runtime\` (FluidSynth, FFmpeg, the sound bank) and `config.json`. It was installed by an earlier,
interrupted attempt of this task; this session verified it with `studio.py doctor` and reused it.

Nothing here is part of the app or CI: `package.json`, the runtime bundle and CI have no Python,
FluidSynth or music dependency. The app only loads the four committed Oggs.

### Runtime and bank licenses

- **FluidSynth 2.6.3** — LGPL-2.1-or-later (portable Windows build, runs outside the repo).
- **FFmpeg 9.0.2 essentials** (GyanD build) — GPL-3.0 build (runs outside the repo).
- **MS Basic sound bank** (`MS Basic.sf3`, MuseScore repository commit
  `32f0a26e5b70d784a891a3637f32124431abed6f`) — **MIT**; its named sample-author notices are kept
  with the bank. Music played on it needs no credit.
- **Surge XT** was *not* installed (`doctor`: "not set up"); all parts use the default General MIDI
  bank and the skill's built-in processing, so no VST3/GPL plugin is involved in the renders.
- The music itself is original to this project and is covered by the project's own license.

### Setup (reproducible)

The existing install came from the interrupted attempt; these are the documented steps for
rebuilding it, all outside the repo:

```powershell
$TOOL = 'C:\Users\hp\AppData\Local\Temp\music-skill-tool'
New-Item -ItemType Directory -Force $TOOL | Out-Null
git clone https://github.com/owoevan-dev/music-skill "$TOOL\music-skill"
git -C "$TOOL\music-skill" checkout a1ac2f3688aad82f15b09450b843ba782cbcf656
python -m venv "$TOOL\.venv"
& "$TOOL\.venv\Scripts\python.exe" -m pip install -r "$TOOL\music-skill\skills\music-production\requirements.txt"
& "$TOOL\.venv\Scripts\python.exe" "$TOOL\music-skill\skills\music-production\scripts\bootstrap.py" `
    --runtime "$TOOL\.runtime" --config "$TOOL\config.json" --no-surge
& "$TOOL\.venv\Scripts\python.exe" "$TOOL\music-skill\skills\music-production\scripts\studio.py" doctor --config "$TOOL\config.json"
```

`doctor` on this machine: `PASS: paths and pinned checksums verified; no malware scan implied`
(Python 3.13.5, NumPy 2.1.2, FluidSynth 2.6.3, FFmpeg 9.0.2, Ogg Vorbis for game loops yes,
MS Basic default, Surge XT not set up, Pillow not installed).

## Shared commands

```powershell
$TOOL = 'C:\Users\hp\AppData\Local\Temp\music-skill-tool'
$STUDIO = "$TOOL\music-skill\skills\music-production\scripts\studio.py"
$CONFIG = "$TOOL\config.json"
$env:MUSIC_SKILL_SCRIPTS = "$TOOL\music-skill\skills\music-production\scripts"
$env:MUSIC_SKILL_CONFIG = $CONFIG
```

The composition scripts write `song.json` beside themselves with
`& "$TOOL\.venv\Scripts\python.exe" compose.py`.

## Main city theme

Folder `music/main/`. Style: game/town, borrowing rhythm from latin/bossa-nova. Twelve association
words: tartan, butter, corduroy, ramp, vinegar, rice, wheat, hiccup, motel, artichoke, gumball,
stamp (seed 1507162143). The whole links them into a friendly morning market in a motel courtyard.

- **Key / tempo / length:** C major, 104 BPM, 48 bars (6 sections of 8: a1 a2 b1 a3 b2 turn),
  110.769216 s loop, 5,316,922 samples at 48 kHz.
- **Parts:** kit, bass, keys, marimba, shaker, lead (vibraphone), flute.
- **Layers** (`loop.layers`, bus chain): `base` = kit + bass + keys; `groove` = marimba +
  shaker; `lift` = lead + flute. Every track is in exactly one layer and the three layers are
  sample-aligned.
- **Commands used:**

```powershell
cd music\main
& "$TOOL\.venv\Scripts\python.exe" compose.py
& "$TOOL\.venv\Scripts\python.exe" $STUDIO validate song.json --config $CONFIG
& "$TOOL\.venv\Scripts\python.exe" $STUDIO review   song.json --output review_a --config $CONFIG
& "$TOOL\.venv\Scripts\python.exe" $STUDIO review   song.json --output review_b --config $CONFIG
& "$TOOL\.venv\Scripts\python.exe" $STUDIO round    song.json --output r1 --config $CONFIG --jobs 4
& "$TOOL\.venv\Scripts\python.exe" $STUDIO render   song.json --output final --config $CONFIG --cache cache --jobs 4
```

- **Revision history:** two reviews and one revision round before the full render; see
  `main/revisions.md` and `main/decisions.md`. `r1` was `DRAFT_PASS`; one review question
  (`highpass:marimba`) remained accepted as a trade-off.
- **Final render:** `TECHNICAL_PASS_AUDITION_PENDING`; every check passed. Master
  **-14.0 LUFS**, true peak **-1.1 dBTP**, LRA 1.5 LU. Loop -13.98 LUFS / -1.1 dBTP.
- **Layer checks:**

| Layer | Integrated | True peak | Samples |
|---|---|---|---|
| base | -16.99 LUFS | -1.33 dBTP | 5,316,922 |
| groove | -20.34 LUFS | -5.08 dBTP | 5,316,922 |
| lift | -17.87 LUFS | -6.14 dBTP | 5,316,922 |

  Layer gain -0.363 dB; the layers sum to 0.44 dB of the loop (before the master limiter).
- **Loop seam:** 5 s before to 1 s after; same tempo and on the bar line; loop volume change
  +0.12 dB; seam step 0.009882; all post-seam pitch classes are present before it. The only
  timbre change is the flute, which answers just before the seam and not after it; this is
  documented in `main/decisions.md` (`loop_seam.timbre`).

## Sprint tune

Folder `music/sprint/`. Style: game/town, borrowing rhythm from latin/bossa-nova. Twelve words:
sauna, fry, stingray, basket, hexagon, toolbox, zebra, shovel, barge, tennis, hydrant, papaya
(seed 2898802222), linked into a friendly race through the market.

- **Key / tempo / length:** C major (the same key and harmonic family as the main theme),
  **132 BPM**, 32 bars (a1 a2 b a3), **58.18176 s** loop, 2,792,724 samples at 48 kHz.
- **Parts:** kit, bass, keys, marimba, shaker, lead (vibraphone), flute. Single mixed loop
  (`loop.start_bar: 0`), no vertical layers.
- **Commands used:** as above in `music/sprint`, with `round ... --output r1`, then
  `round ... --output r2 --previous r1`, then `render ... --output final --cache cache --jobs 4`.
- **Revision history:** `r1` was `DRAFT_PASS` with two questions (`vertical`,
  `outside_chord.melody`); after fixing the lead's C5 in bar 16, `r2` was `DRAFT_PASS` with
  **0 questions** and its compare showed only the intended lead notes changed. See
  `sprint/revisions.md`.
- **Final render:** `TECHNICAL_PASS_AUDITION_PENDING`; every check passed. Master
  **-14.0 LUFS**, true peak **-1.41 dBTP**, LRA 0.8 LU. Loop -13.98 LUFS / -1.41 dBTP.
- **Loop seam:** 5 s before to 1 s after; same tempo, on the bar line; no part enters or leaves;
  loop volume change -0.12 dB; seam step 0.005835.

## Final assets

Byte-identical copies (SHA-256 of source = destination):

| Source render | Committed asset | SHA-256 |
|---|---|---|
| `music/main/final/layers/base.ogg` | `public/audio/music/base.ogg` | `9B15D5CB152A20FC5A4936665670AA37327764C985FCC9655ACEF700BF74F56A` |
| `music/main/final/layers/groove.ogg` | `public/audio/music/groove.ogg` | `84AD284837C398D9953131A79D025382A4271B2F8324C8DB4326F71CDF24D8F7` |
| `music/main/final/layers/lift.ogg` | `public/audio/music/lift.ogg` | `37B0AE06F70984BC2A8C8095E13C70DECCD483E6A6459ED0B5E74DFE4FC91F58` |
| `music/sprint/final/loop.ogg` | `public/audio/music/sprint.ogg` | `4B833F2FF14C8176FB5031C9DE0F927D9AAAA41DEC136C0AAA4A1A094B81CCC9` |

The three main layers share one project and one loop: 5,316,922 samples, `LOOPSTART=0`,
`LOOPLENGTH=5316922`. The Sprint loop is 2,792,724 samples, `LOOPSTART=0`,
`LOOPLENGTH=2792724`.

## Decode checks

Run with the FFmpeg from the tooling root:

```powershell
$FFMPEG = "$TOOL\.runtime\ffmpeg\ffmpeg-9.0.2-essentials_build\bin\ffmpeg.exe"
$FFPROBE = "$TOOL\.runtime\ffmpeg\ffmpeg-9.0.2-essentials_build\bin\ffprobe.exe"
foreach ($f in 'base','groove','lift','sprint') {
  & $FFMPEG -v error -i "public\audio\music\$f.ogg" -f null -
  & $FFPROBE -v error -show_entries format=duration -of default=noprint_wrappers=1:nokey=1 "public\audio\music\$f.ogg"
}
```

Result: all four decode with exit code 0, codec `vorbis`, 48 kHz stereo, nonzero duration:

| Asset | Duration | Loop tags |
|---|---|---|
| base.ogg | 110.769208 s | `LOOPSTART=0`, `LOOPLENGTH=5316922` |
| groove.ogg | 110.769208 s | `LOOPSTART=0`, `LOOPLENGTH=5316922` |
| lift.ogg | 110.769208 s | `LOOPSTART=0`, `LOOPLENGTH=5316922` |
| sprint.ogg | 58.181750 s | `LOOPSTART=0`, `LOOPLENGTH=2792724` |

## Playback note

The app plays the three main layers together as one loop, so their levels sum before the
master limiter. The web music bus therefore keeps headroom (0.6 gain) and a limiter
(compressor) before the destination; do not judge the layer loudness as if one file played
alone.

## What is kept here

- `main/` and `sprint/`: `compose.py` (the editable source), `song.json` (the project the render
  reads), `brief.md`, `decisions.md`, `revisions.md`, `association.json`, the review/round
  summaries, and in `final/` the loop metadata, render report and the rendered Oggs (main's three
  layers, Sprint's loop).
- The multi-GB render caches, stems, buses, WAV/FLAC/MP3 masters and per-round renders were
  tooling artifacts and were deleted after the final assets were copied and hashed.
- Reused from the interrupted attempt: the installed tooling, the main project (composition,
  reviews, decisions and the r1 draft render), and the Sprint brief/words. This session finished
  the main full render, composed and rendered the Sprint tune, and documented both.
