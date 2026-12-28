// Owner 2026-12-28: 72 Grandwalker Nexuses showed "Core Charge:" without the cards that trigger it. Every Core Charge line names its condition.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { openGame, closeBrowser } from './lib/game.mjs';

after(closeBrowser);
test('CC-01 every (Neo-)Core Charge line of the library is followed by its condition, also on the card page', async () => {
  const { page } = await openGame();
  const r = await page.evaluate(() => {
    const bare = [], host = document.createElement('div');
    for (const id of Object.keys(BS.CARDS)) { const t = BS.CARDS[id].text || ''; if (!/Core Charge:/.test(t)) continue; if (/(?:^|\n)[^\n]*(?:Neo-)?Core Charge:[ \t]*(?:\n|$)/.test(t)) bare.push(id); }
    const show = id => { host.innerHTML = BS.effectTextHTML(BS.CARDS[id]); return host.textContent.replace(/\s+/g, ' ').slice(0, 130); };
    return { bare, nuadha: show('BS71-CX03'), old: show('BS44-X07') };
  });
  assert.deepEqual(r.bare, []);
  assert.match(r.nuadha, /Neo-Core Charge:?\s*\(Scalostle\/Devotee\/Concluser & Cost 3 or more\) \(Scalostle & Brave\)/);
  assert.match(r.old, /Core Charge:?\s*\(Astral Dragon\/Worldswalker\/Avatar & Cost 3 or more\)/);
});
