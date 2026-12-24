// Owner 2026-12-24: Random Legal Deck on the play page, and copying its recipe into your decks from the result screen.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/game.mjs';

after(closeBrowser);

test('RD-1: the pool holds only legal decks of the chosen format: yours and complete ready-made ones', async () => {
  const { page, errors } = await openGame();
  const r = await page.evaluate(() => ['standard', 'eternal'].map(f => {
    BS.setFormat(f);
    const pool = BS.randomDeckPool(f), ready = pool.filter(d => d.id);
    return { n: pool.length, own: pool.filter(d => !d.id).length, illegal: pool.filter(d => !BS.validateDeck(d.cards, f).ok).length,
      bad: ready.filter(d => { const p = BS.PREBUILT.find(x => x.id === d.id); return p.hidden || p.missing || d.id === 'train'; }).length };
  }));
  for (const x of r) { assert.equal(x.illegal, 0); assert.equal(x.bad, 0); assert.ok(x.own >= 1, 'the default slot is legal'); assert.ok(x.n > 5); }
  assert.ok(r[1].n > r[0].n, 'Eternal also takes the Eternal decks');
  assert.deepEqual(errors, []);
  await page.close();
});

test('RD-2: a random start leaves your decks alone; the result screen copies the recipe once', async () => {
  const { page, errors } = await openGame();
  const before = await page.evaluate(() => JSON.stringify([BS.SLOTS(), BS.ACTIVE_SLOT, BS.PLAYER_DECK]));
  await page.evaluate(() => { const n = BS.randomDeckPool("eternal").length; crypto.getRandomValues = a => { a[0] = n - 1; return a; }; BS.SETTINGS.firstTurn = "me"; BS.playSet("rand"); BS.playGo(); });
  const r = await page.evaluate(() => ({ rand: BS.G.rand, you: BS.G.meta.you, ready: BS.PREBUILT.find(d => d.id === BS.G.rand)?.name, same: JSON.stringify([BS.SLOTS(), BS.ACTIVE_SLOT, BS.PLAYER_DECK]) }));
  assert.ok(r.rand, 'a ready-made deck was drawn');
  assert.equal(r.you, r.ready);
  assert.equal(r.same, before);
  await page.evaluate(async () => { const G = BS.G; for (let i = 0; i < 15; i++) { BS.closeModal(false); await new Promise(r => setTimeout(r, 100)); } BS.closeModal(null); await new Promise(r => setTimeout(r, 300)); G.winner = 'player'; G.over = true; showGameOver(); });
  const copy = page.getByRole('button', { name: 'Copy to My Decks' });
  await copy.click({ timeout: 10000 });
  await page.getByRole('button', { name: /In Your Decks/ }).waitFor({ timeout: 5000 });
  const n = await page.evaluate(() => { const d = BS.PREBUILT.find(x => x.id === BS.G.rand); const key = o => JSON.stringify(Object.entries(o).sort()); return { copies: BS.SLOTS().filter(s => key(s.cards) === key(d.cards)).length, active: BS.ACTIVE_SLOT }; });
  assert.deepEqual(n, { copies: 1, active: 0 });
  assert.deepEqual(errors, []);
  await page.close();
});

test('RD-3 (negative): picking a deck turns Random off', async () => {
  const { page, errors } = await openGame();
  const r = await page.evaluate(() => { BS.playSet('rand'); const on = !!BS.SETTINGS.randomDeck; BS.playSet('slot', '0'); return [on, !!BS.SETTINGS.randomDeck]; });
  assert.deepEqual(r, [true, false]);
  assert.deepEqual(errors, []);
  await page.close();
});

test('RD-4: every listed Standard ready-made deck is complete and legal (Red Stella lacked three copies of 26RDB01-049)', async () => {
  const { page } = await openGame('', true);
  const bad = await page.evaluate(() => BS.PREBUILT.filter(d => !d.hidden && (d.format || 'eternal') === 'standard').filter(d => d.missing || !BS.validateDeck(d.cards, 'standard').ok).map(d => d.id));
  assert.deepEqual(bad, []);
  await page.close();
});

test('RD-5: with every slot in use, Copy to My Decks shows the message and then the result again', async () => {
  const { page, errors } = await openGame();
  await page.evaluate(() => { BS.SETTINGS.firstTurn = 'me'; BS.playSet('rand'); const n = BS.randomDeckPool('eternal').length; crypto.getRandomValues = a => { a[0] = n - 1; return a; }; BS.playGo(); });
  await page.evaluate(async () => { for (let i = 0; i < 15; i++) { BS.closeModal(false); await new Promise(r => setTimeout(r, 100)); }
    const L = BS.SLOTS(); while (L.length < 100) L.push({ name: 'Deck ' + (L.length + 1), cards: {} });      // a guest has at most 100 slots
    L.forEach((s, i) => { s.used = true; s.cards = { '26RSD01-001': 1 + i % 3 }; }); BS.G.winner = 'player'; BS.G.over = true; showGameOver(); });
  await page.getByRole('button', { name: 'Copy to My Decks' }).click({ timeout: 10000 });
  await page.getByText('No free deck slot').first().waitFor({ timeout: 5000 });
  await page.getByRole('button', { name: 'Close', exact: true }).last().click();
  await page.getByRole('button', { name: 'Copy to My Decks' }).waitFor({ timeout: 5000 });
  assert.deepEqual(errors, []);
  await page.close();
});
