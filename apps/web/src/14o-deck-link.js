/* ---------------------------------------------------------------------
   v0.244 (unreleased, Aegis function U20, deck part): DECK SHARE LINK. My decks > a deck's menu > Copy share link puts `index.html#deck=<base64url>` on the
   clipboard (the deck name and the same deck text as the deck code, Key Card included). Opening such a link asks "Import this deck?" and puts it into the first
   free deck slot; it never overwrites a deck and never switches your active deck. Bad links are reported and change nothing. No server, no account.
   --------------------------------------------------------------------- */
const DECK_LINK_MAX = 6000;      // characters of the encoded payload (a 50-card deck is about 2,000)
/** @param {string} name @param {Record<string, number>} cards @param {string} [key] */
function deckShareLink(name, cards, key) {
  const j = JSON.stringify({ v: 1, n: String(name || 'Shared deck').slice(0, 24), t: deckToText(cards, key) });
  const b = btoa(String.fromCharCode(...new TextEncoder().encode(j))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return location.href.split('#')[0] + '#deck=' + b;
}
/** Reads a `#deck=` hash. Returns { name, deck, key } or { error }. */
function deckFromHash(hash) {
  const m = /^#deck=([A-Za-z0-9_-]+)$/.exec(hash || ''); if (!m) return null;
  if (m[1].length > DECK_LINK_MAX) return { error: 'This share link is too long.' };
  try {
    const b = m[1].replace(/-/g, '+').replace(/_/g, '/'), o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b), c => c.charCodeAt(0))));
    if (!o || o.v !== 1 || typeof o.t !== 'string') return { error: 'This share link is not a deck.' };
    const r = textToDeck(o.t);
    if (!Object.keys(r.deck).length) return { error: 'This share link holds no known cards.' };
    return { name: String(o.n || 'Shared deck').slice(0, 24), deck: r.deck, key: r.key || null, unknown: r.bad ? r.bad.length : 0 };
  } catch (e) { return { error: 'This share link could not be read.' }; }
}
async function deckLinkImport() {
  const r = deckFromHash(location.hash); if (!r) return null;
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* file URLs may refuse */ }
  if (r.error) { await uiInfo('Share link', esc(r.error)); return r; }
  const n = deckTotal(r.deck);
  const ok = await modal({ uiOnly: true, title: 'Import this deck?', html: `<b>${esc(r.name)}</b> · ${n} cards${r.unknown ? ` (${r.unknown} unknown line${r.unknown === 1 ? '' : 's'} left out)` : ''}. It goes into the first free deck slot; your other decks stay as they are.`, buttons: [{ label: 'Import', cls: 'primary', value: 1 }, { label: 'Cancel', cls: 'cancel', value: null }] });
  if (!ok) return r;
  if (dkNewSlot(r.name, r.deck, true, r.key)) { renderHome(); renderDecks(); r.imported = true; }
  return r;
}
setTimeout(() => { try { deckLinkImport(); } catch (e) { /* optional */ } }, 700);
