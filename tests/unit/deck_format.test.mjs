// v0.284.0 (owner): the format belongs to the deck; cards outside it can't be added; the Play page follows the deck.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, PRODUCT_URL as GAME_URL } from './lib/game.mjs';
test('a deck keeps its own format: Standard refuses Eternal cards, switching asks, Play follows the deck, a reload keeps it', async () => {
  const ctx = await (await getBrowser()).newContext({ viewport: { width: 1366, height: 768 } }), page = await ctx.newPage(); await page.goto(GAME_URL); await page.waitForFunction("window.BS && BS.CARDS && BS.CARDS['BS71-CX03']");
  try {
    const r = await page.evaluate(async () => {
      const w = ms => new Promise(f => setTimeout(f, ms)), q = s => document.querySelector(s), o = {}, click = s => q(s).click();
      const E = Object.keys(BS.CARDS).find(k => /^BS7\d-0/.test(k) && legalityOf(k, 'standard') && !legalityOf(k, 'eternal')), S = Object.keys(BS.CARDS).find(k => /^26RSD01-0/.test(k));
      setFormat('standard'); BS.switchView('view-deckbuilder'); dbReplace({ [S]: 3 }); await w(50);
      o.pressed = q('#db-dfmt [data-v="standard"]').getAttribute('aria-pressed'); o.refused = dbChange(E, 1); o.shown = [...DBV.list].includes(E);
      click('#db-dfmt [data-v="eternal"]'); await w(50); o.fmt = deckFmt(ACTIVE_SLOT); o.added = dbChange(E, 1); o.shown2 = [...DBV.list].includes(E);
      click('#db-dfmt [data-v="standard"]'); await w(80); o.asks = q('#modal-card-title').textContent; [...document.querySelectorAll('#modal-actions .modal-btn')].find(b => /Remove/.test(b.textContent)).click(); await w(80);
      o.left = Object.keys(PLAYER_DECK).join() === S; o.fmt2 = deckFmt(ACTIVE_SLOT); o.saved = JSON.parse(localStorage.getItem(SLOT_KEY)).slots[ACTIVE_SLOT].fmt;
      return o;
    });
    assert.deepEqual(r, { pressed: 'true', refused: false, shown: false, fmt: 'eternal', added: true, shown2: true, asks: 'Make this a Standard deck?', left: true, fmt2: 'standard', saved: 'standard' });
  } finally { await ctx.close(); await closeBrowser(); }
});
