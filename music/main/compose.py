"""The composition script of "Market Hustle: Main Street": it writes song.json beside it (python compose.py).

A 48-bar, 104 BPM city-market loop in C major with three vertical layers (base, groove, lift).
Every note is written below; helpers only place, voice and phrase what is written.
Set MUSIC_SKILL_SCRIPTS to the music-skill scripts folder and MUSIC_SKILL_CONFIG to the renderer
configuration before running (music/README.md documents the tooling root).
"""
import os
import sys

HERE = {os.path.normcase(os.path.realpath(d)) for d in (os.path.dirname(os.path.abspath(__file__)), os.path.dirname(os.path.realpath(__file__)))}
sys.path[:] = [p for p in sys.path if os.path.normcase(os.path.realpath(p or os.curdir)) not in HERE]
from pathlib import Path  # noqa: E402

SKILL = os.environ.get('MUSIC_SKILL_SCRIPTS')
if SKILL:
    sys.path.insert(0, SKILL)
CONFIG = os.environ.get('MUSIC_SKILL_CONFIG')

from musiclib import blocks, expression  # noqa: E402
from musiclib.builder import Song, pitch_of  # noqa: E402

ROOT = Path(__file__).resolve().parent
TITLE = 'Market Hustle: Main Street'
TEMPO = 104
BARS = 48
song = Song(TITLE, bars=BARS, tempo=TEMPO, meter=(4, 4), tail_seconds=4,
            performance={'version': 2}, config=CONFIG)

song.section('a1', 8, intent='the hook over the market: keys comp, bass bounces, marimba and shaker start')
song.section('a2', 8, intent='the hook again, its last bar resolving; the flute answers')
song.section('b1', 8, intent='contrast: the vibraphone rests, the flute sings the B line, ride on the kit')
song.section('a3', 8, intent='the hook back, fuller; the flute doubles the cadence')
song.section('b2', 8, intent='the flute B line with the vibraphone echoing it; the busiest layer')
song.section('turn', 8, intent='the hook one last time, the last bar a sus dominant turning back to bar 1')

# ------------------------------------------------------------------ harmony
A = ['C6/9', 'Am7', 'Dm9', 'G13', 'C6/9', 'Am7', 'Fmaj9', 'G7sus4']
B = ['Fmaj9', 'G13', 'Em7', 'Am9', 'Dm9', 'G13', 'C6/9', 'G9']
PROG = A + A + B + A + B + A
for i, symbol in enumerate(PROG, 1):
    song.harmony(i, 1, symbol)

ROOT_PITCH = {'C6/9': 'C2', 'Am7': 'A1', 'Dm9': 'D2', 'G13': 'G1', 'Fmaj9': 'F1',
              'G7sus4': 'G1', 'G9': 'G1', 'Em7': 'E2', 'Am9': 'A1'}
# warm, close keyboard voicings around middle C; no minor-second clusters inside a chord
VOICE = {'C6/9': ['G3', 'C4', 'E4', 'A4'], 'Am7': ['G3', 'C4', 'E4'], 'Dm9': ['F3', 'A3', 'C4', 'D4'],
         'G13': ['F3', 'A3', 'B3', 'D4'], 'Fmaj9': ['A3', 'C4', 'G4'], 'G7sus4': ['F3', 'G3', 'C4', 'D4'],
         'G9': ['F3', 'A3', 'B3', 'D4'], 'Em7': ['G3', 'B3', 'D4', 'E4'], 'Am9': ['G3', 'C4', 'E4']}

# ------------------------------------------------------------------ parts
ROOM = {'space': 'room'}
kit = song.part('kit', 'drums', 'default 128:0',
               mix={'level_dbfs': -27.5, 'pan': 0, 'highpass': 30, 'reverb_db': -15, **ROOM})
bass = song.part('bass', 'bass', 'default 0:32',
                mix={'level_dbfs': -22.5, 'pan': 0, 'highpass': 26, 'reverb_db': -20, **ROOM})
keys = song.part('keys', 'harmony', 'default 0:4',
                mix={'level_dbfs': -25.5, 'pan': -.15, 'width': .6, 'highpass': 90, 'reverb_db': -14,
                     'eq': [[350, -1]], **ROOM})
marimba = song.part('marimba', 'rhythm', 'default 0:12',
                   mix={'level_dbfs': -26.5, 'pan': .18, 'highpass': 120, 'reverb_db': -13, **ROOM})
shaker = song.part('shaker', 'rhythm', 'default 128:0',
                  mix={'bus': 'rhythm', 'level_dbfs': -33, 'pan': .3, 'highpass': 400, 'reverb_db': -18, **ROOM})
lead = song.part('lead', 'melody', 'default 0:11',
                mix={'level_dbfs': -21.5, 'pan': .05, 'width': .3, 'highpass': 180, 'reverb_db': -12, **ROOM})
flute = song.part('flute', 'melody', 'default 0:73',
                 mix={'level_dbfs': -26, 'pan': -.2, 'highpass': 200, 'reverb_db': -14, **ROOM})

# ------------------------------------------------------------------ text notation
def events(text):
    """'1 E5 1; 2.5 G5 .5' -> [(beat, pitch, beats)]."""
    out = []
    for item in filter(None, (x.strip() for x in text.split(';'))):
        word = item.split()
        out.append((float(word[0]), word[1], float(word[2])))
    return out


def line(part, bar0, bars, level, kind='melody'):
    """Write {bar offset: text} with musical velocities: long notes and offbeats a little louder."""
    for k, text in bars.items():
        for beat, pitch, beats in events(text):
            v = level + (4 if beats >= 1.5 else 0) + (3 if beat % 1 else 0) + (2 if beats <= .5 else 0)
            part.note(bar0 + k, beat, pitch, beats, v, gate=.97 if beats >= 1 else .9)


# ------------------------------------------------------------------ bass: a bouncy market walk
def bass_bar(bar, kind, level=0):
    symbol = PROG[bar - 1]
    root = pitch_of(ROOT_PITCH[symbol])
    fifth = root + 7
    nxt = pitch_of(ROOT_PITCH[PROG[bar % BARS]])
    approach = nxt - 1 if nxt < root else nxt + 1
    v = lambda x: max(1, min(127, x + level))
    third = root + (5 if 'sus' in symbol else (3 if 'm' in symbol.split('/')[0].replace('maj', '') else 4))
    if kind == 'walk':
        hits = [(1, root, 1), (2, third, 1), (3, fifth, 1), (4, approach, 1)]
    else:
        hits = [(1, root, 1.5), (2.5, fifth, .5), (3, third, .75), (4, approach, .75)]
        if bar % 4 == 0:
            hits = [(1, root, 1.5), (2.5, fifth, .5), (3, root, .5), (3.5, fifth, .5), (4, approach, .5)]
    if bar == BARS:  # the turn: beat 4 is the dominant itself, not a chromatic approach to the restart
        hits = [(1, root, 1.5), (2.5, fifth, .5), (3, third, .75), (4, pitch_of('D2'), .75)]
    for i, (beat, pitch, beats) in enumerate(hits):
        bass.note(bar, beat, pitch, beats, v(62 + (4 if beat == 1 else 0) + (2 if i % 2 else 0)), gate=.94)


for bar in range(1, BARS + 1):
    kind = 'walk' if 17 <= bar <= 24 or 33 <= bar <= 40 else 'bounce'
    bass_bar(bar, kind)

# ------------------------------------------------------------------ kit: light, warm, hand-played
KICK, SNARE, RIM, HAT, PEDAL, OPEN, CRASH, RIDE, TAMB = 36, 38, 37, 42, 44, 46, 49, 51, 54
TOM_HI, TOM_MID, TOM_LO = 50, 47, 45


def kit_bar(bar, kind, level=0):
    v = lambda x: max(1, min(127, int(x + level)))
    kit.note(bar, 1, KICK, .5, v(62))
    kit.note(bar, 2.75, KICK, .25, v(30))
    kit.note(bar, 3.5, KICK, .5, v(48))
    kit.note(bar, 2, SNARE, .5, v(40))
    kit.note(bar, 4, SNARE, .5, v(44))
    for i in range(8):
        beat = 1 + i * .5
        if kind == 'b' and i == 7:
            kit.note(bar, beat, OPEN, .5, v(38))
            continue
        kit.note(bar, beat, HAT, .25, v(36 + (8 if i % 2 == 0 else 0) + (4 if i in (3, 7) else 0)))
    if kind == 'b':
        for beat in (1, 2, 3, 4):
            kit.note(bar, beat, RIDE, 1, v(26))
        kit.note(bar, 2, TAMB, .5, v(30))
        kit.note(bar, 4, TAMB, .5, v(32))
    if (bar - 1) % 8 == 0:
        kit.note(bar, 1, CRASH, 2, v(40))


def kit_fill(bar, level=0):
    v = lambda x: max(1, min(127, int(x + level)))
    kit.note(bar, 4, SNARE, .25, v(52))
    kit.note(bar, 4.25, SNARE, .25, v(44))
    kit.note(bar, 4.5, TOM_HI, .25, v(50))
    kit.note(bar, 4.75, TOM_MID, .25, v(56))


for bar in range(1, BARS + 1):
    kind = 'b' if 17 <= bar <= 24 or 33 <= bar <= 40 else 'a'
    kit_bar(bar, kind, level=0 if kind == 'a' else -3)
    if bar in (8, 16, 24, 32, 40):
        kit_fill(bar)

# ------------------------------------------------------------------ keys: the market comp
def comp_bar(bar, kind, level=0):
    symbol = PROG[bar - 1]
    tones = VOICE[symbol]
    v = lambda x: max(1, min(127, int(x + level)))
    if kind == 'b':
        hits = [(1, 1), (2, .5), (3, 1), (4.5, .5)]
    elif kind == 'a2':
        hits = [(1, 1.5), (2.5, .5), (3.5, .75), (4.5, .5)]
    else:
        hits = [(1, 1.5), (2.5, .5), (3.5, .75)]
    for beat, beats in hits:
        for j, pitch in enumerate(tones):
            keys.note(bar, beat, pitch, beats, v(48 + (4 if j == len(tones) - 1 else 0) + (3 if beat % 1 else 0)),
                      gate=.85 if beats < 1 else .95)


for bar in range(1, BARS + 1):
    kind = 'b' if 17 <= bar <= 24 or 33 <= bar <= 40 else ('a2' if 9 <= bar <= 16 else 'a')
    comp_bar(bar, kind)

# ------------------------------------------------------------------ marimba: the syncopated weave
PAT_A = [(1, 0), (1.75, 1), (2.5, 2), (3.25, 1), (3.75, 3), (4.5, 2)]
PAT_B = [(1.5, 0), (2, 2), (2.75, 1), (3.5, 3), (4.25, 1)]


def marimba_bar(bar, kind, level=0):
    symbol = PROG[bar - 1]
    # the chord's pitch classes kept in the marimba's warm middle octave (C4-B4)
    tones = sorted({48 + (pitch_of(p) - 48) % 12 for p in VOICE[symbol]})
    v = lambda x: max(1, min(127, int(x + level)))
    pattern = PAT_B if kind == 'b' else PAT_A
    for i, (beat, idx) in enumerate(pattern):
        if bar % 8 == 5 and i > 3:
            continue
        marimba.note(bar, beat, tones[idx % len(tones)], .25, v(52 + (5 if i % 2 == 0 else 0) + (3 if beat % 1 else 0)))


for bar in range(1, BARS + 1):
    marimba_bar(bar, 'b' if 17 <= bar <= 24 or 33 <= bar <= 40 else 'a')

# ------------------------------------------------------------------ shaker: sixteenths under everything
for bar in range(1, BARS + 1):
    for step in range(16):
        if bar % 8 == 5 and step in (13, 14, 15):
            continue
        beat = 1 + step * .25
        vel = 24 + (9 if step % 4 == 0 else 0) + (5 if step % 2 else 0) + (4 if step in (6, 10) else 0)
        shaker.note(bar, beat, 82, .2, vel)

# ------------------------------------------------------------------ the hook (vibraphone)
HOOK_A = {
    0: '2 E5 .5; 2.5 G5 .5; 3 A5 1.5; 4.5 G5 .5',
    1: '1 E5 1; 2 D5 .5; 2.5 C5 .5; 3 A4 2',
    2: '1.5 D5 .5; 2 F5 .5; 2.5 A5 1.5; 4 G5 .5; 4.5 F5 .5',
    3: '1 D5 2; 3 B4 .5; 3.5 D5 .5; 4 F5 1',
    4: '2 E5 .5; 2.5 G5 .5; 3 C6 1.5; 4.5 B5 .5',
    5: '1 G5 1; 2 E5 .5; 2.5 G5 .5; 3 A5 1.5; 4.5 G5 .5',
    6: '1 F5 1; 2 A5 1; 3 C6 1.5; 4.5 A5 .5',
    7: '1 B5 1.5; 2.5 G5 .5; 3 D5 1; 4 E5 .5; 4.5 D5 .5',
}
HOOK_A2 = {**HOOK_A, 7: '1 B5 1; 2 G5 .5; 2.5 D5 .5; 3 E5 1; 4 C5 1'}
HOOK_TURN = {**HOOK_A, 7: '1 B5 .5; 1.5 A5 .5; 2 G5 .5; 2.5 D5 .5; 3 E5 .5; 3.5 D5 .5; 4 G4 1'}

line(lead, 1, HOOK_A, 76)
line(lead, 9, HOOK_A2, 76)
line(lead, 25, HOOK_A, 78)
line(lead, 41, HOOK_TURN, 78)
line(lead, 33, {1: '4.5 B5 .5', 5: '4.5 B5 .5'}, 74)  # echoes under the flute's B line

# ------------------------------------------------------------------ the flute
FLUTE_B = {
    0: '2 A5 1; 3 G5 1; 4 E5 1',
    1: '1 D5 1.5; 2.5 E5 .5; 3 G5 1; 4 A5 1',
    2: '1.5 B5 .5; 2 G5 1; 3 E5 1; 4 G5 1',
    3: '1 A5 2; 3 C6 1; 4 B5 1',
    4: '1 A5 1; 2 F5 1; 3 D5 1; 4 F5 1',
    5: '1 G5 1.5; 2.5 A5 .5; 3 B5 1; 4 D6 1',
    6: '1 C6 1.5; 2.5 B5 .5; 3 G5 1; 4 E5 1',
    7: '1 D5 2; 3 B4 1; 4 D5 1',
}
FLUTE_B2 = {**FLUTE_B, 3: '1 A5 1; 2 C6 1; 3 B5 1.5; 4.5 G5 .5', 7: '1 D6 2; 3 B5 1; 4 G5 1'}
FLUTE_ANSWERS_A = {0: '4.5 A5 .5', 4: '4.5 A5 .5', 7: '4.5 D5 .5'}
FLUTE_ANSWERS_A3 = {4: '4.5 A5 .5', 6: '4.5 C6 .5', 7: '4.5 D5 .5'}
line(flute, 1, FLUTE_ANSWERS_A, 68)
line(flute, 9, {**FLUTE_ANSWERS_A, 6: '4.5 C6 .5'}, 68)
line(flute, 17, FLUTE_B, 72)
line(flute, 25, FLUTE_ANSWERS_A3, 70)
line(flute, 33, FLUTE_B2, 74)
line(flute, 41, FLUTE_ANSWERS_A, 68)

# ------------------------------------------------------------------ performance
seed = blocks.seed(TITLE)
expression.apply(song.project, {
    'kit': {'timing_sd': 2.0, 'vel_pct': 4},
    'bass': {'feel': 2, 'arch': 3},
    'keys': {'feel': 4, 'spread': 4, 'gate_sd': .03},
    'marimba': {'feel': 5, 'arch': 3},
    'shaker': {'timing_sd': 3, 'vel_pct': 6},
    'lead': {'feel': 8, 'arch': 4, 'high_loud': .18, 'gate_sd': .01},
    'flute': {'feel': 6, 'arch': 4, 'high_loud': .15, 'gate_sd': .015},
}, seed=seed % 2**31, drift='time')

# ------------------------------------------------------------------ the piece's other fields
song.project['brief'] = ('A warm, inviting city-market loop for Market Hustle: mid-tempo, a bouncy upright-style bass, '
                         'a light syncopated marimba weave and shaker, and a singable vibraphone hook answered by a flute. '
                         'Three vertical layers (base, groove, lift) share one 48-bar loop in C major.')
song.project['style'] = {'primary': 'game/town', 'borrow': {'rhythm': 'latin/bossa-nova'}}
song.project['association'] = {
    'source': 'draw', 'seed': 1507162143,
    'words': ['tartan', 'butter', 'corduroy', 'ramp', 'vinegar', 'rice', 'wheat', 'hiccup', 'motel', 'artichoke', 'gumball', 'stamp'],
    'whole': ('A morning market in a motel courtyard, up a ramp from the road: tartan cloth over the stall, corduroy aprons, '
              'butter browning on rice and wheat, a sharp breath of vinegar, artichokes stacked like fans, a gumball machine '
              'that hiccups a bright stamp of colour onto every parcel. The hustle is friendly: a hand waves you in, the '
              'rhythm hiccups once in a while and recovers.'),
    'gives': [
        {'level': 'form', 'what': 'the stall row: eight-bar phrases, each returning to the same stall-front, the last one turning back to the first', 'where': 'all 48 bars'},
        {'level': 'harmony', 'what': 'warm extended chords with a suspended dominant at each turn, the gumball hiccup as the sus4 that will not settle until the next bar', 'where': 'bar 8, 16, 48'},
        {'level': 'melody', 'what': "the vendor's call: a short rising figure, a long answer, and a hiccup of two quick notes", 'where': 'vibraphone hook'},
        {'level': 'rhythm', 'what': 'the tartan weave: marimba and shaker crossing in sixteenths, the bass bouncing on the offbeats', 'where': 'groove layer'},
        {'level': 'sounds', 'what': 'wood, felt and metal: marimba, e-piano, vibraphone, flute, a soft kit', 'where': 'all parts'},
        {'level': 'mix', 'what': 'one open room for the whole stall, brushes and wood close, the flute a step back', 'where': 'all parts'},
    ]}
song.project['plan'] = {
    'identity': 'a market weave: bouncy bass, sixteenth shaker, syncopated marimba, and a vibraphone call answered by the flute; every phrase turns on a suspended dominant',
    'high_point': {'section': 'b2', 'means': 'the flute B line at its top C6 with the vibraphone echoing and the ride opening up'},
    'sections': [
        {'section': 'a1', 'sounds': ['kit', 'bass', 'keys', 'marimba', 'shaker', 'lead', 'flute'], 'leads': 'lead', 'answers': ['flute'], 'feel': 'grid', 'intensity': .45,
         'differs': 'the first statement: hook on vibes, short flute answers in the gaps'},
        {'section': 'a2', 'sounds': ['kit', 'bass', 'keys', 'marimba', 'shaker', 'lead', 'flute'], 'leads': 'lead', 'answers': ['flute'], 'feel': 'grid', 'intensity': .5,
         'differs': 'the hook again with its last bar resolving to C, the flute answering higher'},
        {'section': 'b1', 'sounds': ['kit', 'bass', 'keys', 'marimba', 'shaker', 'flute'], 'leads': 'flute', 'feel': 'grid', 'intensity': .55,
         'differs': 'contrast: the vibraphone rests, the flute sings the B line, ride and tambourine on the kit'},
        {'section': 'a3', 'sounds': ['kit', 'bass', 'keys', 'marimba', 'shaker', 'lead', 'flute'], 'leads': 'lead', 'answers': ['flute'], 'feel': 'grid', 'intensity': .55,
         'differs': 'the hook back after the contrast, the flute touching the cadence'},
        {'section': 'b2', 'sounds': ['kit', 'bass', 'keys', 'marimba', 'shaker', 'flute', 'lead'], 'leads': 'flute', 'answers': ['lead'], 'feel': 'grid', 'intensity': .7,
         'differs': 'the B line higher with the vibraphone echoing its cadence'},
        {'section': 'turn', 'sounds': ['kit', 'bass', 'keys', 'marimba', 'shaker', 'lead', 'flute'], 'leads': 'lead', 'answers': ['flute'], 'feel': 'grid', 'intensity': .4,
         'differs': 'the hook one last time, thinning to the suspended dominant that turns the loop'}],
}
song.project['loop'] = {'start_bar': 0, 'layers': {
    'base': ['kit', 'bass', 'keys'],
    'groove': ['marimba', 'shaker'],
    'lift': ['lead', 'flute'],
}}
song.project['mix'] = {'chain': 'bus', 'rules': 2, 'target_lufs': -14}

if (ROOT / 'decisions.md').is_file():
    song.decisions_from('decisions.md')
song.save(ROOT / 'song.json')
