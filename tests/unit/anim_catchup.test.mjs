// 2026-12-23: cues speed up when the queue is behind, and a sound waits for the queued cues.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/game.mjs';

let g;
before(async () => { g = await openGame('', true); });
after(async () => { await g.page.close(); await closeBrowser(); });

test('pace is normal on an empty queue and faster when behind; aeLater waits only when behind', async () => {
  const r = await g.page.evaluate(async () => {
    SETTINGS.speed = 'normal'; SETTINGS.anim = 'full';
    aeQueueReset(); const idle = [aePace()]; let now = false; aeLater(() => { now = true; }); idle.push(now);
    aeGroup('x'); aeSlot(1700); aeGroup('y'); aeSlot(1700); const mid = aePace();
    await null; const latched = [aeTickPace()]; aeGroup('w'); aeSlot(900); latched.push(aeTickPace()); aeQueueReset(); aeGroup('x2'); aeSlot(1700); aeGroup('y2'); aeSlot(1700);
    aeGroup('z'); aeSlot(1700); const far = aePace();
    let late = false; aeLater(() => { late = true; }); const early = late;
    await new Promise(z => setTimeout(z, 5300)); aeQueueReset();
    return { idle, mid, far, early, late, latched };
  });
  assert.deepEqual(r.idle, [1, true]);
  assert.equal(r.mid, 0.6); assert.equal(r.far, 0.4);
  assert.deepEqual([r.early, r.late], [false, true]);
  assert.equal(r.latched[0], r.latched[1], 'one update keeps one pace');
});

test('a question waits for the queued cues, and a closed match opens nothing', async () => {
  const r = await g.page.evaluate(async () => {
    const real = animIdle, shown = () => document.body.textContent.includes('PACE-QUESTION');
    let release; animIdle = () => new Promise(z => { release = z; });
    const q = { kind: 'choice', title: 'PACE-QUESTION', html: '', buttons: [{ label: 'OK', value: 'ok' }] };
    const out = [];
    webDecide('player', q); await null; out.push(shown()); release(); await new Promise(z => setTimeout(z, 50)); out.push(shown());
    closeModal(); 
    const p = webDecide('player', Object.assign({}, q, { title: 'PACE-LATE' })); SESSION++; release(); out.push(await p, document.body.textContent.includes('PACE-LATE'));
    animIdle = real; return out;
  });
  assert.deepEqual(r, [false, true, null, false]);
});
