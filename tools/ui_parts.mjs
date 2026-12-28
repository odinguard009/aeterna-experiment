// node tools/ui_parts.mjs                          compare every named part with tests/visual/parts.json; exit 1 when one moved or changed its look
// node tools/ui_parts.mjs --write home,library     accept the new look of these screens only (the others must still be as they were); --write all only for a planned redesign
import { getBrowser, closeBrowser, PRODUCT_URL } from '../tests/unit/lib/game.mjs';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { BASE, PART_VIEWS, readParts, partsPage, compareParts } from './lib/ui_parts.mjs';
const i = process.argv.indexOf('--write'), list = i > 0 ? String(process.argv[i + 1] || '').split(',').filter(Boolean) : []; if (i > 0 && !list.length) { console.log('name the screens you changed: --write home,library'); process.exit(2); }
const old = existsSync(BASE) ? JSON.parse(readFileSync(BASE, 'utf8')) : {}, b = await getBrowser(); let bad = 0;
await Promise.all(PART_VIEWS.map(async v => { const { ctx, page } = await partsPage(b, v, PRODUCT_URL), now = await readParts(page); await ctx.close(); old[v.name] = old[v.name] || {};
  for (const n of Object.keys(now)) { if (list.includes(n) || list.includes('all')) { old[v.name][n] = now[n]; continue; } for (const x of compareParts(old[v.name][n], now[n])) { bad++; console.log(`${n} ${v.name} ${x}`); } } })); await closeBrowser();
if (list.length) writeFileSync(BASE, '{\n' + PART_VIEWS.map(v => `"${v.name}": {\n` + Object.entries(old[v.name]).map(([n, P]) => `"${n}": {\n` + Object.entries(P).map(([k, x]) => JSON.stringify(k) + ':' + JSON.stringify(x)).join(',\n') + '\n}').join(',\n') + '\n}').join(',\n') + '\n}\n');
console.log(`[ui_parts] ${bad} part(s) changed${list.length ? `; written: ${list.join(', ')}` : ''}`); process.exit(bad ? 1 : 0);
