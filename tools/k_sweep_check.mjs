#!/usr/bin/env node
// Lane K sweep check: how the engine parses and words the given cards (run after tools/k_sweep.py apply + build).
//   node tools/k_sweep_check.mjs ID [ID ...]     exit 1 when a card is missing from the engine, still partial, or an effect has no wording
import { loadEngine } from '../packages/engine/headless.mjs';
const E = loadEngine({ sim: true, format: 'eternal', fixtures: false }); let bad = 0;
for (const id of process.argv.slice(2)) {
  const r = E.__eval(`(() => { const c = BS.CARDS[${JSON.stringify(id)}]; if (!c) return null; const d = e => { try { return e.trigger === 'STATIC' ? JSON.stringify(Object.fromEntries(Object.entries(e).filter(([k]) => !['trigger', 'lv', 'actions'].includes(k)))) : fxDescribe(e); } catch (x) { return 'ERROR ' + x.message; } };
    return { partial: !!c.partial, fx: (c.effects || []).map(e => e.trigger + (e.lv ? ' lv' + e.lv.join('') : '') + (e.if ? ' if' + JSON.stringify(e.if) : '') + (e.optional ? ' opt' : '') + (e.once ? ' once' : '') + ': ' + d(e)), magic: c.magic ? JSON.stringify(c.magic).slice(0, 300) : '', burst: c.burst ? JSON.stringify(c.burst).slice(0, 300) : '' }; })()`);
  if (!r) { console.log(`${id}: NOT IN ENGINE (parseCard rejected it)`); bad++; continue; }
  if (r.partial || r.fx.some(x => x.includes('ERROR'))) bad++;
  console.log(`${id}${r.partial ? ' STILL PARTIAL' : ''}`); for (const x of r.fx) console.log('   ' + x.slice(0, 260)); if (r.magic) console.log('   magic ' + r.magic); if (r.burst) console.log('   burst ' + r.burst);
}
process.exit(bad ? 1 : 0);
