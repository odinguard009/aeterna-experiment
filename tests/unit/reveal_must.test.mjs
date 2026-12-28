// v0.288.0: "add one matching card among them" is no option (official Q&A); only "can add" / "up to N" may be declined.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { run } from './lib/card_sample.mjs';
import { PRE } from './lib/card_pre.mjs';
const T = (name, code, want) => test(name, async () => {
  const seen = [], got = await run(PRE + `const r = [], go = async (a, ids) => { clr(); P.deck = ids.map(i => mkInst(i)); await runActions({ p: P, opp: O, src: put(P, plain), ctx: {} }, { actions: [{ rest: 'bottom', ...a }] }, 'SUMMONED'); r.push(P.hand.length); };
  ` + code + '; return r;', d => { const L = d.spec?.buttons || d.buttons || []; if (!L.length || !/to your Hand/.test(JSON.stringify(d))) return undefined; const b = L.find(x => x.label === 'Skip'); seen.push(b ? 'may' : 'must'); return b ? b.value : L[0].value; });
  assert.deepEqual([got, seen], want, JSON.stringify([got, seen])); });
const N = `const A = nm('Alpha'), B = nm('Beta'), m = { name: ['Alpha'] }, k = { name: ['Beta'] };`;
T('REVEAL_PICK: one, several and the second card must be added; may, max + may, all + may and alsoMay can be declined', N + `
  await go({ do: 'REVEAL_PICK', n: 2, match: m }, [A, B]); await go({ do: 'REVEAL_PICK', n: 2, match: m, addMay: true }, [A, B]); await go({ do: 'REVEAL_PICK', n: 2, match: m }, [B, B]);
  await go({ do: 'REVEAL_PICK', n: 3, match: m, max: 2 }, [A, A, A]); await go({ do: 'REVEAL_PICK', n: 3, match: m, max: 2, addMay: true }, [A, A, A]);
  await go({ do: 'REVEAL_PICK', n: 2, match: m, also: k }, [A, B]); await go({ do: 'REVEAL_PICK', n: 2, match: m, also: k, alsoMay: true }, [A, B]);
  await go({ do: 'REVEAL_PICK', n: 2, match: m, all: true }, [A, A]); await go({ do: 'REVEAL_PICK', n: 2, match: m, all: true, addMay: true }, [A, A]);`,
  [[1, 0, 0, 2, 0, 2, 1, 2, 0], ['must', 'may', 'must', 'must', 'may', 'must', 'must', 'must', 'may', 'may']]);
T('REVEAL_ADD: every kind must be added, with alsoMay the second one can be declined', N + `
  await go({ do: 'REVEAL_ADD', n: 2, add: 1, match: m, match2: k, rest: undefined }, [A, B]); await go({ do: 'REVEAL_ADD', n: 2, add: 1, match: m, match2: k, alsoMay: true, rest: undefined }, [A, B]);`,
  [[2, 1], ['must', 'must', 'must', 'may']]);
test('the cards that say "can add", "up to" or "any number" carry the field', async () => {
  const got = await run(`const f = JSON.stringify, h = (i, k) => f([CARDS[i].effects, CARDS[i].magic]).includes('"' + k + '":true'); return [['BS64-084', '26RBS02-CP01', '26RCB02-015', 'BSC43-035'].map(i => h(i, 'addMay')), ['BS72-034', 'BS73-044'].map(i => h(i, 'alsoMay')), h('BS75-074', 'addMay')];`);
  assert.deepEqual(got, [[true, true, true, true], [true, true], false]);
});
