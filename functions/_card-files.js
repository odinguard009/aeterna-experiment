/* Where the picture of a card comes from (Pages Function, Node server and tools/card_images.mjs share this file).
   A key is a card id (BS76-001), the back of a Rebirth card (BS73-061B) or another version of a card (BS50-X12_v2 = the second entry in data/index/art-variants.json).
   Order: our own picture sites (data/card-image-host.json, empty = not used), then the source the picture was taken from.
   There is deliberately no guessed name: a wrong file is another card, and no picture is better than the wrong one. */
import FALLBACK from '../data/card-art-fallback.json' with { type: 'json' };
import VARIANTS from '../data/index/art-variants.json' with { type: 'json' };
import HOST from '../data/card-image-host.json' with { type: 'json' };

export const KEY_RE = /^[A-Za-z0-9][A-Za-z0-9-]*(_v[1-9][0-9]?)?$/;
const OFFICIAL = 'https://www.battlespirits.com/images/cardlist/', WIKI = 'https://static.wikia.nocookie.net/battle-spirits/images/';
const FILE_ALIAS = { 'BS01-014': 'BS01-014A' };      // ids whose official page names another file (BS01-014 The Shaman Dragno)
/** The official site files 10th-anniversary X cards as BS51-10thX04 (BS51-X04 is a different card) and the back <front id>B as <front id>_b. */
export function officialNames(id) { const back = /^(.+\d)B$/.exec(id); return [...(back ? [`${back[1]}_b`] : []), FILE_ALIAS[id] || id.replace(/-10THX/, '-10thX')]; }
/** @param {string} key @param {(text: string) => string | Promise<string>} md5 hex digest (the wiki files a picture under the hash of its name) */
export async function sourceUrls(key, md5, host = HOST) {
  const v = /^(.+)_v(\d+)$/.exec(key), id = v ? v[1] : key, own = v ? host.alt : host.main, L = own ? [`${own.replace(/\/+$/, '')}/${id.replace(/-.*$/, '')}/${key}.webp`] : [];
  if (v) {
    const e = Object.hasOwn(VARIANTS, id) && VARIANTS[id][Number(v[2]) - 1]; if (!e) return [];
    let n = e[0].replace(/ /g, '_'); n = n.charAt(0).toUpperCase() + n.slice(1); const h = await md5(n);
    return [...L, `${WIKI}${h[0]}/${h.slice(0, 2)}/${encodeURIComponent(n)}/revision/latest?format=webp`];
  }
  return [...L, ...officialNames(id).map(n => `${OFFICIAL}${n}.webp?v2`), ...(Object.hasOwn(FALLBACK.files, id) ? [`${FALLBACK.base}${FALLBACK.files[id]}/revision/latest?format=webp`] : [])];
}
