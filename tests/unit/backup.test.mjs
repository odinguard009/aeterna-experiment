// 2026-11-29 (Aegis function U22, local part): back up and restore this browser's Aeterna data.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/game.mjs';

let g;
before(async () => { g = await openGame('', true); });
after(async () => { await g.page.close(); await closeBrowser(); });
const run = body => g.page.evaluate(`(() => { ${body} })()`);
const fake = `const mk = o => ({ get length() { return Object.keys(o).length; }, key: i => Object.keys(o)[i] ?? null, getItem: k => (k in o ? o[k] : null), setItem: (k, v) => { o[k] = v; }, o });`;

test('U22 build keeps Aeterna keys and leaves out the card pack, tokens and the resume slot', async () => {
  const r = await run(`${fake} const st = mk({ 'bse.settings.v1': '{"a":1}', 'bse.cards.v4': 'HUGE', 'aeterna.stats.v1': '{}', 'aeterna.resume.v1': 'x', 'aeterna.login.token': 'secret', 'other.key': 'z' });
    const b = backupBuild(st); return { kind: b.kind, keys: Object.keys(b.data).sort() };`);
  assert.equal(r.kind, 'aeterna-backup'); assert.deepEqual(r.keys, ['aeterna.stats.v1', 'bse.settings.v1']);
});
test('U22 restore writes the allowed keys back and skips the rest', async () => {
  const r = await run(`${fake} const st = mk({}); const res = backupApply({ kind: 'aeterna-backup', v: 1, data: { 'bse.history.v1': '[]', 'evil.key': '1', 'bse.cards.v4': 'x', 'bse.deck.v3': 5 } }, st);
    return { res, o: st.o };`);
  assert.equal(r.res.ok, true); assert.equal(r.res.n, 1); assert.equal(r.res.skipped, 3);
  assert.deepEqual(r.o, { 'bse.history.v1': '[]' });
});
test('U22 restore refuses a wrong file, a wrong version and an oversized file', async () => {
  const r = await run(`${fake} const st = mk({});
    return [backupApply({ hello: 1 }, st).ok, backupApply({ kind: 'aeterna-backup', v: 2, data: {} }, st).ok, backupApply({ kind: 'aeterna-backup', v: 1, data: { 'bse.x': 'a'.repeat(4.1e6) } }, st).ok, backupApply(null, st).ok, st.length];`);
  assert.deepEqual(r, [false, false, false, false, 0]);
});
test('U22 a backup of the live page round-trips its settings', async () => {
  const r = await run(`localStorage.setItem('bse.settings.v1', '{"speed":"fast"}'); const b = backupBuild(); localStorage.setItem('bse.settings.v1', '{"speed":"slow"}');
    const res = backupApply(JSON.parse(JSON.stringify(b))); return { ok: res.ok, back: localStorage.getItem('bse.settings.v1') };`);
  assert.deepEqual(r, { ok: true, back: '{"speed":"fast"}' });
});
