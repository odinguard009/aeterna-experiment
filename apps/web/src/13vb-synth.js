/* ---------------------------------------------------------------------
   AETERNA SOUND LAB (v0.275.0, owner 2026-12-25): every track and every effect is composed for Aeterna and computed on the device, no audio files.
   sndLab(rate) is self-contained (it also runs inside a Worker from its own source text, 13va-audio.js) and works on plain arrays, so node can test it.
   lab.track(name) -> { L, R, rate, loop }: lobby, battle, drive (the extra layer of battle when Life is low), climax, rival, win, lose.
   lab.fx(name) -> { L, R, rate }: one effect of FX. Deterministic: the noise has its own seed.
   Notes: "F#5-3" = pitch and length in eighths (no number = 1), "r" = rest. Chords: one word per bar, "C/D" = half a bar each.
   --------------------------------------------------------------------- */
function sndLab(SR) {
  let sd = 20261225;
  const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 2147483648 - 1; };
  const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, TAU = Math.PI * 2, hz = m => 440 * 2 ** ((m - 69) / 12);
  const acc = s => (s === '#' ? 1 : s === 'b' ? -1 : 0);
  const notes = s => s.trim().split(/\s+/).map(x => { const m = /^(?:r|([A-G])([#b]?)(\d))(?:-(\d+))?$/.exec(x); if (!m) throw new Error('note ' + x); return { m: m[1] ? PC[m[1]] + acc(m[2]) + 12 * (Number(m[3]) + 1) : 0, n: Number(m[4] || 1) }; });
  const chord = s => { const m = /^([A-G])([#b]?)(m|o)?$/.exec(s); if (!m) throw new Error('chord ' + s); const r = (PC[m[1]] + acc(m[2]) + 12) % 12; return { r, t: [r, r + (m[3] ? 3 : 4), r + (m[3] === 'o' ? 6 : 7)] }; };
  const mix = sec => { const n = Math.ceil(sec * SR), z = () => new Float32Array(n); return { n, L: z(), R: z(), S: z(), gL: z(), gR: z(), ld: z(), ch: z() }; };

  /* wave tables: one per octave, with only the harmonics that fit under half the rate (no aliasing) */
  const TB = {}, TN = 2048;
  function table(w, h) {
    const max = w === 'sin' ? 1 : Math.max(1, Math.floor(SR * .46 / h)), oct = w === 'sin' ? 0 : Math.min(9, Math.floor(Math.log2(max))), key = w + oct; if (TB[key]) return TB[key];
    const x = TB[key] = new Float32Array(TN + 1), top = 2 ** oct;
    for (let k = 1; k <= top; k++) { const a = w === 'sin' ? 1 : w === 'tri' ? (k & 1 ? 8 / Math.PI ** 2 / k / k : 0) : w === 'sq' ? (k & 1 ? 3 / Math.PI / k : 0) : 2 / Math.PI / k; if (a) for (let i = 0; i <= TN; i++) x[i] += a * Math.sin(TAU * (k * i % TN) / TN); }
    return x;
  }
  /** one voice: detuned oscillators -> low-pass with its own envelope -> amplitude envelope -> a bus (or stereo) */
  function tone(M, o) {
    const i0 = Math.max(0, Math.round(o.t * SR)), A = o.A || .003, D = o.D || .1, S = o.S == null ? 1 : o.S, R = o.R || .05, N = Math.round((o.d + R) * SR), det = o.det || [0], k = det.length, ph = new Float64Array(k), inc = new Float64Array(k);
    for (let j = 0; j < k; j++) { inc[j] = hz(o.m + det[j] / 100) / SR; ph[j] = Math.abs(rnd()); }
    const tb = table(o.w || 'saw', hz(o.m) * 2 ** (Math.max(0, o.rise || 0) / 12)), pan = o.pan || 0, gl = Math.cos((pan + 1) * Math.PI / 4), gr = Math.sin((pan + 1) * Math.PI / 4), snd = o.send || 0, amp = o.a / Math.sqrt(k), bus = o.bus && M[o.bus], q = o.q || .9;
    const c0 = o.cut || 9000, c1 = o.cut2 || c0, ct = o.ct || .2; let g = 0, l1 = 0, b1 = 0, l2 = 0, b2 = 0, bend = 1, dc = 1;
    const kd = Math.exp(-1 / D / SR), nA = Math.ceil(A * SR), nD = Math.round(o.d * SR), pure = o.w === 'sin' && !o.cut, mv = o.vib || o.slide || o.rise;
    for (let i = 0; i < N; i++) {
      const p = i0 + i; if (p >= M.n) break; const t = i / SR;
      if (!(i & 15)) {
        if (S === 0 && dc < 1e-4) break;      // it has died away
        if (!pure) g = Math.min(.98, 2 * Math.sin(Math.PI * Math.min(SR * .22, c1 + (c0 - c1) * Math.exp(-t / ct)) / SR));
        if (mv) bend = (o.vib && t > .18 ? 1 + o.vib * Math.min(1, (t - .18) * 4) * Math.sin(TAU * 5.6 * t) : 1) * (o.slide ? 2 ** (o.slide * Math.exp(-t / (o.st || .05)) / 12) : 1) * (o.rise ? 2 ** (o.rise * t / o.d / 12) : 1);
      }
      let e; if (i < nA) e = t / A; else { if (i < nD) dc *= kd; e = S + (1 - S) * dc; if (i >= nD) e *= Math.max(0, 1 - (t - o.d) / R); }
      let x = 0, y = 0;
      for (let j = 0; j < k; j++) {
        let f = ph[j] + inc[j] * bend; if (f >= 1) f -= Math.floor(f); ph[j] = f; f *= TN; const n = f | 0, v = tb[n] + (tb[n + 1] - tb[n]) * (f - n);
        if (j & 1) y += v; else x += v;
      }
      if (!o.wide) { x += y; y = x; }
      let h; if (!pure) { h = x - l1 - q * b1; b1 += g * h; l1 += g * b1; x = l1; }
      if (pure) { if (!o.wide) y = x; } else if (o.wide) { h = y - l2 - q * b2; b2 += g * h; l2 += g * b2; y = l2; } else y = x;
      const v = e * amp;
      if (bus) bus[p] += x * v; else { M.L[p] += x * v * gl * 1.4; M.R[p] += y * v * gr * 1.4; M.S[p] += (x + y) * .5 * v * snd; }
    }
  }
  /** filtered noise: kind lp / bp / hp, the cutoff glides from c0 to c1 */
  function hiss(M, o) {
    const i0 = Math.max(0, Math.round(o.t * SR)), A = o.A || .001, N = Math.round(o.d * SR), pan = o.pan || 0, gl = Math.cos((pan + 1) * Math.PI / 4) * 1.4, gr = Math.sin((pan + 1) * Math.PI / 4) * 1.4, q = 1 / (o.q || 1); let l = 0, b = 0, g = 0, dc = 1; const kd = Math.exp(-1 / (o.D || o.d / 4) / SR);
    for (let i = 0; i < N; i++) {
      const p = i0 + i; if (p >= M.n) break; const t = i / SR, u = i / N;
      if (!(i & 15)) g = Math.min(.95, 2 * Math.sin(Math.PI * Math.min(SR * .2, o.c0 * ((o.c1 || o.c0) / o.c0) ** u) / SR));
      const h = rnd() - l - q * b; b += g * h; l += g * b;
      const v = (o.k === 'lp' ? l : o.k === 'hp' ? h : b * q) * o.a * (t < A ? t / A : o.sus ? Math.max(0, 1 - (t - A) / (o.d - A)) : (dc *= kd));
      M.L[p] += v * gl; M.R[p] += v * gr; M.S[p] += v * (o.send || 0);
    }
  }
  /* ---- drums: each is computed once and then stamped into the mix ---- */
  const KIT = {}, one = (sec, f) => { const M = mix(sec); f(M); return M; };
  const DR = {
    kick: M => { tone(M, { t: 0, d: .26, m: 31, a: 1.1, w: 'sin', slide: 34, st: .022, D: .11, S: 0, R: .02 }); hiss(M, { t: 0, d: .02, a: .5, k: 'bp', c0: 3400, D: .004 }); },
    snare: M => { tone(M, { t: 0, d: .12, m: 55, a: .55, w: 'tri', slide: 7, D: .05, S: 0 }); hiss(M, { t: 0, d: .24, a: .5, k: 'hp', c0: 1500, D: .065, send: .35 }); hiss(M, { t: 0, d: .1, a: .5, k: 'bp', c0: 2300, D: .03 }); },
    hat: M => hiss(M, { t: 0, d: .06, a: .3, k: 'hp', c0: 6200, D: .016 }),
    open: M => hiss(M, { t: 0, d: .3, a: .24, k: 'hp', c0: 5600, D: .09 }),
    crash: M => { hiss(M, { t: 0, d: 2.2, a: .42, k: 'hp', c0: 4200, D: .55, send: .3 }); hiss(M, { t: 0, d: 1.2, a: .22, k: 'bp', c0: 3100, q: 3, D: .3 }); },
    tom1: M => tone(M, { t: 0, d: .3, m: 50, a: .8, w: 'sin', slide: 10, st: .04, D: .1, S: 0, send: .3 }),
    tom2: M => tone(M, { t: 0, d: .34, m: 43, a: .9, w: 'sin', slide: 10, st: .04, D: .12, S: 0, send: .3 }),
    taiko: M => { tone(M, { t: 0, d: .7, m: 34, a: 1, w: 'sin', slide: 12, st: .035, D: .2, S: 0, send: .5 }); hiss(M, { t: 0, d: .16, a: .55, k: 'lp', c0: 900, D: .04, send: .4 }); },
    clap: M => { for (const x of [0, .012, .024]) hiss(M, { t: x, d: .14, a: .3, k: 'bp', c0: 1700, q: 1.4, D: x > .02 ? .05 : .008, send: .4 }); }
  };
  function hit(M, name, t, v = 1, pan = 0) {
    const s = KIT[name] || (KIT[name] = one(name === 'crash' ? 2.3 : .9, DR[name])), i0 = Math.max(0, Math.round(t * SR)), l = v * (1 - Math.max(0, pan)), r = v * (1 + Math.min(0, pan));
    for (let i = 0, n = Math.min(s.n, M.n - i0); i < n; i++) { M.L[i0 + i] += s.L[i] * l; M.R[i0 + i] += s.R[i] * r; M.S[i0 + i] += s.S[i] * v; }
  }
  /* ---- busses: guitar amplifier, lead with echo, choir vowels, hall, final limiter ---- */
  const biquad = (x, type, f, q, db) => {
    const w = TAU * f / SR, c = Math.cos(w), al = Math.sin(w) / (2 * q), A = 10 ** ((db || 0) / 40); let b0, b1, b2, a0, a1, a2;
    if (type === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; } else if (type === 'hp') { b1 = -1 - c; b0 = b2 = -b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; }
    else if (type === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al; } else { b0 = 1 + al * A; b1 = a1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a2 = 1 - al / A; }
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0; b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0;
    for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; } return x;
  };
  const used = x => { for (let i = 0; i < x.length; i += 7) if (x[i]) return true; return false; };
  function amp(x, drive, top) { biquad(x, 'hp', 95, .7); biquad(x, 'pk', 850, .8, 5); let p = 0; for (let i = 0; i < x.length; i++) { const v = Math.tanh(x[i] * drive + .12) - .119; x[i] = v; p = v; } biquad(x, 'pk', 420, 1, -3); biquad(x, 'pk', 2300, .9, 4); biquad(x, 'lp', top, .75); biquad(x, 'lp', top * 1.15, .7); biquad(x, 'hp', 80, .7); return p; }
  function hall(M, sec, wet) {
    const len = [1031, 1327, 1523, 1801, 2053, 2311, 2707, 3001].map(v => Math.round(v * SR / 32000)), D = len.map(v => new Float32Array(v)), pos = len.map(() => 0), lp = new Float64Array(8), fb = len.map(v => 10 ** (-3 * v / SR / sec)), pre = Math.round(.018 * SR), v = new Float64Array(8);
    for (let i = 0; i < M.n; i++) {
      const x = i >= pre ? M.S[i - pre] : 0; let s = 0;
      for (let j = 0; j < 8; j++) { const y = D[j][pos[j]]; lp[j] += .42 * (y - lp[j]); v[j] = lp[j] * fb[j]; s += v[j]; }
      s *= .25; for (let j = 0; j < 8; j++) { D[j][pos[j]] = x * .5 + v[j] - s; if (++pos[j] >= len[j]) pos[j] = 0; }
      M.L[i] += (v[0] + v[2] - v[4] + v[6]) * wet; M.R[i] += (v[1] - v[3] + v[5] + v[7]) * wet;
    }
  }
  /** all busses to stereo, the tail folded over the start (loop), then glue compression, a soft limiter and one loudness for every track */
  function finish(M, o) {
    if (used(M.gL)) { amp(M.gL, 7, 4300); amp(M.gR, 7, 4300); const g = o.gtr || .2; for (let i = 0; i < M.n; i++) { const l = M.gL[i], r = M.gR[i]; M.L[i] += (l - r * .1) * g; M.R[i] += (r - l * .1) * g; M.S[i] += (l + r) * g * .1; } }
    if (used(M.ld)) {
      amp(M.ld, 3.2, 5200); const e = Math.round((o.echo || .27) * SR), g = o.lead || .3;
      for (let i = 0; i < M.n; i++) { const a = i >= e ? M.ld[i - e] : 0, b = i >= 2 * e ? M.ld[i - 2 * e] : 0, v = M.ld[i]; M.L[i] += (v + a * .3) * g; M.R[i] += (v + b * .24) * g; M.S[i] += v * g * .45; }
    }
    if (used(M.ch)) {
      const f = [[720, 5, 1], [1120, 6, .7], [2650, 7, .3]].map(([c, q, a]) => { const x = biquad(M.ch.slice(), 'bp', c, q); for (let i = 0; i < x.length; i++) x[i] *= a; return x; }), dl = Math.round(.013 * SR);
      for (let i = 0; i < M.n; i++) { const v = (f[0][i] + f[1][i] + f[2][i]) * 1.6, w = i >= dl ? (f[0][i - dl] + f[1][i - dl] + f[2][i - dl]) * 1.6 : 0; M.L[i] += v; M.R[i] += w; M.S[i] += v * .8; }
    }
    hall(M, o.hall || 1.7, o.wet || .5); 
    let L = M.L, R = M.R;
    for (const x of [L, R]) { biquad(x, 'hp', 42, .8); if (!o.fx) { biquad(x, 'pk', 55, .8, -4); biquad(x, 'pk', 3200, .6, o.air == null ? 2.5 : o.air); } }      // before the fold, so the filters have no edge at the seam
    if (o.loop) { const n = Math.round(o.loop * SR); for (let i = n; i < M.n; i++) { L[i - n] += L[i]; R[i - n] += R[i]; } L = L.slice(0, n); R = R.slice(0, n); }
    const N = L.length; let e = 0; for (let i = 0; i < N; i++) e += L[i] * L[i] + R[i] * R[i];
    if (!o.fx) {
      const k = .2 / Math.sqrt(e / N / 2 + 1e-12); let env = .25;
      for (let pass = o.loop ? 0 : 1; pass < 2; pass++) for (let i = pass ? 0 : Math.max(0, N - SR); i < N; i++) {
        const l = L[i] * k, r = R[i] * k, a = Math.max(Math.abs(l), Math.abs(r)); env += (a - env) * (a > env ? .012 : .00022); const g = env > .3 ? (.3 / env) ** .45 : 1;
        if (pass) { L[i] = Math.tanh(l * g * 1.25) * .9; R[i] = Math.tanh(r * g * 1.25) * .9; }
      }
    } else { let p = 0; for (let i = 0; i < N; i++) p = Math.max(p, Math.abs(L[i]), Math.abs(R[i])); const k = 1.5 / (p || 1), f = Math.min(N, Math.round(.03 * SR)); for (let i = 0; i < N; i++) { const z = Math.min(1, (N - i) / f) * (o.g || 1); L[i] = Math.tanh(L[i] * k) * z; R[i] = Math.tanh(R[i] * k) * z; } }
    return { L, R, rate: SR, loop: !!o.loop };
  }

  /* ---- instruments ---- */
  const strings = (M, t, d, m, a, short) => tone(M, { t, d, m, a, det: [-11, 9, -4, 14, 2, -7], wide: true, cut: short ? 4200 : 3300, A: short ? .012 : .09, D: short ? .1 : .5, S: short ? .25 : .85, R: short ? .06 : .22, send: .5 });
  const brass = (M, t, d, m, a, pan) => tone(M, { t, d, m, a, det: [-6, 5, 0], cut: 3800, cut2: 1500, ct: .16, A: .022, D: .25, S: .75, R: .09, pan, send: .4, slide: -.5, st: .03 });
  const choir = (M, t, d, m, a) => tone(M, { t, d, m, a, det: [-13, 8, 15, -5, 1], cut: 5200, A: .09, S: 1, R: .25, vib: .004, bus: 'ch' });
  const bass = (M, t, d, m, a) => { tone(M, { t, d, m, a: a * .75, w: 'sin', D: .3, S: .7, R: .03 }); tone(M, { t, d, m, a: a * .5, det: [0, 6], cut: 1500, cut2: 480, ct: .07, D: .2, S: .7, R: .03 }); };
  const piano = (M, t, d, m, a, pan) => { for (let k = 1; k < 6; k++) if (hz(m) * k < SR * .4) tone(M, { t, d: d * (1.1 - k * .1), m: m + 12 * Math.log2(k * (1 + .0004 * k * k)), a: a * [0, 1, .5, .28, .16, .08][k], w: 'sin', D: 1.1 / k * 2 ** ((60 - m) / 18), S: 0, R: .16, pan, send: .35 }); hiss(M, { t, d: .02, a: a * .25, k: 'bp', c0: 2400, D: .005, pan }); };
  const bell = (M, t, m, a, D = .6, pan = 0) => { for (const [r, g] of [[0, 1], [12, .5], [19.02, .3], [27.9, .22], [34.4, .1]]) if (hz(m + r) < SR * .42) tone(M, { t, d: D * 2.4, m: m + r, a: a * g, w: 'sin', D: D * (1 - r / 60), S: 0, R: .05, pan, send: .5 }); };
  const lead = (M, t, d, m, a) => tone(M, { t, d: d * .96, m, a, det: [-3, 4], cut: 3600, cut2: 2500, A: .006, D: .3, S: .85, R: .05, vib: .006, bus: 'ld', slide: -1, st: .018 });
  function chug(M, t, d, r, a, open) {      // power chord on both guitars: root, fifth, octave; muted = short and dark
    const m = r + 36 < 38 ? r + 48 : r + 36;
    for (const [bus, off, dt] of [['gL', 0, -5], ['gR', .007, 6]]) for (const [iv, g] of [[0, 1], [7, .8], [12, .6]]) tone(M, open ? { t: t + off, d, m: m + iv, a: a * g * .5, det: [dt], cut: 5000, A: .002, D: .6, S: .6, R: .03, bus } : { t: t + off, d: .055, m: m + iv, a: a * g * .42, det: [dt], cut: 1500, cut2: 500, ct: .025, D: .045, S: .1, R: .025, bus });
  }
  const near = (pc, c) => { let m = pc + 12 * Math.round((c - pc) / 12); return m; };

  /* ---- scores: original themes ---- */
  const GT = { A: 'O.mmO.mmO.mO..O.', B: 'O..mm.O..mm.O.mm', C: 'O...............', D: 'O.mmmmO.mmmmO.O.' }, BS = { A: 'x.xxx.xxx.xx..x.', B: 'x.x.x.x.x.x.x.x.', C: 'x.........x.....', D: 'x.xxxxx.xxxxx.x.' };
  const KD = { A: 'x..xx.x.x..x..x.', B: 'x.xx..x.x.xx..x.', C: 'x......x..x.....', D: 'x.xxxxx.xxxxx.x.' }, SN = { A: '....x.......x...', B: '....x..x....x...', C: '........x.......', D: '....x.......x...' };
  const SCORE = {
    battle: { bpm: 164, scale: 'E F# G A B C D', sec: 'AAAAAAAA BBBBBBBB BBBBBBBB CCCCCCCC', chords: 'Em Em C D Em Em C/D B  C D Bm Em C D Em B  C D B Em Am D C/D Em  Am Em F C Am Em F#o B', twin: [16, 24],
      mel: 'E5-3 D5 E5 G5-3  F#5 E5 D5-2 B4-4  C5-3 B4 C5 E5-3  D5 E5 F#5-2 A5-4  G5-3 F#5 G5 B5-3  A5 G5 F#5-2 E5-4  E5 D5 C5 E5 F#5 E5 D5 F#5  D#5-2 F#5-2 B5-4 ' +
        'G5-3 F#5-3 E5-2  F#5-3 E5-3 D5-2  B4 D5 F#5-2 B5-4  A5 G5 F#5 G5-5  E5 G5 B5-2 C6-2 B5-2  A5-3 F#5-3 A5-2  B5-6 A5 G5  F#5-2 D#5-2 F#5-4 ' +
        'G5-3 F#5-3 E5-2  F#5-3 E5-3 D5-2  D#5 F#5 B5-2 D#6-4  E6-3 D6 B5-4  C6-3 B5-3 A5-2  B5-3 A5-3 F#5-2  G5-2 E5-2 A5-2 F#5-2  E5-8 ' +
        'A4-4 C5-4  B4-6 G4-2  A4-4 C5-2 F5-2  E5-8  C5-4 E5-4  G5-6 F#5-2  A5-4 C6-4  B5-2 A5 F#5 D#5-2 B4-2' },
    climax: { bpm: 178, scale: 'G A Bb C D Eb F', choir: 1, sec: 'BBBBBBBB BBBBBBBB DDDDDDDD CCCCCCCC', chords: 'Eb F Dm Gm Eb F Gm D  Eb F D Gm Cm F Eb/F Gm  Gm Gm Eb F Gm Gm Ab F  Cm Gm Ab Eb Cm D Eb/F D', twin: [8, 16],
      mel: 'Bb5-3 A5 Bb5-2 C6-2  C6-3 A5 F5-4  A5-3 G5 A5-2 D6-2  Bb5-4 G5-2 A5-2  Bb5-3 C6 D6-2 Eb6-2  D6-3 C6 A5-2 C6-2  D6-8  D6-2 C6-2 A5-2 F#5-2 ' +
        'G5-3 Bb5 Eb6-4  D6-2 C6-2 A5-4  F#5 A5 C6-2 D6-4  Bb5-3 A5 G5-4  Eb6-3 D6 C6-2 Bb5-2  C6-3 Bb5 A5-2 F5-2  G5-2 Bb5-2 A5-2 C6-2  G5-8 ' +
        'r-4 D5 G5 Bb5 A5  G5-3 D5-5  r-4 Eb5 G5 Bb5 C6  A5-3 F5-5  r-4 D5 G5 Bb5 D6  C6-3 Bb5-5  C6-3 Bb5 Ab5-2 Eb5-2  F5-2 A5-2 C6-4 ' +
        'Eb5-4 G5-4  D5-6 Bb4-2  C5-4 Eb5-2 Ab5-2  G5-8  C6-4 Eb6-4  D6-6 C6-2  Bb5-2 G5-2 C6-2 A5-2  F#5-2 A5-2 C6-2 D6-2' },
    rival: { bpm: 168, scale: 'D E F G A Bb C#', choir: 1, organ: 1, sec: 'DDDDDDDD BBBBBBBB BBBBBBBB', chords: 'Dm Dm Bb A Dm Dm Eb A  Gm A Dm Bb Gm A Dm Dm  Gm A Dm Bb Eb A Dm Dm', twin: [16, 24], low: 8,
      mel: 'D4-3 F4 E4-2 D4-2  A4-6 G4 F4  Bb4-3 A4 G4-2 F4-2  E4-2 C#4-2 A3-4  D4-3 F4 A4-2 D5-2  D5-4 C5-2 A4-2  Bb4-3 G4 Eb5-4  C#5-2 E5-2 A4-4 ' +
        'Bb5-3 A5 G5-2 Bb5-2  A5-3 G5 E5-2 C#5-2  D5-2 F5-2 A5-4  D6-3 C6 Bb5-4  Bb5-2 D6-2 C6-2 Bb5-2  A5-3 C#6 E6-4  F6-3 E6 D6-4  r-2 D5 E5 F5-2 A5-2 ' +
        'Bb5-3 A5 G5-2 D6-2  C#6-3 B5 A5-4  D6-2 C6 A5 F5-4  Bb5-3 A5 F5-4  G5-2 Bb5-2 Eb6-4  C#6-2 A5-2 E5-2 C#6-2  D6-8  r-8' }
  };
  /** the time grid of one score: fn(bar, step, time, section letter, chord, last bar of its section) */
  function grid(s, fn) {
    const sec = s.sec.replace(/\s/g, ''), ch = s.chords.trim().split(/\s+/), st = 15 / s.bpm; if (ch.length !== sec.length) throw new Error('bars');
    for (let b = 0; b < sec.length; b++) { const two = ch[b].split('/').map(chord), end = /^\S*/.test(sec) && (b + 1) % 8 === 0; for (let i = 0; i < 16; i++) fn(b, i, (b * 16 + i) * st, sec[b], two[i < 8 ? 0 : two.length - 1], end, two.length > 1); }
    return sec.length * 16 * st;
  }
  function melody(M, s, play) { let t = 0; const u = 30 / s.bpm; for (const n of notes(s.mel)) { if (n.m) play(t, n.n * u, n.m, t / (u * 8)); t += n.n * u; } return t; }
  function third(s, m) { const sc = s.scale.split(' ').map(x => (PC[x[0]] + acc(x[1]) + 12) % 12); let k = 0; for (let d = 1; d < 12; d++) if (sc.includes((m + d) % 12) && ++k === 2) return m + d; return m + 4; }
  function rock(name) {
    const s = SCORE[name], st = 15 / s.bpm, bars = s.sec.replace(/\s/g, '').length, len = bars * 16 * st, M = mix(len + 3);
    grid(s, (b, i, t, x, c, end, half) => {
      const g = GT[x][i], fill = end && i >= 8, big = x === 'B' || x === 'D';
      if (g === 'O') { let n = i + 1; while (n < 16 && GT[x][n] === '.') n++; if (half && i < 8) n = Math.min(n, 8); chug(M, t, (n - i) * st * .97, c.r, 1, true); } else if (g === 'm') chug(M, t, 0, c.r, 1, false); else if (half && i === 8) chug(M, t, st * 3.8, c.r, 1, true);
      if (BS[x][i] === 'x') bass(M, t, st * (x === 'C' ? 6 : 1.6), c.r + (c.r < 4 ? 36 : 24), .42);
      if (KD[x][i] === 'x' && !(fill && i > 11)) hit(M, 'kick', t, .72);
      if (SN[x][i] === 'x' && !fill) hit(M, 'snare', t, .62);
      if (fill) hit(M, i % 4 < 2 ? 'snare' : i < 12 ? 'tom1' : 'tom2', t, .38 + (i - 8) * .035, i < 12 ? -.3 : .3);
      if (x === 'C') { if (i % 4 === 0) hit(M, 'taiko', t, i ? .28 : .5); if (i % 2 === 0) hit(M, 'hat', t, .3, .3); } else if (i % 2 === 0) hit(M, i % 4 === 2 && big ? 'open' : 'hat', t, i % 4 ? .5 : .7, .3);
      if (i === 0 && (b % 8 === 0 || (big && b % 4 === 0))) hit(M, 'crash', t, b % 8 ? .4 : .6, -.25);
      if (i === 0 || (half && i === 8)) { const d = (half ? 8 : 16) * st; for (const p of c.t) { strings(M, t, d * .98, near(p, 64), big || x === 'C' ? .07 : .045); if (s.choir && x !== 'C') choir(M, t, d * .96, near(p, 66), .2); if (s.organ) { tone(M, { t, d: d * .97, m: near(p, 60), a: .05, w: 'sq', det: [0, 1204, 4], wide: true, cut: 2600, A: .01, R: .05, send: .6 }); } } }
      if (x === 'C' && i % 2 === 0) strings(M, t, st * 1.5, near(c.t[[0, 1, 2, 1][i / 2 % 4]], 76), .05, true);
      if ((x === 'A' || x === 'D') && g === 'O' && b % 2 === 0 && i > 7) for (const p of c.t) brass(M, t, st * 1.7, near(p, 62), .075, -.2);
      if (x === 'B' && i === 0) { brass(M, t, st * 5.5, near(c.r, 56), .1, .2); brass(M, t + 12 * st, st * 3.5, near(c.t[2], 56), .08, .2); }
    });
    const mt = melody(M, s, (t, d, m, b) => {
      const x = s.sec.replace(/\s/g, '')[Math.floor(b)];
      if (s.low && b < s.low) { brass(M, t, d * .95, m, .17, 0); brass(M, t, d * .95, m - 12, .12, .1); return; }
      if (x === 'C') { strings(M, t, d * .97, m, .12); strings(M, t, d * .97, m + 12, .07); return; }
      lead(M, t, d, m, .5); if (b >= s.twin[0] && b < s.twin[1]) lead(M, t + .004, d, third(s, m), .3);
      if (x === 'B') strings(M, t, d * .95, m + (m > 84 ? 0 : 12), .045);
    });
    if (Math.abs(mt - len) > .01) throw new Error(name + ' melody ' + mt + ' of ' + len);
    return finish(M, { loop: len, gtr: .22, lead: .2, echo: st * 3, hall: name === 'battle' ? 1.5 : 2.2, wet: name === 'battle' ? .42 : .55 });
  }
  /** the extra layer of the battle track (same grid, so both start together): taiko, sixteenth strings, a siren-like pulse */
  function drive() {
    const s = SCORE.battle, st = 15 / s.bpm, M = mix(s.sec.replace(/\s/g, '').length * 16 * st + 3);
    const len = grid(s, (b, i, t, x, c) => {
      if ('x..x..x.x..x.xxx'[i] === 'x') hit(M, 'taiko', t, i % 8 ? .5 : .85, i % 3 ? .25 : -.25);
      hit(M, 'hat', t, i % 2 ? .3 : .5, -.35);
      strings(M, t, st * .8, near(c.t[[0, 2, 1, 2][i % 4]], x === 'C' ? 72 : 79), i % 4 ? .1 : .15, true);
      if (i % 8 === 0) for (const p of [c.r, c.t[2]]) choir(M, t, st * 7, near(p, 60), .22);
      if (i % 4 === 2) tone(M, { t, d: st * 1.2, m: near(c.r, 48), a: .16, w: 'sq', det: [-6, 6], wide: true, cut: 1800, cut2: 500, ct: .05, D: .08, S: .2, send: .2 });
    });
    return finish(M, { loop: len, hall: 1.8, wet: .5, air: 6 });
  }
  function lobby() {
    const s = { bpm: 104, sec: 'LLLLLLLL LLLLLLLL LLLLLLLL', chords: 'G A F#m Bm G A D D  G A F#m Bm Em A D D  Em F#m G A Bb C D D',
      mel: 'r-2 D5 E5 F#5-2 A5-2  E5-3 C#5 E5-4  A4 C#5 F#5-3 E5-3  D5-8  B4-2 D5-2 G5-2 F#5-2  E5-3 F#5 A5-4  F#5-8  r-8 ' +
        'r-2 D5 E5 F#5-2 A5-2  B5-3 A5 E5-4  A5 F#5 C#5-3 E5-3  D5-6 E5 F#5  G5-3 F#5 E5-2 B4-2  C#5-3 D5 E5-4  D5-8  r-8 ' +
        'G5-4 E5-2 G5-2  A5-4 F#5-4  B5-3 A5 G5-2 D5-2  E5-8  F5-3 G5 Bb5-4  G5-3 A5 C6-4  A5-8  r-8' };
    const st = 15 / s.bpm, M = mix(24 * 16 * st + 3.5);
    const len = grid(s, (b, i, t, x, c) => {
      const z = b >> 3, up = [0, 2, 1, 2, 0, 2, 1, 2][i >> 1];
      if (i % 2 === 0) piano(M, t, .8, near(c.t[up], i >= 8 ? 74 : 67), i % 8 ? .1 : .14, i % 4 ? .3 : -.2);
      if (i === 0) { piano(M, t, 2, near(c.r, 41), .22, -.1); for (const p of c.t) strings(M, t, 16 * st, near(p, 62), .05 + z * .015); }
      if (z && i === 0) bass(M, t, st * 5, c.r + (c.r < 4 ? 36 : 24), .3); if (z && i === 6) bass(M, t, st * 9, c.r + (c.r < 4 ? 36 : 24), .26);
      if (z) { if ('x.....x.x.......'[i] === 'x') hit(M, 'kick', t, .4); if (i === 4 || i === 12) hit(M, z > 1 ? 'snare' : 'clap', t, .26); if (i % 2 === 0) hit(M, 'hat', t, i % 4 ? .22 : .34, .3); } else if (i % 8 === 4) bell(M, t, near(c.t[2], 86), .03, .5, .4);
      if (i === 0 && b === 16) { hit(M, 'crash', t, .3); } if (b === 15 && i > 9) hit(M, 'tom1', t, .2 + (i - 10) * .03); if (z > 1 && i === 0) for (const p of c.t) choir(M, t, 15 * st, near(p, 66), .1);
    });
    melody(M, s, (t, d, m, b) => { if (b < 8) { tone(M, { t, d: d * .95, m, a: .17, w: 'tri', det: [0, 4], cut: 4200, A: .035, D: .4, S: .8, R: .12, vib: .005, send: .6 }); } else if (b < 16) { strings(M, t, d * .97, m, .13); tone(M, { t, d: d * .95, m, a: .12, w: 'tri', cut: 4200, A: .03, S: .9, R: .1, vib: .005, send: .5 }); } else { brass(M, t, d * .97, m - 12, .16, -.1); strings(M, t, d * .97, m, .14); } });
    return finish(M, { loop: len, hall: 2.4, wet: .55, air: 6 });
  }
  function win() {      // a fanfare, about 7 s, ends on a long major chord
    const M = mix(9), q = .16; let t = .02;
    const F = /** @type {[string, number][]} */ ([['A4 D5 F#5', 1], ['A4 D5 F#5', 1], ['A4 D5 F#5', 1], ['Bb4 D5 G5', 3], ['C5 E5 A5', 3], ['D5 F#5 A5', 3], ['C5 E5 G5', 2], ['D5 F#5 A5 D6', 16]]);
    for (const [n, l] of F) { for (const x of notes(n)) { brass(M, t, l * q * .93, x.m, .2, -.15); brass(M, t, l * q * .93, x.m - 12, .12, .2); strings(M, t, l * q, x.m, .07); } hit(M, 'taiko', t, .6); hit(M, 'snare', t, .35); t += l * q; }
    const e = t - 16 * q; hit(M, 'crash', e, .8); hit(M, 'kick', e, .9); chug(M, e, 2.4, 2, .9, true); bass(M, e, 2.4, 26, .5);
    'D6 F#6 A6 D7'.split(' ').forEach((n, i) => bell(M, e + .12 + i * .1, notes(n)[0].m, .12, .9, i / 4 - .3)); for (const m of [62, 66, 69]) choir(M, e, 2.6, m, .3);
    return finish(M, { hall: 2.6, wet: .6, gtr: .14 });
  }
  function lose() {      // slow piano and strings going down, about 8 s
    const M = mix(10), q = .5; const mel = notes('A5-2 G5 F5 E5-2 C5-2 D5-8'); let t = .05;
    /** @type {[string, number][]} */ ([['Dm', 2], ['C', 2], ['Bb', 2], ['Gm', 1.4], ['Dm', 5]]).reduce((a, [c, l]) => { const x = chord(c); for (const p of x.t) strings(M, a, l * q * 2, near(p, 60), .1); piano(M, a, 2.4, near(x.r, 38), .3); return a + l * q; }, .05);
    for (const n of mel) { piano(M, t, n.n * q + 1, n.m, .26, .1); piano(M, t, n.n * q + 1, n.m - 12, .12, -.1); t += n.n * q; } hit(M, 'taiko', .05, .5); hit(M, 'taiko', t - 8 * q, .7);
    return finish(M, { hall: 3, wet: .7 });
  }

  /* ---- effects: [seconds, loudness, builder] ---- */
  const ring = (M, t, list, a, D, gap = .05) => list.forEach((m, i) => bell(M, t + i * gap, m, a, D, (i % 3 - 1) * .4));
  const FX = {
    card: [.25, .4, M => { hiss(M, { t: 0, d: .16, a: .7, k: 'bp', c0: 1800, c1: 5200, q: 1.2, A: .03, D: .05 }); hiss(M, { t: .1, d: .05, a: .5, k: 'hp', c0: 3000, D: .008 }); }],
    coin: [1.2, .6, M => { for (let i = 0; i < 9; i++) bell(M, i * .075, 96.4 + (i & 1) * .5, .16 - i * .008, .09, (i & 1) - .5); bell(M, .7, 91.3, .3, .3); bell(M, .7, 98.7, .2, .25); }],
    emote: [.4, .4, M => { bell(M, 0, 84, .3, .12); bell(M, .08, 91, .3, .16); }],
    draw: [.35, .5, M => { hiss(M, { t: 0, d: .26, a: .8, k: 'bp', c0: 1200, c1: 6000, q: 1.6, A: .08, D: .07 }); bell(M, .1, 88, .1, .12); }],
    core: [.5, .42, M => { bell(M, 0, 91, .3, .16); bell(M, .05, 98, .2, .2, .3); }],
    soul: [.9, .55, M => { ring(M, 0, [79, 86, 91, 98], .25, .35, .06); hiss(M, { t: 0, d: .4, a: .2, k: 'hp', c0: 5000, A: .15, D: .1 }); }],
    summon: [1.5, .85, M => { hiss(M, { t: 0, d: .22, a: .5, k: 'bp', c0: 500, c1: 4500, q: 1.5, A: .16, D: .06, send: .3 }); hit(M, 'taiko', .16, 1); hit(M, 'kick', .16, .9); tone(M, { t: .16, d: .8, m: 26, a: .7, w: 'sin', slide: 14, D: .3, S: 0 }); for (const m of [50, 57, 62, 66]) brass(M, .18, .5, m, .16, 0); ring(M, .22, [74, 78, 81, 86], .1, .4); }],
    nexus: [1.5, .75, M => { hit(M, 'taiko', 0, 1); hiss(M, { t: 0, d: .9, a: .6, k: 'lp', c0: 420, c1: 120, D: .3, send: .5 }); for (const m of [38, 45, 50, 57]) strings(M, .05, .9, m, .16); bell(M, .1, 62, .2, .8); }],
    brave: [1.1, .8, M => { for (const m of [81.3, 86.7, 92.2, 97.9]) bell(M, .12, m, .22, .22); hiss(M, { t: 0, d: .14, a: .6, k: 'bp', c0: 900, c1: 6500, q: 2, A: .1, D: .04 }); hit(M, 'snare', .12, .7); [62, 69, 74].forEach((m, i) => brass(M, .14 + i * .07, .5 - i * .07, m, .2, 0)); }],
    magic: [1.3, .65, M => { hiss(M, { t: 0, d: .8, a: .35, k: 'bp', c0: 900, c1: 7000, q: 2.5, A: .3, D: .15, send: .5 }); ring(M, 0, [76, 79, 83, 88, 91, 95, 100], .2, .3, .055); tone(M, { t: 0, d: .7, m: 64, a: .16, det: [-9, 9], wide: true, rise: 12, cut: 2600, A: .1, R: .2, send: .5 }); }],
    burst: [1.5, .95, M => { tone(M, { t: 0, d: .2, m: 50, a: .35, det: [-10, 10], wide: true, rise: 24, cut: 5000, R: .02 }); hit(M, 'taiko', .2, 1); hit(M, 'crash', .2, .9); hiss(M, { t: .2, d: .7, a: 1, k: 'lp', c0: 3200, c1: 160, D: .16, send: .4 }); for (const m of [51, 57, 63, 69]) brass(M, .22, .5, m, .2, 0); }],
    flash: [.7, .6, M => { hiss(M, { t: 0, d: .4, a: .5, k: 'hp', c0: 4500, A: .01, D: .1, send: .5 }); bell(M, 0, 95, .3, .25); bell(M, .06, 100, .25, .3, .3); }],
    attack: [.9, .85, M => { hiss(M, { t: 0, d: .3, a: 1, k: 'bp', c0: 600, c1: 7500, q: 1.8, A: .12, D: .06, send: .2 }); tone(M, { t: .02, d: .3, m: 40, a: .3, det: [-12, 12], wide: true, rise: 14, cut: 2400, A: .05, R: .08 }); hit(M, 'kick', .16, .8); hiss(M, { t: .16, d: .3, a: .6, k: 'bp', c0: 2600, c1: 700, q: 1.2, D: .07 }); }],
    block: [.9, .85, M => { for (const m of [79.4, 85.1, 90.6, 95.8, 101.3]) bell(M, .01, m, .26, .2); hit(M, 'snare', 0, .8); hit(M, 'kick', 0, .8); hiss(M, { t: 0, d: .25, a: .5, k: 'bp', c0: 3800, q: 3, D: .05, send: .3 }); }],
    hit: [1.6, 1, M => { hit(M, 'taiko', 0, 1); hit(M, 'kick', 0, 1); hiss(M, { t: 0, d: .5, a: .9, k: 'lp', c0: 2200, c1: 200, D: .1, send: .4 }); hiss(M, { t: .02, d: .5, a: .5, k: 'hp', c0: 5200, D: .1, send: .5 }); for (let i = 0; i < 9; i++) bell(M, .04 + i * .035 + Math.abs(rnd()) * .02, 88 + Math.round(Math.abs(rnd()) * 16), .16, .16, rnd() * .7); }],
    destroy: [1.5, .95, M => { hiss(M, { t: 0, d: 1.2, a: 1.1, k: 'lp', c0: 3600, c1: 90, D: .3, send: .4 }); hit(M, 'taiko', 0, 1); tone(M, { t: 0, d: .9, m: 28, a: .8, w: 'sin', slide: 22, st: .12, D: .3, S: 0 }); for (let i = 0; i < 6; i++) hiss(M, { t: .1 + i * .07, d: .06, a: .5, k: 'bp', c0: 900 + i * 350, q: 2, D: .015, pan: rnd() * .6 }); }],
    turncard: [.3, .35, M => { hiss(M, { t: 0, d: .2, a: .6, k: 'bp', c0: 2600, c1: 900, q: 1.5, A: .05, D: .05 }); hit(M, 'tom1', .1, .2); }],
    level: [.9, .6, M => { [67, 71, 74, 79].forEach((m, i) => { bell(M, i * .07, m + 12, .25, .3); tone(M, { t: i * .07, d: .12, m, a: .14, w: 'tri', R: .1, send: .4 }); }); }],
    up: [.5, .42, M => { tone(M, { t: 0, d: .25, m: 69, a: .3, w: 'tri', det: [0, 7], rise: 12, R: .1, send: .3 }); bell(M, .2, 93, .16, .15); }],
    down: [.5, .42, M => { tone(M, { t: 0, d: .3, m: 64, a: .3, det: [0, 9], rise: -12, cut: 1600, R: .1, send: .3 }); }],
    effect: [.8, .5, M => { ring(M, 0, [83, 90], .25, .35, .08); tone(M, { t: 0, d: .4, m: 71, a: .1, det: [-8, 8], wide: true, cut: 1800, A: .12, R: .2, send: .6 }); }],
    reveal: [.7, .55, M => { hiss(M, { t: 0, d: .12, a: .7, k: 'bp', c0: 2000, c1: 5000, q: 1.2, A: .02, D: .04 }); ring(M, .1, [81, 88], .25, .3, .07); }],
    step: [.35, .32, M => { bell(M, 0, 86, .2, .1); hit(M, 'hat', 0, .4); }],
    turn: [1.6, .85, M => { hit(M, 'taiko', 0, 1); hit(M, 'taiko', .17, .8); hiss(M, { t: .1, d: .5, a: .4, k: 'bp', c0: 700, c1: 6000, q: 1.6, A: .25, D: .1, send: .4 }); for (const m of [62, 69, 74, 78]) brass(M, .34, .55, m, .17, 0); hit(M, 'crash', .34, .5); }],
    warn: [.5, .5, M => { for (const t of [0, .16]) tone(M, { t, d: .1, m: 76, a: .3, w: 'sq', cut: 3000, R: .03, send: .2 }); }],
    heart: [1.1, .8, M => { for (const [t, a] of [[0, 1], [.2, .75]]) { tone(M, { t, d: .25, m: 29, a, w: 'sin', slide: 9, D: .09, S: 0 }); hiss(M, { t, d: .08, a: a * .3, k: 'lp', c0: 300, D: .03 }); } }],
    gate: [6, 1, M => {      // "Gate open!": 4.6 s of the opening screen: rumble, rising light, the two calls at 2.5 and 3.1 s, the gate at 3.6 s
      hiss(M, { t: 0, d: 3.7, a: .5, k: 'lp', c0: 90, c1: 700, A: 2.8, D: .5, send: .3 }); tone(M, { t: 0, d: 3.5, m: 38, a: .2, det: [-14, 12, 3, -6], wide: true, rise: 12, cut: 300, cut2: 2600, ct: 2, A: 2.4, R: .1, send: .5 });
      [62, 66, 69, 74, 78, 81, 86, 90, 93].forEach((m, i) => bell(M, .3 + i * .22, m, .1 + i * .012, .5, (i % 3 - 1) * .5)); for (let i = 0; i < 12; i++) hit(M, 'taiko', 1.7 + i * .067 * 1, .15 + i * .02);
      for (const [t, l] of /** @type {[number, number[]][]} */ ([[2.5, [50, 57, 62]], [3.1, [52, 59, 64]]])) { hit(M, 'taiko', t, 1); hit(M, 'snare', t, .6); for (const m of l) { brass(M, t, .4, m, .22, -.1); brass(M, t, .4, m + 12, .15, .2); } }
      hit(M, 'taiko', 3.62, 1.3); hit(M, 'kick', 3.62, 1.2); hit(M, 'crash', 3.62, 1.1); hiss(M, { t: 3.62, d: 1.6, a: .8, k: 'lp', c0: 4000, c1: 120, D: .35, send: .6 }); for (const m of [38, 50, 57, 62, 66, 69, 74]) { brass(M, 3.62, 1.2, m, .2, (m % 3 - 1) * .3); choir(M, 3.62, 1.3, m > 52 ? m : m + 12, .25); } }],
    key: [3.4, 1, M => {     // a Key Card enters: the music has stopped, breath in, silence, the orchestra strikes
      hiss(M, { t: 0, d: .8, a: .7, k: 'hp', c0: 1200, c1: 7000, A: .72, D: .02, send: .3 }); tone(M, { t: 0, d: .78, m: 45, a: .3, det: [-15, 15, 4, -4], wide: true, rise: 24, cut: 700, cut2: 5000, ct: .5, A: .7, R: .01 });
      for (const x of [.95, 1.27]) { hit(M, 'taiko', x, 1.3); hit(M, 'kick', x, 1.1); for (const m of x < 1 ? [38, 45, 50, 53, 57, 62] : [39, 46, 51, 55, 58, 63, 67]) { brass(M, x, x < 1 ? .2 : 1.1, m, .26, (m % 3 - 1) * .3); strings(M, x, x < 1 ? .2 : 1.1, m + 12, .09); if (x > 1) choir(M, x, 1.2, m > 50 ? m : m + 12, .3); } }
      hit(M, 'crash', 1.27, 1.2); tone(M, { t: 1.27, d: 1.6, m: 24, a: 1, w: 'sin', slide: 20, st: .1, D: .6, S: 0 }); ring(M, 1.4, [79, 82, 87, 91, 94, 99], .12, .7, .07); }]
  };
  const TR = { lobby, battle: () => rock('battle'), drive, climax: () => rock('climax'), rival: () => rock('rival'), win, lose };
  return { tracks: Object.keys(TR), effects: Object.keys(FX), track: n => TR[n](), fx: n => { const [sec, g, f] = FX[n], M = mix(sec); f(M); return finish(M, { fx: 1, g, hall: 1.3, wet: .45, gtr: .15 }); } };
}
