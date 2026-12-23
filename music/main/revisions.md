# Revisions: main city theme

One entry per review round and per change of direction.

- **review_a** (`review_a/`, 2026-12-23): first review of the 48-bar score. It raised the vertical minor-second/ninth collisions, the unresolved outside-chord melody and bass notes at the turn, parallel fifth/octave doublings, the loop-seam timbre (the flute went silent just after the seam), the `plan:a1` omission of the flute, the `plan:b2` silent lead, and the marimba's high-pass.
- **Revisions before review_b**: edited `compose.py`: removed the colliding voicing tones (E from Dm9 and Fmaj9, B from Am9), changed the turn's last melody note A4 to G4, changed the last bass note C#2 to D2, gave the bass's beat-3 note the chord third, made the flute answer at bar 1 beat 4.5, and filled the planned lead echoes in b2. Each change is recorded under its question identifier in `decisions.md`.
- **review_b** (`review_b/`, 2026-12-23): re-review after the edits; the remaining questions were answered in `decisions.md` (restatement, sections alike, transposed samples).
- **round r1** (`r1/`, 2026-12-23): draft render, analysis and comparison of the revised project. Status `DRAFT_PASS`; all render checks passed (no clipping, loop length and points exact, stereo 48 kHz 24-bit, tail quiet). One review question remained: `highpass:marimba`, the 120 Hz high-pass taking 2.3 dB from the marimba's lowest note. It is accepted as a trade-off: the marimba is quiet under the keys and its tone stays wooden; the part is not moved.
- **final render** (`final/`, 2026-12-23): full render, `TECHNICAL_PASS_AUDITION_PENDING`, master -14.0 LUFS / -1.1 dBTP, 110.77 s loop with the three layers `base`, `groove`, `lift` (all 5,316,922 samples). Deliverables copied to `public/audio/music/{base,groove,lift}.ogg`.
