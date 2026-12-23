"""The composition script of "Market Hustle: Sprint": it writes song.json beside it (python compose.py).

A 32-bar, 132 BPM timed-challenge loop in C major, the same key and harmonic family as the main
city theme, but faster and driving: a four-beat kit, an eighth-note bass, offbeat keys and a
syncopated marimba under a rhythmic vibraphone hook answered by the flute.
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
TITLE = 'Market Hustle: Sprint'
TEMPO = 132
BARS = 32
song = Song(TITLE, bars=BARS, tempo=TEMPO, meter=(4, 4), tail_seconds=4,
            performance={'version': 2}, config=CONFIG)

song.section('a1', 8, intent='the Sprint hook: four-beat kit, eighth bass, offbeat keys; marimba and shaker join')
song.section('a2', 8, intent='the hook again, fuller; the flute answers the cadence')
song.section('b', 8, intent='the climb: flute leads, keys hold longer chords, ride opens')
song.section('a3', 8, intent='the hook back at full energy, the last bar turning to bar 1')

# ------------------------------------------------------------------ harmony
A = ['C6/9', 'Am7', 'Fmaj9', 'G7sus4', 'C6/9', 'Am7', 'Dm9', 'G13']
B = ['Fmaj9', 'G13', 'Em7', 'Am9', 'Dm9', 'G13', 'C6/9', 'G7sus4']
PROG = A + A + B + A
for i, symbol in enumerate(PROG, 1):
    song.harmony(i, 1, symbol)

ROOT_PITCH = {'C6/9': 'C2', 'Am7': 'A1', 'Dm9': 'D2', 'G13': 'G1', 'Fmaj9': 'F1',
              'G7sus4': 'G1', 'G9': 'G1', 'Em7': 'E2', 'Am9': 'A1'}
# the main theme's warm keyboard voicings, kept so the two loops share a world
VOICE = {'C6/9': ['G3', 'C4', 'E4', 'A4'], 'Am7': ['G3', 'C4', 'E4'], 'Dm9': ['F3', 'A3', 'C4', 'D4'],
         'G13': ['F3', 'A3', 'B3', 'D4'], 'Fmaj9': ['A3', 'C4', 'G4'], 'G7sus4': ['F3', 'G3', 'C4', 'D4'],
         'G9': ['F3', 'A3', 'B3', 'D4'], 'Em7': ['G3', 'B3', 'D4', 'E4'], 'Am9': ['G3', 'C4', 'E4']}

# ------------------------------------------------------------------ parts
ROOM = {'space': 'room'}
kit = song.part('kit', 'drums', 'default 128:0',
               mix={'level_dbfs': -26.5, 'pan': 0, 'highpass': 30, 'reverb_db': -15, **ROOM})
bass = song.part('bass', 'bass', 'default 0:32',
                mix={'level_dbfs': -22, 'pan': 0, 'highpass': 26, 'reverb_db': -20, **ROOM})
keys = song.part('keys', 'harmony', 'default 0:4',
                mix={'level_dbfs': -26, 'pan': -.15, 'width': .6, 'highpass': 90, 'reverb_db': -14,
                     'eq': [[350, -1]], **ROOM})
marimba = song.part('marimba', 'rhythm', 'default 0:12',
                   mix={'level_dbfs': -27, 'pan': .18, 'highpass': 90, 'reverb_db': -13, **ROOM})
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


# ------------------------------------------------------------------ bass: driving eighths with a walk in the B
def bass_bar(bar, kind, level=0):
    symbol = PROG[bar - 1]
    root = pitch_of(ROOT_PITCH[symbol])
    fifth = root + 7
    third = root + (5 if 'sus' in symbol else (3 if 'm' in symbol.split('/')[0].replace('maj', '') else 4))
    nxt = pitch_of(ROOT_PITCH[PROG[bar % BARS]])
    approach = nxt - 1 if nxt < root else nxt + 1
    v = lambda x: max(1, min(127, x + level))
    if kind == 'walk':
        hits = [(1, root, 1), (2, third, 1), (3, fifth, 1), (4, approach, 1)]
    else:
        hits = [(1, root, .75), (1.75, root, .25), (2.5, fifth, .5), (3, third, .5),
                (3.5, fifth, .5), (4, approach, .5), (4.5, nxt, .5)]
        if bar % 4 == 0:
            hits = [(1, root, .75), (1.75, root, .25), (2.5, fifth, .5), (3, root, .5),
                    (3.5, fifth, .5), (4, approach, .5), (4.5, nxt, .5)]
    if bar == BARS:  # the turn: beat 4 is the dominant's fifth, falling to C at bar 1
        hits = [(1, root, .75), (1.75, root, .25), (2.5, fifth, .5), (3, third, .5),
                (3.5, fifth, .5), (4, pitch_of('D2'), 1)]
    for i, (beat, pitch, beats) in enumerate(hits):
        bass.note(bar, beat, pitch, beats, v(64 + (4 if beat == 1 else 0) + (2 if i % 2 else 0)), gate=.94)


for bar in range(1, BARS + 1):
    bass_bar(bar, 'walk' if 17 <= bar <= 24 else 'drive')

# ------------------------------------------------------------------ kit: a driving, warm pulse
KICK, SNARE, RIM, HAT, PEDAL, OPEN, CRASH, RIDE, TAMB = 36, 38, 37, 42, 44, 46, 49, 51, 54
TOM_HI, TOM_MID, TOM_LO = 50, 47, 45


def kit_bar(bar, kind, level=0):
    v = lambda x: max(1, min(127, int(x + level)))
    for beat in (1, 2, 3, 4):
        kit.note(bar, beat, KICK, .5, v(58 if beat in (1, 3) else 44))
    kit.note(bar, 1.75, KICK, .25, v(24))
    kit.note(bar, 2, SNARE, .5, v(46))
    kit.note(bar, 4, SNARE, .5, v(50))
    for i in range(8):
        beat = 1 + i * .5
        if kind == 'b' and i == 7:
            kit.note(bar, beat, OPEN, .5, v(36))
            continue
        kit.note(bar, beat, HAT, .25, v(30 + (8 if i % 2 else 0) + (4 if i in (3, 7) else 0)))
    if kind == 'b':
        for beat in (1, 2, 3, 4):
            kit.note(bar, beat, RIDE, 1, v(24))
        kit.note(bar, 2, TAMB, .5, v(28))
        kit.note(bar, 4, TAMB, .5, v(30))
    if (bar - 1) % 8 == 0:
        kit.note(bar, 1, CRASH, 2, v(38))


def kit_fill(bar, level=0):
    v = lambda x: max(1, min(127, int(x + level)))
    kit.note(bar, 4, SNARE, .25, v(52))
    kit.note(bar, 4.25, SNARE, .25, v(42))
    kit.note(bar, 4.5, TOM_HI, .25, v(48))
    kit.note(bar, 4.75, TOM_MID, .25, v(54))


for bar in range(1, BARS + 1):
    kit_bar(bar, 'b' if 17 <= bar <= 24 else 'a', level=0 if not 17 <= bar <= 24 else -2)
    if bar in (8, 16, 24):
        kit_fill(bar)

# ------------------------------------------------------------------ keys: offbeat stabs that push
def comp_bar(bar, kind, level=0):
    symbol = PROG[bar - 1]
    tones = VOICE[symbol]
    v = lambda x: max(1, min(127, int(x + level)))
    if kind == 'b':
        hits = [(1, 1.5), (2.5, .5), (3.5, 1)]
    elif kind == 'a2':
        hits = [(1.5, .5), (2.5, .5), (3.5, .5), (4.5, .5)]
    else:
        hits = [(1.5, .5), (2.5, .5), (3.5, .5), (4.5, .5)]
    for beat, beats in hits:
        for j, pitch in enumerate(tones):
            keys.note(bar, beat, pitch, beats, v(50 + (4 if j == len(tones) - 1 else 0) + (3 if beat % 1 else 0)),
                      gate=.8 if beats < 1 else .95)


for bar in range(1, BARS + 1):
    comp_bar(bar, 'b' if 17 <= bar <= 24 else ('a2' if 9 <= bar <= 16 else 'a'))

# ------------------------------------------------------------------ marimba: the syncopated weave, faster
PAT_A = [(1, 0), (1.75, 1), (2.5, 2), (3.25, 1), (3.75, 3), (4.5, 2)]
PAT_B = [(1, 0), (1.5, 2), (2, 1), (2.5, 3), (3, 2), (3.5, 1), (4, 3), (4.5, 2)]


def marimba_bar(bar, kind, level=0):
    symbol = PROG[bar - 1]
    tones = sorted({48 + (pitch_of(p) - 48) % 12 for p in VOICE[symbol]})
    v = lambda x: max(1, min(127, int(x + level)))
    pattern = PAT_B if kind == 'b' else PAT_A
    for i, (beat, idx) in enumerate(pattern):
        marimba.note(bar, beat, tones[idx % len(tones)], .25,
                     v(54 + (5 if i % 2 == 0 else 0) + (3 if beat % 1 else 0)))


for bar in range(1, BARS + 1):
    marimba_bar(bar, 'b' if 17 <= bar <= 24 else 'a')

# ------------------------------------------------------------------ shaker: sixteenths, opening up
for bar in range(1, BARS + 1):
    steps = range(16) if bar > 8 else range(0, 16, 2)
    for step in steps:
        beat = 1 + step * .25
        vel = 26 + (9 if step % 4 == 0 else 0) + (5 if step % 2 else 0) + (4 if step in (6, 10, 14) else 0)
        shaker.note(bar, beat, 82, .2, vel)

# ------------------------------------------------------------------ the hook (vibraphone)
HOOK_A = {
    0: '1 G4 .5; 1.5 C5 .5; 2 E5 .5; 2.5 G5 .5; 3 A5 1; 4 G5 .5; 4.5 A5 .5',
    1: '1 G5 .5; 1.5 E5 .5; 2 C5 1; 3 A4 .5; 3.5 C5 .5; 4 E5 1',
    2: '1 F5 .5; 1.5 A5 .5; 2 C6 1; 3 A5 .5; 3.5 G5 .5; 4 F5 .5; 4.5 E5 .5',
    3: '1 G5 1; 2 F5 .5; 2.5 D5 .5; 3 E5 .5; 3.5 F5 .5; 4 G5 1',
    4: '1 C5 .5; 1.5 E5 .5; 2 G5 .5; 2.5 A5 .5; 3 C6 1; 4 B5 .5; 4.5 A5 .5',
    5: '1 G5 .5; 1.5 E5 .5; 2 D5 .5; 2.5 C5 .5; 3 A4 1; 4 C5 .5; 4.5 D5 .5',
    6: '1 F5 .5; 1.5 A5 .5; 2 D6 1; 3 C6 .5; 3.5 A5 .5; 4 F5 1',
    7: '1 G5 1; 2 B5 .5; 2.5 D6 .5; 3 B5 .5; 3.5 G5 .5',
}
HOOK_A2 = {**HOOK_A, 7: '1 B5 .5; 1.5 G5 .5; 2 D5 .5; 2.5 B4 .5; 3 E5 .5; 3.5 D5 .5; 4 C5 .5; 4.5 B4 .5'}
HOOK_TURN = {**HOOK_A, 7: '1 B5 .5; 1.5 A5 .5; 2 G5 .5; 2.5 D5 .5; 3 E5 .5; 3.5 D5 .5; 4 G4 1'}

line(lead, 1, HOOK_A, 78)
line(lead, 9, HOOK_A2, 78)
line(lead, 25, HOOK_TURN, 80)
line(lead, 17, {0: '4.5 C5 .5', 2: '4.5 E5 .5', 4: '4.5 A5 .5', 6: '4.5 G5 .5'}, 74)

# ------------------------------------------------------------------ the flute
FLUTE_B = {
    0: '1 A5 1; 2 C6 1; 3 A5 .5; 3.5 G5 .5; 4 F5 1',
    1: '1 G5 1; 2 B5 .5; 2.5 D6 .5; 3 B5 1; 4 G5 1',
    2: '1 E5 1; 2 G5 .5; 2.5 B5 .5; 3 G5 1; 4 E5 1',
    3: '1 A5 1.5; 2.5 G5 .5; 3 E5 1; 4 C5 1',
    4: '1 D5 1; 2 F5 .5; 2.5 A5 .5; 3 D6 1; 4 C6 1',
    5: '1 B5 1; 2 G5 .5; 2.5 B5 .5; 3 D6 1; 4 B5 1',
    6: '1 C6 1.5; 2.5 G5 .5; 3 E5 1; 4 G5 1',
    7: '1 F5 1; 2 G5 1; 3 A5 1; 4 B5 .5; 4.5 C6 .5',
}
FLUTE_ANSWERS_A = {0: '4.5 A5 .5', 4: '4.5 A5 .5', 7: '4.5 D5 .5'}
FLUTE_ANSWERS_A2 = {0: '4.5 A5 .5', 4: '4.5 C6 .5', 7: '4.5 E5 .5'}
FLUTE_ANSWERS_A3 = {**FLUTE_ANSWERS_A2, 7: '4.5 B5 .5'}
line(flute, 1, FLUTE_ANSWERS_A, 68)
flute.note(1, 1, 'C6', .5, 62, gate=.9)  # carries the instrument across the loop seam
line(flute, 9, FLUTE_ANSWERS_A2, 70)
line(flute, 17, FLUTE_B, 74)
line(flute, 25, FLUTE_ANSWERS_A3, 70)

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
song.project['brief'] = ('A timed-challenge Sprint loop for Market Hustle, in C major like the main street theme: '
                         '132 BPM, four-beat kit, driving eighth-note bass, offbeat keys and a syncopated marimba '
                         'under a rhythmic vibraphone hook answered by the flute. Warm and optimistic, not aggressive.')
song.project['style'] = {'primary': 'game/town', 'borrow': {'rhythm': 'latin/bossa-nova'}}
song.project['association'] = {
    'source': 'draw', 'seed': 2898802222,
    'words': ['sauna', 'fry', 'stingray', 'basket', 'hexagon', 'toolbox', 'zebra', 'shovel', 'barge', 'tennis', 'hydrant', 'papaya'],
    'whole': ('A street race through the market at noon: the sauna of the fry stall, a stingray flat on ice in a woven basket, '
              'a hexagon of light through the awnings, a toolbox open on a zebra-striped cloth, a shovel leaning on a barge of papaya, '
              'a tennis ball bouncing off a hydrant. Everything is quick, warm and friendly: the hustle is a game, not a fight.'),
    'gives': [
        {'level': 'form', 'what': 'a short course with a lap: two eight-bar straights, one climbing turn, and the last straight home', 'where': 'all 32 bars'},
        {'level': 'harmony', 'what': 'the main street chords, kept in C, with the suspended dominant turning every lap', 'where': 'bar 8, 16, 24, 32'},
        {'level': 'melody', 'what': 'the bouncing ball: a short rising call, a long answer, and quick rebounds off the beat', 'where': 'vibraphone hook'},
        {'level': 'rhythm', 'what': 'the race itself: a four-beat pulse, eighth-note bass and sixteenth shaker', 'where': 'kit, bass, shaker'},
        {'level': 'sounds', 'what': 'wood, metal and felt at speed: marimba, e-piano, vibraphone, flute, a tight kit', 'where': 'all parts'},
        {'level': 'mix', 'what': 'the same open room as the market, a touch brighter and tighter for the clock', 'where': 'all parts'},
    ]}
song.project['plan'] = {
    'identity': 'a market sprint: four-beat pulse, driving eighth bass, offbeat keys, syncopated marimba and a rhythmic vibraphone hook answered by the flute, in C like the main street',
    'high_point': {'section': 'a3', 'means': 'the hook returns at full energy with the flute on the cadence and the shaker in sixteenths'},
    'sections': [
        {'section': 'a1', 'sounds': ['kit', 'bass', 'keys', 'marimba', 'shaker', 'lead', 'flute'], 'leads': 'lead', 'answers': ['flute'], 'feel': 'grid', 'intensity': .55,
         'differs': 'the first lap: the hook on vibes, shaker in eighths'},
        {'section': 'a2', 'sounds': ['kit', 'bass', 'keys', 'marimba', 'shaker', 'lead', 'flute'], 'leads': 'lead', 'answers': ['flute'], 'feel': 'grid', 'intensity': .65,
         'differs': 'the hook again, its last bar resolving; the flute answers higher'},
        {'section': 'b', 'sounds': ['kit', 'bass', 'keys', 'marimba', 'shaker', 'flute', 'lead'], 'leads': 'flute', 'answers': ['lead'], 'feel': 'grid', 'intensity': .75,
         'differs': 'the climb: flute B line, walking bass, ride and tambourine'},
        {'section': 'a3', 'sounds': ['kit', 'bass', 'keys', 'marimba', 'shaker', 'lead', 'flute'], 'leads': 'lead', 'answers': ['flute'], 'feel': 'grid', 'intensity': .8,
         'differs': 'the hook home at full energy, the last bar turning back to bar 1'}],
}
song.project['loop'] = {'start_bar': 0}
song.project['mix'] = {'chain': 'bus', 'rules': 2, 'target_lufs': -14}

if (ROOT / 'decisions.md').is_file():
    song.decisions_from('decisions.md')
song.save(ROOT / 'song.json')
