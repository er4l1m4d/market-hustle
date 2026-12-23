# Market Hustle: Sprint

A timed-challenge Sprint loop for Market Hustle, in C major like the main street theme: 132 BPM, four-beat kit, driving eighth-note bass, offbeat keys and a syncopated marimba under a rhythmic vibraphone hook answered by the flute. Warm and optimistic, not aggressive.

| Section | Bars (1-based) | Time | Function |
|---|---:|---:|---|
| a1 | 1–8 | 0.0–14.5s | the Sprint hook: four-beat kit, eighth bass, offbeat keys; marimba and shaker join |
| a2 | 9–16 | 14.5–29.1s | the hook again, fuller; the flute answers the cadence |
| b | 17–24 | 29.1–43.6s | the climb: flute leads, keys hold longer chords, ride opens |
| a3 | 25–32 | 43.6–58.2s | the hook back at full energy, the last bar turning to bar 1 |

## Authored musical decisions

- # Decisions: Sprint tune
- melody_durations:lead: The hook is deliberately continuous through each eight-bar statement: a call of eighths and quarters with the flute answering in the gaps, and the B section rests the lead entirely. One duration family is the point of a rhythmic game hook; the rest at the end of a1 and the flute's answers give it space.
- parallels: The seven places are octave and fifth doublings between the bass, the flute and the marimba, not two independent contrapuntal voices: the marimba arpeggio and the flute double the bass's pitch classes as the walk passes them, and the bass is the harmonic floor. Doubled lines at the octave are a game/town idiom, and in a loop the layers are meant to lock, so I keep them.
- stiffness:keys: The keys play offbeat stabs by design: every chord is short, off the beat, and the motion comes from the marimba weave and the bass. The chords are percussion colour rather than a sustained pad, so striking and releasing them as one block is the intended articulation, not an oversight.
- transposed_samples: The default MS Basic bank has few marimba sample roots, so any arpeggio wide enough to be musical stretches some notes. I folded the arpeggio into C4-B4, the middle of the instrument where the bank is closest to its roots, and accept the stretch: the tone stays wooden and the part is quiet under the keys.

## Review questions

- 1 sustained minor-second/ninth collision (1 touches the foreground); most between keys / lead. Check whether each is a prepared tension or an accidental voicing. Not counted: 7 more whose notes lie two octaves or more apart (a model of the roughness between two tones' partials gives a semitone two octaves wide a quarter of a close one's or less, and three octaves wide under a tenth: Sethares 1993).
- 1 melody note on strong positions sits outside the written chord and is not resolved by step (most in lead; first C5 on G13 at bar 16 beat 4 (note lead_b016_t144_p72)). The others outside it are named in outside_chord as passing, neighbour, appoggiatura, escape, suspension, retardation, pedal or anticipation notes (Open Music Theory, Embellishing Tones). In rock, melodies leave such notes unresolved, mostly in pentatonic verses (Temperley 2007; rock-and-metal.md); elsewhere resolve each by step, change the chord under it, or write a colour tone that is meant to stay into the symbol (Cadd9, C6, Csus4).

Metrics do not establish whether a piece sounds good. Key gaps exclude pedal/release tails. Different durations and more tracks are not quality scores.
