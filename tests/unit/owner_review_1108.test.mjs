// 2026-11-08 owner review of v0.220.0: card option buttons, Card Detail split, Key Card (any card), deck ring colours, rule-word casing,
// related cards (family + keyword), the Learn animation library, merged ready decks, silhouette icons and the hovering PC hand.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { getBrowser, closeBrowser, GAME_URL } from './lib/game.mjs';

after(closeBrowser);
async function open(w = 1366, h = 768, mobile = false) {
  const ctx = await (await getBrowser()).newContext(mobile ? { viewport: { width: w, height: h }, isMobile: true, hasTouch: true } : { viewport: { width: w, height: h } });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(GAME_URL);
  await page.waitForFunction(() => !!window.BS && typeof learnAnimPlay === 'function');
  return { ctx, page, errors };
}

test('OR-01 a dialog option that names a card is one button with the text left and the card picture right; the strip drops it', async () => {
  const { ctx, page, errors } = await open();
  const r = await page.evaluate(() => {
    const ids = Object.keys(BS.CARDS).filter(id => !BS.CARDS[id].token && BS.CARDS[id].type === 'Spirit').slice(0, 2);
    BS.modal({ title: 't', html: 'x' + cardStripHTML(ids), cards: ids, buttons: [{ label: BS.CARDS[ids[0]].name + ' (Pay 2) — draw', value: 'a' }, { label: BS.CARDS[ids[1]].name, value: ids[1] }, { label: 'Pass', cls: 'cancel', value: null }] });
    const bs = [...document.querySelectorAll('#modal-actions .modal-btn')];
    const out = { n: bs.length, card: bs.filter(b => b.classList.contains('cardbtn')).length, h: bs.slice(0, 2).every(b => { const x = b.querySelector('.cb-tx').getBoundingClientRect(), r = b.getBoundingClientRect(); return x.bottom <= r.bottom && b.scrollHeight <= b.clientHeight + 1; }), clip: getComputedStyle(bs[0]).clipPath,      // owner 2026-12-28: as tall as its text, upright
      artRight: bs.slice(0, 2).every(b => b.querySelector('.cb-art').getBoundingClientRect().left > b.querySelector('.cb-tx').getBoundingClientRect().left),
      weight: getComputedStyle(bs[0].querySelector('.cb-tx')).fontWeight, strip: document.querySelectorAll('#modal-card-desc .card-strip .mull-card').length };
    BS.closeModal(null); return out;
  });
  assert.deepEqual(r, { n: 3, card: 2, h: true, clip: 'none', artRight: true, weight: '400', strip: 0 });
  assert.deepEqual(errors, []); await ctx.close();
});

test('OR-02 Card Detail: text left in its own scroll box, picture right, Family line always shown', async () => {
  const { ctx, page } = await open();
  const r = await page.evaluate(() => {
    const id = Object.keys(BS.CARDS).find(x => BS.CARDS[x].type === 'Spirit' && !(BS.CARDS[x].families || []).length) || Object.keys(BS.CARDS)[0];
    showCardDetail(id);
    const s = document.querySelector('#modal-card-desc .cd-split'), t = s && s.querySelector('.cd-scroll'), a = s && s.querySelector('.art-thumb');
    const out = { split: !!s, right: !!(t && a) && a.getBoundingClientRect().left > t.getBoundingClientRect().left, scroll: t && getComputedStyle(t).overflowY, fam: /Family:/.test(t ? t.textContent : '') };
    BS.closeModal(null); return out;
  });
  assert.deepEqual(r, { split: true, right: true, scroll: 'auto', fam: true }); await ctx.close();
});

test('OR-03 Key Card: any non-Token card with copies is a valid key; a Token is refused', async () => {
  const { ctx, page } = await open();
  const r = await page.evaluate(() => {
    const mg = Object.keys(BS.CARDS).find(x => BS.CARDS[x].type === 'Magic' && !BS.CARDS[x].token), nx = Object.keys(BS.CARDS).find(x => BS.CARDS[x].type === 'Nexus' && !BS.CARDS[x].token);
    return { magic: keyOfDeck({ [mg]: 3 }, mg) === mg, nexus: keyOfDeck({ [nx]: 1 }, nx) === nx, absent: keyOfDeck({}, mg), token: keyOfDeck({ '26RSD10-T001': 3 }, '26RSD10-T001'),
      err: BS.validateDeck({ [mg]: 3 }, 'eternal', mg).errors.filter(e => /Key Card/.test(e)).length };
  });
  assert.deepEqual(r, { magic: true, nexus: true, absent: null, token: null, err: 0 }); await ctx.close();
});

test('OR-04 rule words: one casing (underscores and all-capital words become normal words, abbreviations stay)', async () => {
  const { ctx, page } = await open();
  const r = await page.evaluate(() => [termCase('CONTRACT_ADVENT'), termCase('ADVENT'), termCase('HEAVY_EXHAUST'), termCase('Once per Turn: Same Name'), termCase('BP'), termCase('Accel')]);
  assert.deepEqual(r, ['Contract Advent', 'Advent', 'Heavy Exhaust', 'Once per Turn: Same Name', 'BP', 'Accel']); await ctx.close();
});

test('OR-05 related cards share a family and a keyword when such cards exist, one per name', async () => {
  const { ctx, page } = await open();
  const r = await page.evaluate(() => {
    const ok = x => !BS.CARDS[x].token && !x.startsWith('TRAIN-');
    const c = Object.values(BS.CARDS).find(o => (o.families || []).length && (o.keywords || []).length && relatedCards(o, x => ok(x) && x !== o.id && BS.CARDS[x].name !== o.name).length >= 2);
    if (!c) return { none: true };
    const rel = relatedCards(c, x => ok(x) && x !== c.id && BS.CARDS[x].name !== c.name), kw = c.keywords.map(k => String(k).toLowerCase());
    return { n: rel.length <= 12, both: rel.every(x => (BS.CARDS[x].families || []).some(f => c.families.includes(f)) && (BS.CARDS[x].keywords || []).some(k => kw.includes(String(k).toLowerCase()))),
      names: new Set(rel.map(x => BS.CARDS[x].name)).size === rel.length };
  });
  assert.deepEqual(r, { n: true, both: true, names: true }); await ctx.close();
});

test('OR-06 every Learn chapter has its animation script and plays it without errors (captions follow the steps)', async () => {
  const { ctx, page, errors } = await open();
  const r = await page.evaluate(async () => {
    const out = [];
    for (let i = 0; i < LEARN_CHAPS.length; i++) {
      learnOpen(i); await new Promise(res => setTimeout(res, 50)); await learnAnimPlay(i);
      out.push([LEARN_ANIM[i].steps.length === document.querySelectorAll('#modal-card-desc .ls-list li').length, !!document.querySelector('#modal-card-desc .lstage'), /Done/.test(document.querySelector('#modal-card-desc .ls-cap').textContent)]);
      BS.closeModal(null);
    }
    return { n: LEARN_ANIM.length, all: out.every(x => x.every(Boolean)), bad: out.map((x, i) => x.every(Boolean) ? -1 : i).filter(i => i >= 0) };
  });
  assert.deepEqual(r, { n: 26, all: true, bad: [] });      // 26 since 2026-11-15 (Formats); 25 since 2026-11-13 (Life and Burst split; 24 since 2026-11-12)
  assert.deepEqual(errors, []); await ctx.close();
});

test('OR-07 deck ring: yellow class under 40 cards, green at 40 and legal; starter and ready decks are one list', async () => {
  const { ctx, page } = await open();
  const r = await page.evaluate(() => {
    BS.switchView('view-deckbuilder'); const full = document.getElementById('db-ring').className;
    const id = Object.keys(BS.PLAYER_DECK).find(x => BS.PLAYER_DECK[x] > 0); BS.dbChange(id, -1); const low = document.getElementById('db-ring').className; BS.dbChange(id, 1);
    BS.switchView('view-decks');
    return { full, low, ready: document.querySelectorAll('#dk-ready .dk-st-row').length, sec: getComputedStyle(document.getElementById('dk-ready-sec')).display, starters: document.querySelectorAll('#dk-starters .dk-st-row').length > 0 };
  });
  assert.deepEqual(r, { full: 'ring ok', low: 'ring low', ready: 0, sec: 'none', starters: true }); await ctx.close();
});

test('OR-08 icons are filled silhouettes; Attack carries the sword, not an X; the format button has no PREVIEW', async () => {
  const { ctx, page } = await open();
  const r = await page.evaluate(() => ({ sword: iconize('⚔ Attack').includes(SWORD_D), eternal: fmtButton('eternal') }));
  assert.equal(r.sword, true); assert.equal(r.eternal, 'ETERNAL'); await ctx.close();
});
