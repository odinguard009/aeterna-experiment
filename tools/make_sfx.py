"""Effects made for this project (v0.286.0, owner review 2026-12-28: the card and core sounds crackled).
Every sound is built from three soft parts, so nothing clicks or rattles: swish (filtered air), thump (a falling low tone), ting (a clear bell tone).
Usage: python3 tools/make_sfx.py [name ...]   (needs numpy and an ffmpeg with libmp3lame: env FFMPEG). Then raise SND_VER in apps/web/src/13va-audio.js."""
import os, subprocess, sys
import numpy as np
R, OUT = 44100, 'apps/web/audio/'
FF = os.environ.get('FFMPEG', 'ffmpeg')
rng = np.random.default_rng(7)
T = lambda d: np.arange(int(R * d)) / R

def band(x, lo, hi):
    """a gentle band filter (Gaussian on a log scale), so there is no ringing"""
    f = np.fft.rfftfreq(len(x), 1 / R) + 1e-9; c = np.sqrt(lo * hi); w = np.log(hi / lo) / 2
    return np.fft.irfft(np.fft.rfft(x) * np.exp(-.5 * (np.log(f / c) / w) ** 2), len(x))
def swish(d, f0, f1, v=1, at=.4):
    """air that glides from f0 to f1, loudest at the share `at`"""
    t = T(d); n = rng.standard_normal(len(t)); a, b = band(n, f0 * .7, f0 * 1.5), band(n, f1 * .7, f1 * 1.5); k = t / d
    y = a / a.std() * (1 - k) + b / b.std() * k
    e = np.where(k < at, np.sin(k / at * np.pi / 2) ** 2, np.cos((k - at) / (1 - at) * np.pi / 2) ** 2); return y * e * .22 * v
def thump(d, f, v=1, drop=.45):
    t = T(d); ph = 2 * np.pi * np.cumsum(f * (drop + (1 - drop) * np.exp(-t * 22))) / R
    return np.sin(ph) * np.exp(-t * 5.5 / d) * np.minimum(1, t / .004) * v
def ting(d, f, v=1, parts=((1, 1), (2.01, .35), (3.02, .14))):
    t = T(d); return sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t * (4.5 + 2.2 * m) / d) for m, a in parts) * np.minimum(1, t / .006) * v * .6
def chord(d, notes, gap, v=1): return mix(*[(i * gap, ting(d, f, v)) for i, f in enumerate(notes)])
def crackfree(d, v=1): return swish(d, 420, 190, v, .12)        # debris as soft air instead of single clicks
def mix(*L):
    y = np.zeros(max(int(a * R) + len(x) for a, x in L))
    for a, x in L: y[int(a * R):int(a * R) + len(x)] += x
    return y
def room(y, d=.5, wet=.22):
    """a short soft room: the tail that makes a hit sound placed instead of cut off"""
    t = T(d); h = band(rng.standard_normal(len(t)), 250, 3200) * np.exp(-t * 7 / d) * np.minimum(1, t / .012); h /= np.sqrt((h ** 2).sum()); n = len(y) + len(h)
    w = np.fft.irfft(np.fft.rfft(y, n) * np.fft.rfft(h, n), n); w[:len(y)] += y / max(wet, .01); return w * wet
S = lambda pk, y: (pk, y)
hit = lambda *L: room(mix(*L), .7, .28)
# name: (peak level, sound). The most frequent ones are the quietest.
SFX = {
 'turncard': lambda: S(.16, swish(.2, 900, 1500, 1, .45)),
 'core': lambda: S(.22, mix((0, ting(.32, 1318, .8)), (0, swish(.12, 2400, 3200, .25)))),
 'soul': lambda: S(.34, room(chord(.8, [880, 1318, 1760], .06), .6, .3)),
 'card': lambda: S(.34, mix((0, swish(.16, 1100, 700, .9, .5)), (.09, thump(.2, 150, .8)))),
 'draw': lambda: S(.28, swish(.24, 800, 1900, 1, .55)),
 'drop': lambda: S(.22, mix((0, swish(.1, 900, 600, .5)), (.05, thump(.16, 160, .7)))),
 'reveal': lambda: S(.34, mix((0, swish(.34, 600, 1700, 1, .6)), (.2, ting(.5, 988, .35)))),
 'step': lambda: S(.16, ting(.12, 740, .8, ((1, 1), (2, .2)))),
 'summon': lambda: S(.6, hit((0, swish(.22, 500, 1500, .7, .8)), (.17, thump(.45, 118, 1.1)), (.17, swish(.3, 700, 260, .7, .06)))),
 'tier1': lambda: S(.42, mix((0, swish(.18, 1000, 600, .8, .6)), (.12, thump(.25, 135, .9)))),
 'tier2': lambda: S(.48, hit((0, swish(.18, 1000, 600, .8, .6)), (.12, thump(.3, 125, .9)), (.14, ting(.5, 1175, .35)))),
 'tier3': lambda: S(.55, hit((0, swish(.24, 500, 1500, .9, .75)), (.18, thump(.4, 112, 1)), (.2, chord(.6, [880, 1318], .05, .4)))),
 'tier4': lambda: S(.64, hit((0, swish(.32, 380, 1500, 1, .8)), (.26, thump(.55, 96, 1.2)), (.26, swish(.4, 900, 240, .9, .05)), (.3, chord(.8, [659, 988, 1318], .06, .4)))),
 'tier5': lambda: S(.76, hit((0, swish(.42, 260, 1700, 1.1, .85)), (.36, thump(.8, 82, 1.5)), (.36, swish(.6, 1100, 200, 1.1, .04)), (.42, chord(1.1, [523, 784, 1046, 1568], .07, .45)))),
 'tier6': lambda: S(.8, hit((0, swish(.5, 220, 2000, 1.2, .88)), (.44, thump(1, 74, 1.7)), (.44, swish(.8, 1300, 180, 1.2, .04)), (.5, chord(1.4, [440, 660, 880, 1318, 1760], .08, .5)))),
 'nexus': lambda: S(.6, hit((0, swish(.3, 200, 420, .9, .7)), (.2, thump(.7, 78, 1.4)), (.22, crackfree(.5, .8)))),
 'brave': lambda: S(.5, hit((0, swish(.2, 700, 2000, .8, .8)), (.16, thump(.3, 140, .8)), (.17, ting(.6, 1046, .5, ((1, 1), (1.5, .6), (2.76, .3)))))),
 'lock': lambda: S(.5, hit((0, swish(.2, 700, 2000, .8, .8)), (.17, thump(.3, 128, 1)), (.18, ting(.7, 932, .5, ((1, 1), (1.5, .6), (2.76, .3)))))),
 'attack': lambda: S(.5, mix((0, swish(.4, 420, 1900, 1, .7)), (.05, thump(.35, 105, .4)))),
 'block': lambda: S(.55, hit((0, swish(.12, 900, 1500, .5)), (.05, thump(.3, 150, .9)), (.06, ting(.8, 620, .55, ((1, 1), (1.52, .55), (2.4, .3)))))),
 'hit': lambda: S(.75, hit((0, thump(.4, 125, 1.4)), (0, swish(.24, 1700, 380, 1.2, .05)))),
 'destroy': lambda: S(.7, hit((0, thump(.6, 98, 1.3)), (0, swish(.5, 1500, 220, 1.3, .05)), (.05, crackfree(.5, .6)))),
 'go-rock': lambda: S(.5, mix((0, swish(.5, 170, 420, 1.2, .75)), (.05, thump(.5, 70, .7)))),
 'go-fire': lambda: S(.55, mix((0, swish(.62, 320, 900, 1.3, .6)), (.04, swish(.5, 900, 1500, .45, .65)))),
 'go-bloom': lambda: S(.42, mix((0, swish(.4, 700, 1500, .8, .6)), (.12, chord(.4, [1175, 1568, 1976], .06, .3)))),
 'hit-stone': lambda: S(.8, hit((0, thump(.7, 88, 1.7)), (0, swish(.4, 800, 200, 1.3, .05)), (.06, crackfree(.55, .9)))),
 'hit-metal': lambda: S(.72, hit((0, thump(.35, 150, 1.1)), (0, swish(.14, 2600, 1200, .8, .06)), (0, ting(.9, 880, .6, ((1, 1), (1.52, .7), (2.43, .5), (3.7, .25)))))),
 'hit-glass': lambda: S(.55, hit((0, thump(.25, 165, .8)), (0, chord(.7, [2093, 1760, 2637, 1397], .035, .45)), (0, swish(.25, 3000, 1500, .5, .06)))),
 'hit-body': lambda: S(.8, hit((0, thump(.4, 115, 1.6)), (0, swish(.2, 1300, 350, 1.2, .05)))),
 'hit-burning': lambda: S(.8, hit((0, thump(.7, 90, 1.5)), (0, swish(.8, 1100, 220, 1.6, .07)))),
 'hit-shield': lambda: S(.62, hit((0, thump(.3, 170, 1)), (0, ting(1, 587, .7, ((1, 1), (1.5, .6), (2.02, .4), (2.9, .2)))), (0, swish(.16, 1800, 900, .5, .06)))),
 'hit-guard': lambda: S(.5, hit((0, thump(.25, 190, .6)), (.01, chord(.8, [784, 1175, 1568], .03, .5)))),
 'hit-break': lambda: S(.76, hit((0, thump(.5, 105, 1.5)), (0, swish(.4, 2200, 420, 1.2, .05)), (.02, chord(.6, [1976, 1480, 1175, 988], .045, .4)))),
 'in-rebirth': lambda: S(.55, hit((0, swish(.35, 600, 1800, .9, .6)), (.25, chord(.9, [659, 988, 1318], .08, .5)))),
 'in-deck': lambda: S(.4, mix((0, swish(.32, 700, 1800, .9, .7)), (.27, thump(.2, 145, .8)))),
 'in-mirage': lambda: S(.42, room(chord(.9, [1318, 1175, 988, 1318], .1, .5), .7, .35)),
 'in-apart': lambda: S(.42, mix((0, swish(.24, 1700, 800, .9, .3)), (.02, ting(.4, 740, .4)))),
 'in-removed': lambda: S(.48, hit((0, swish(.5, 300, 1500, 1, .75)), (.35, thump(.35, 95, .8)))),
 'in-trash': lambda: S(.5, hit((0, swish(.6, 180, 520, 1.2, .7)), (.4, thump(.4, 84, 1)))),
 'in-free': lambda: S(.42, mix((0, swish(.3, 600, 1500, .7, .7)), (.18, ting(.5, 1046, .5)))),
 'shield-red': lambda: S(.5, hit((0, swish(.34, 260, 900, 1.2, .6)), (.2, thump(.35, 120, .8)))),
 'shield-purple': lambda: S(.46, hit((0, swish(.4, 900, 300, 1, .5)), (.1, chord(.6, [330, 392, 494], .05, .45)))),
 'shield-green': lambda: S(.46, hit((0, swish(.2, 900, 1700, .8, .7)), (.17, thump(.22, 190, .8)), (.18, ting(.4, 880, .35)))),
 'shield-white': lambda: S(.48, hit((0, chord(.5, [1760, 2093, 2637], .06, .4)), (.2, thump(.25, 175, .8)), (0, swish(.24, 1400, 2800, .5, .7)))),
 'shield-yellow': lambda: S(.48, room(chord(.9, [784, 988, 1175, 1568], .055, .6), .7, .3)),
 'shield-blue': lambda: S(.56, hit((0, swish(.34, 160, 380, 1.2, .7)), (.26, thump(.5, 84, 1.4)))),
 'shield-none': lambda: S(.48, hit((0, swish(.18, 900, 1800, .6, .7)), (.14, ting(.9, 523, .7, ((1, 1), (1.5, .6), (2.4, .35)))), (.14, thump(.25, 160, .7)))),
 'page': lambda: S(.2, swish(.2, 700, 1500, 1, .5)),
 'pageback': lambda: S(.2, swish(.2, 1500, 700, 1, .4)),
 'open': lambda: S(.2, mix((0, swish(.14, 900, 1500, .7, .5)), (.04, ting(.18, 988, .35)))),
 'close': lambda: S(.18, mix((0, swish(.14, 1400, 800, .7, .4)), (.02, ting(.14, 740, .3)))),
 'out-trash': lambda: S(.34, mix((0, swish(.3, 900, 350, .9, .3)), (.18, thump(.2, 120, .5)))),
 'out-deck': lambda: S(.32, swish(.34, 1500, 700, 1, .4)),
 'out-hand': lambda: S(.32, swish(.3, 700, 1700, 1, .6)),
}
def save(n):
    pk, y = SFX[n](); y = band(y, 60, 16000) if n not in ('nexus', 'tier5', 'tier6') else y
    y = np.concatenate([np.zeros(int(.012 * R)), y]); k = int(.03 * R); y[-k:] *= np.cos(np.linspace(0, np.pi / 2, k)) ** 2; y = np.tanh(y / np.abs(y).max() * 1.15) / np.tanh(1.15) * pk
    subprocess.run([FF, '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(R), '-ac', '1', '-i', '-', '-af', 'apad=whole_dur=0.3', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '80k', OUT + n + '.mp3'], input=y.astype(np.float32).tobytes(), check=True)
if __name__ == '__main__':
    for n in sys.argv[1:] or SFX: save(n)
    p = OUT + 'CREDITS.md'; L = [l for l in open(p, encoding='utf8').read().rstrip('\n').split('\n') if not (l.startswith('| ') and l[2:].split(' |')[0] in SFX)]
    open(p, 'w', encoding='utf8', newline='\n').write('\n'.join(L + [f'| {n} | made for this project, `tools/make_sfx.py` | CC0 |' for n in SFX]) + '\n')
