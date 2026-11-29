// 2026-11-29 (Aegis function E6): a scenario fixture opens on demand through the page address.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { getBrowser, closeBrowser, ROOT } from './lib/game.mjs';

let br;
before(async () => { br = await getBrowser(); });
after(async () => { await closeBrowser(); });
const link = name => execFileSync('node', [`${ROOT}/tools/scenario_url.mjs`, name], { encoding: 'utf8' }).trim();
async function open(url) {
  const p = await br.newPage(); await p.goto(url); await p.waitForFunction(() => !!window.BS); await p.waitForTimeout(900);
  return p;
}

test('E6 a scenario link loads that board and opens the match view', async () => {
  const p = await open(link('battle-life'));
  const r = await p.evaluate(() => ({ view: document.getElementById('view-playmat').classList.contains('active') ? 'view-playmat' : 'other', spirits: BS.G.p.player.spirits.map(s => s.id), step: BS.G.step, cpu: BS.G.p.player.cpu, hash: location.hash }));
  assert.equal(r.view, 'view-playmat'); assert.ok(r.spirits.includes('BS24-007')); assert.equal(r.step, 5); assert.equal(r.cpu, false); assert.equal(r.hash, '');
  await p.close();
});
test('E6 a damaged link changes nothing and says so', async () => {
  const url = link('battle-life').replace(/#scenario=.*/, '#scenario=AAAA');
  const p = await open(url);
  const t = await p.evaluate(() => document.body.innerText);
  assert.match(t, /could not be read/i);
  await p.close();
});
test('E6 an unknown scenario name makes the tool fail', () => {
  assert.throws(() => execFileSync('node', [`${ROOT}/tools/scenario_url.mjs`, 'no-such-scenario'], { stdio: 'pipe' }));
});
