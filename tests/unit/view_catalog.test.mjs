// C2: data/kb/view-presentation.json lists every engine view record type with its presentation policy.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const catFile = JSON.parse(readFileSync('data/kb/view-presentation.json', 'utf8'));
const cat = catFile.types, holds = catFile.holds;
const proto = readFileSync('packages/protocol/src/00p-protocol.js', 'utf8');
const types = [...proto.match(/const VIEW_TYPES = \[([^\]]*)\]/)[1].matchAll(/'([A-Za-z]+)'/g)].map((m) => m[1]);
const webHost = readFileSync('apps/web/src/13e-host.js', 'utf8');
const webSrc = readdirSync('apps/web/src').filter((f) => f.endsWith('.js')).map((f) => readFileSync(join('apps/web/src', f), 'utf8')).join('\n');
const engineFiles = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? engineFiles(join(d, e.name)) : e.name.endsWith('.js') ? [join(d, e.name)] : []));
const engine = engineFiles('packages/engine/src').map((f) => readFileSync(f, 'utf8')).join('\n');

test('VC01 the catalog has exactly the VIEW_TYPES, each with a known policy', () => {
  assert.ok(types.length >= 12);
  assert.deepEqual(Object.keys(cat).sort(), [...types].sort());
  for (const [t, e] of Object.entries(cat)) {
    assert.ok(['state', 'control', 'cue', 'answer'].includes(e.policy), `${t}: policy ${e.policy}`);
    assert.equal(typeof e.engineWaits, 'boolean', t);
    assert.ok(e.web && e.server, t);
  }
});

test('VC02 the web host handles every type and calls the named handler', () => {
  for (const [t, e] of Object.entries(cat)) {
    const m = webHost.match(new RegExp(`case '${t}':([^\\n]*)`));
    assert.ok(m, `webView has no case for ${t}`);
    assert.ok(m[1].includes(e.web), `case '${t}' does not mention ${e.web}`);
    assert.ok(new RegExp(`(function ${e.web}\\b|\\b${e.web}\\s*=|let ${e.web}\\b)`).test(webSrc), `${e.web} is not defined in apps/web/src`);
  }
});

test('VC03 the engine sends every catalogued type, and the engine waits only where the catalog says', () => {
  for (const t of Object.keys(cat)) assert.ok(new RegExp(`type: *'${t}'`).test(engine), `no engine code sends ${t}`);
  const held = [...new Set([...engine.matchAll(/io\.hold\('([a-z]+)'\)/g)].map((m) => m[1]))].sort();
  assert.deepEqual(Object.keys(holds).sort(), held, 'holds in the catalog differ from the io.hold calls in the engine');
  for (const [t, e] of Object.entries(cat)) assert.equal(e.engineWaits, held.includes(t), `${t}: engineWaits`);
});

test('VC04 a type missing from the catalog is detected (negative case)', () => {
  const copy = { ...cat };
  delete copy.reveal;
  assert.notDeepEqual(Object.keys(copy).sort(), [...types].sort());
});
