// UI audit (owner 2026-12-28): every page and window with the longest names, on several screen sizes and text sizes. It measures, it does not compare pictures.
//   node tools/ui_audit.mjs [--shots DIR] [--only home,win-*] [--vp 390x844] [--json FILE]      exit 1 when a rule is broken
// Rules: WIDE a box can be moved sideways although it is no row of cards; OUT text or a control leaves the screen; SPILL text leaves its panel; CUT text is cut without "...";
//        LAP two controls or texts lie on each other; SLANT a leaning edge that is not 15 degrees; BACK a square ground shows behind a cut shape;
//        in a dialog: LEAN a slanted shape that is not the main button; NEST a scroller in a scroller; CENTER a button label off the middle; TIGHT a label at the edge of its button; REACH Cancel / Pass / View Field out of sight.
import { getBrowser, closeBrowser, PRODUCT_URL } from '../tests/unit/lib/game.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { SCREENS, VIEWPORTS, KNOWN, measure, reset } from './lib/ui_measure.mjs';

const arg = n => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : null; };
const only = (arg('only') || '').split(',').filter(Boolean), vps = (arg('vp') || '').split(',').filter(Boolean), dir = arg('shots');
if (dir) mkdirSync(dir, { recursive: true });
const b = await getBrowser(), jobs = [], out = [];
for (const v of VIEWPORTS) if (!vps.length || vps.includes(v.name)) jobs.push(v);
/** one page per screen size: loading the game takes longer than all its pages */
async function lane() {
  for (let v; (v = jobs.shift());) {
    const ctx = await b.newContext({ viewport: { width: v.w, height: v.h }, isMobile: v.w < 900, hasTouch: v.w < 900 }), p = await ctx.newPage(); let name = 'start';
    p.on('pageerror', e => out.push({ vp: v.name, screen: name, rule: 'ERROR', what: e.message.slice(0, 160) }));
    await p.goto(PRODUCT_URL); await p.waitForFunction(() => !!window.BS); await p.evaluate(t => { BS.closeModal(null); if (t) document.documentElement.dataset.ts = t; }, v.text || '');
    for (const [n, act] of Object.entries(SCREENS)) { if (only.length && !only.some(o => (o.endsWith('*') ? n.startsWith(o.slice(0, -1)) : o === n))) continue; name = n;
      try {
        await p.evaluate(reset); await p.evaluate(act); await p.waitForTimeout(350);
        for (const f of await p.evaluate(measure)) out.push({ vp: v.name, screen: n, ...f });
        if (dir) await p.screenshot({ path: `${dir}/${n}-${v.name}.png` });
      } catch (e) { out.push({ vp: v.name, screen: n, rule: 'ERROR', what: String(e.message).slice(0, 200) }); }
    }
    await ctx.close();
  }
}
await Promise.all([lane(), lane(), lane(), lane()]); await closeBrowser();
for (let i = out.length; i--;) if (KNOWN.some(k => k.test(`${out[i].rule} ${out[i].screen} ${out[i].what}`))) out.splice(i, 1);
const seen = new Map(); for (const f of out) { const k = [f.rule, f.screen, f.rule === 'ERROR' ? f.what : f.what.replace(/ ".*$/, '')].join(' | '); if (!seen.has(k)) seen.set(k, { ...f, vps: new Set() }); seen.get(k).vps.add(f.vp); }   // one line for the same fault of the same kind of element
for (const f of [...seen.values()].sort((x, y) => (x.rule + x.screen < y.rule + y.screen ? -1 : 1))) console.log(`${f.rule.padEnd(6)} ${f.screen.padEnd(10)} ${f.what}  [${[...f.vps].join(', ')}]${f.n ? '  ' + f.n : ''}`);
if (arg('json')) writeFileSync(arg('json'), JSON.stringify(out, null, 1));
console.log(`[ui_audit] ${seen.size} finding(s)`); process.exit(seen.size ? 1 : 0);
