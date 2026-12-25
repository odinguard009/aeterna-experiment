// Every printed limit of a targeting action holds ("BP 3000 or less", "cost 4 or less", "exhausted", "family X"): for each action of a complete
// card that carries a limit, an opposing Spirit that breaks exactly one limit stands alone on the Field and must stay untouched.
// Found by the December 2026 audit: DESTROY with `match` or `ultimate` ignored every other limit (BS60-003, SD29-013, SD29-015).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run } from './lib/card_sample.mjs';

test('a limit of a targeting action is never ignored', async () => {
  const r = await run(`
    const out = []; let n = 0;
    const walk = (x, f) => { if (Array.isArray(x)) x.forEach(y => walk(y, f)); else if (x && typeof x === 'object') { if (typeof x.do === 'string') f(x); Object.values(x).forEach(y => walk(y, f)); } };
    const LIM = ['bpLe', 'costLe', 'costIs', 'coresLe', 'symbolsLe', 'exhaustedOnly', 'refreshedOnly', 'match'];
    const jobs = []; for (const c of Object.values(CARDS)) if (!c.id.startsWith('SMP-') && !(c.residual || []).length) walk([c.effects, c.burst, c.magic], a => {
      if (/^(DESTROY|DESTROY_ANY|BOUNCE_OPP|EXHAUST_OPP|HEAVY_EXHAUST_OPP|OPP_CORES_TO_RESERVE|OPP_CORES_TO_TRASH|BP_MINUS)$/.test(a.do) && !a.nexus && a.kind !== 'nexus' && !a.oppOnly && LIM.some(k => a[k])) jobs.push([c, a]); });
    for (const [c, a] of jobs) {
      const m = a.match || {}, one = v => [].concat(v)[0], base = { type: a.ultimate || one(m.type) === 'Ultimate' ? 'Ultimate' : 'Spirit', cost: a.costIs ?? Math.min(a.costLe ?? 2, 2), bp: 1000, symbols: 1 };
      if (m.costIn) base.cost = m.costIn[0]; if (m.costGe != null) base.cost = Math.max(base.cost, m.costGe); if (m.color) base.color = one(m.color); if (m.family) base.families = [one(m.family)]; if (m.name) base.name = one(m.name);
      const tries = { ok: [{}, {}] };
      if (a.bpLe != null && !a.bpOrGe) tries.bpLe = [{ bp: a.bpLe + 9000 }, {}]; if (a.costLe != null) tries.costLe = [{ cost: a.costLe + 9 }, {}]; if (a.costIs != null) tries.costIs = [{ cost: a.costIs + 1 }, {}];
      if (a.coresLe != null) tries.coresLe = [{}, { cores: a.coresLe + 1 }]; if (a.symbolsLe != null) tries.symbolsLe = [{ symbols: a.symbolsLe + 1 }, {}];
      if (a.exhaustedOnly) tries.exhaustedOnly = [{}, { exhausted: false }]; if (a.refreshedOnly) tries.refreshedOnly = [{}, { exhausted: true }];
      if (m.type && !m.type.includes) tries.type = [{}, {}]; if (m.type === 'Spirit') tries.type = [{ type: 'Ultimate' }, {}]; if (a.ultimate) tries.type = [{ type: 'Spirit' }, {}]; if (m.family) tries.family = [{ families: ['Other'] }, {}]; if (m.costLe != null) tries.matchCost = [{ cost: m.costLe + 9 }, {}]; if (m.color) tries.color = [{ color: ['red', 'blue', 'green', 'purple', 'white', 'yellow'].find(x => ![].concat(m.color).includes(x)) }, {}];
      n++;
      for (const [k, [card, inst]] of Object.entries(tries)) {
        O.spirits = []; O.nexus = []; P.spirits = []; P.nexus = []; O.hand = []; O.trash = []; P.hand = []; P.trash = []; P.count = 0; P.life = O.life = 5; O.reserve.n = 0; O.reserve.soul = false;
        const t = put(O, def(Object.assign({}, base, card)), 1); Object.assign(t, { exhausted: !!a.exhaustedOnly }, inst); const snap = () => JSON.stringify([O.spirits.includes(t), !!t.exhausted, t.cores, !!t.heavy, O.spirits.includes(t) ? bpOf(t) : 0]), before = snap();
        const src = mkInst(c.id); src.cores = 1; const ctx = { p: P, opp: O, src, ctx: { selfInst: src }, trg: '' };
        const b = Object.assign({}, a); delete b.if; for (const x of ['costBoost', 'lifeBoost', 'bpPer', 'bpCounter', 'costPerOwn', 'ownNexusBump']) delete b[x];
        try { if (!FX_ACTIONS[b.do].can || FX_ACTIONS[b.do].can(ctx, b)) await FX_ACTIONS[b.do].run(ctx, b); } catch (e) { out.push([c.id, b.do, k, 'ERR ' + e.message].join(' ')); continue; }
        if (k !== 'ok' && snap() !== before) out.push([c.id, b.do, 'ignores', k, JSON.stringify(b)].join(' '));
        if (k === 'ok' && snap() === before) out.push(['(no effect on a legal target)', c.id, b.do, JSON.stringify(b)].join(' '));
      }
    }
    return { n, out };`);
  assert.ok(r.n > 300, `only ${r.n} actions probed`);
  if (process.env.SHOW) console.log(r.n, r.out.join('\n'));
  assert.deepEqual(r.out.filter(x => !x.startsWith('(no effect')), []);
});
