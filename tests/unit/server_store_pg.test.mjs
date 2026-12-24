// v0.106.0 (roadmap M7 step 2): the Postgres binding of the store. This is the live half of the
// database work - it needs a server, so it skips unless DATABASE_URL is set (the CI job `db` runs
// db/migrate.sh against a service container first) and the `pg` package is installed there only.
// The same contract as the memory store (tests/unit/server_store.test.mjs), so the two cannot drift
// without one of the two suites noticing.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { memoryStore } from '../../apps/server/src/store.mjs';

const URL = process.env.DATABASE_URL || '';
const SKIP = URL ? false : 'no DATABASE_URL (the db CI job provides one; the memory store covers the contract locally)';

let store = null;
async function pg() {
  if (store) return store;
  const { pgStore } = await import('../../apps/server/src/store-pg.mjs');
  store = await pgStore({ connectionString: URL });
  return store;
}
after(async () => { if (store && store.close) await store.close(); });

// Unique ids per run, so a re-run against the same database never collides.
const ids = [];
const uid = () => { const v = randomUUID(); ids.push(v); return v; };
const DECK = { 'BS75-001': 3, 'BS75-002': 2 };

test('SP01 accounts: create, log in by email or discord id, unique contact', { skip: SKIP }, async () => {
  const s = await pg();
  const email = `odin-${uid().slice(0, 8)}@example.com`, discordId = '9' + uid().replace(/-/g, '').slice(0, 9);
  const a = await s.accounts.create({ id: uid(), email, displayName: 'Odin PG' });
  assert.equal(a.email, email);
  assert.equal((await s.accounts.byLogin({ email })).id, a.id);
  assert.equal(await s.accounts.byLogin({ email: `nobody-${email}` }), null);
  const b = await s.accounts.create({ id: uid(), discordId, displayName: 'Guest PG' });
  assert.equal((await s.accounts.byLogin({ discordId })).id, b.id);
  await assert.rejects(() => s.accounts.create({ id: uid(), email, displayName: 'Dup' }), /duplicate key|already registered/);
  assert.equal((await s.accounts.get(a.id)).displayName, 'Odin PG');
});

test('SP02 deck slots are one row per (account, slot) and survive a re-save', { skip: SKIP }, async () => {
  const s = await pg();
  const acc = await s.accounts.create({ id: uid(), email: `deck-${uid().slice(0, 8)}@example.com`, displayName: 'Deck PG' });
  const base = { accountId: acc.id, slot: 2, name: 'Red', format: 'standard', cards: DECK, keyCard: 'BS75-001', sleeve: { tint: 'jade' } };
  const first = await s.decks.put({ ...base, id: uid() });
  const again = await s.decks.put({ ...base, id: uid(), name: 'Red v2' });
  assert.equal(again.slot, 2);
  const list = await s.decks.list(acc.id);
  assert.equal(list.length, 1, 'the UNIQUE (account_id, slot) key keeps one live slot');
  assert.equal(list[0].name, 'Red v2');
  assert.deepEqual(list[0].sleeve, { tint: 'jade' });
  assert.equal(list[0].id, first.id, 'the upsert updates the existing row, it does not replace its id');
  assert.equal(await s.decks.remove(acc.id, 2), true); assert.equal(await s.decks.remove(acc.id, 2), false); assert.deepEqual(await s.decks.list(acc.id), []);
});

test('SP03 a match, its seats and its replay are recorded in one transaction', { skip: SKIP }, async () => {
  const s = await pg();
  const acc = await s.accounts.create({ id: uid(), email: `match-${uid().slice(0, 8)}@example.com`, displayName: 'Match PG' });
  const id = uid();
  const m = {
    id, roomCode: 'PG' + id.slice(0, 4), format: 'standard', seed: 11, deckA: DECK, deckB: { 'BS74-038': 3 },
    build: '0.106.0', winner: 'opponent', turns: 12,
    seats: [{ seat: 'player', accountId: acc.id, displayName: 'Match PG' }, { seat: 'opponent', displayName: 'CPU', isBot: true }],
    replay: { record: { v: 2, seed: 11, decisions: [] }, logHash: 'feedface' }
  };
  await s.matches.record(m);
  const back = await s.matches.get(id);
  assert.equal(back.format, 'standard');
  assert.equal(back.turns, 12);
  assert.equal(back.seats.length, 2);
  assert.equal(back.seats.find((x) => x.seat === 'opponent').isBot, true);
  assert.deepEqual(await s.matches.replay(id), { record: { v: 2, seed: 11, decisions: [] }, logHash: 'feedface' });
  const hist = await s.matches.listOf(acc.id, { limit: 5 });
  assert.ok(hist.some((h) => h.id === id), 'the match shows in the seat history');
  const { at, ...line } = hist.find((h) => h.id === id); assert.ok(Date.parse(at) > 0);
  assert.deepEqual(line, { id, format: 'standard', build: '0.106.0', winner: 'opponent', turns: 12, seat: 'player', vs: 'CPU', bot: true, replay: true }, 'the same line as the memory store');
  assert.equal(await s.matches.replay(uid()), null);
  await assert.rejects(() => s.matches.record({ ...m }), /duplicate key|already recorded/);
});

test('SP04 the Postgres store answers what the memory store answers (same contract)', { skip: SKIP }, async () => {
  const s = await pg(), mem = memoryStore();
  const email = `parity-${uid().slice(0, 8)}@example.com`;
  const shape = { id: uid(), email, displayName: 'Parity' };
  const a1 = await s.accounts.create({ ...shape });
  const a2 = await mem.accounts.create({ ...shape });
  assert.deepEqual(Object.keys(a1).sort(), Object.keys(a2).sort(), 'both stores return the same account fields');
  const d = { id: uid(), accountId: a1.id, slot: 1, name: 'P', format: 'eternal', cards: DECK, keyCard: null, sleeve: null };
  const d1 = await s.decks.put({ ...d });
  const d2 = await mem.decks.put({ ...d, accountId: a2.id });
  assert.deepEqual(Object.keys(d1).sort(), Object.keys(d2).sort());
});

test('SP05 login tokens are single use and sessions are keyed by their hash', { skip: SKIP }, async () => {
  const s = await pg();
  const { hashToken } = await import('../../apps/server/src/accounts.mjs');
  const acc = await s.accounts.create({ id: uid(), email: `login-${uid().slice(0, 8)}@example.com`, displayName: 'Login PG' });
  const raw = 'token-' + uid();
  const hash = hashToken(raw), later = new Date(Date.now() + 60_000).toISOString(), past = new Date(Date.now() - 60_000).toISOString();
  await s.auth.putLogin({ tokenHash: hash, accountId: acc.id, expiresAt: later });
  assert.equal(await s.auth.takeLogin(hash, new Date().toISOString()), acc.id, 'the first redemption works');
  assert.equal(await s.auth.takeLogin(hash, new Date().toISOString()), null, 'and the second does not');

  const expired = hashToken('expired-' + uid());
  await s.auth.putLogin({ tokenHash: expired, accountId: acc.id, expiresAt: new Date(Date.now() + 2000).toISOString() });
  assert.equal(await s.auth.takeLogin(expired, new Date(Date.now() + 5000).toISOString()), null, 'an expired link never redeems');

  const sess = hashToken('sess-' + uid());
  await s.auth.putSession({ tokenHash: sess, accountId: acc.id, expiresAt: later });
  assert.equal(await s.auth.session(sess, new Date().toISOString()), acc.id);
  assert.equal(await s.auth.session(sess, new Date(Date.now() + 120_000).toISOString()), null, 'a session past its TTL is refused');
  assert.equal(await s.auth.dropSession(sess), true);
  assert.equal(await s.auth.session(sess, new Date().toISOString()), null);

  // the FK keeps a token from pointing at nothing (delete cascades with the account)
  await assert.rejects(() => s.auth.putLogin({ tokenHash: hashToken('orphan-' + uid()), accountId: uid(), expiresAt: later }), /foreign key|violates/i);
});

test('SP06 Google id, rename and delete: sessions and decks go, a finished match stays without the name', { skip: SKIP }, async () => {
  const s = await pg(), googleId = '1' + uid().replace(/\D/g, '').padEnd(12, '7').slice(0, 12), id = uid();
  await s.accounts.create({ id, googleId, displayName: 'Player 1234' });
  assert.equal((await s.accounts.byLogin({ googleId })).id, id);
  assert.equal((await s.accounts.rename(id, 'Odin G')).displayName, 'Odin G');
  await assert.rejects(() => s.accounts.create({ id: uid(), googleId, displayName: 'Dup' }), /duplicate key/);
  const m = await s.matches.record({ id: uid(), roomCode: 'GOOG1', format: 'standard', seed: 7, deckA: DECK, deckB: DECK, build: '0.271.0', winner: 'player', turns: 3,
    seats: [{ seat: 'player', accountId: id, displayName: 'Odin G' }, { seat: 'opponent', displayName: 'CPU', isBot: true }], replay: { record: { v: 2 }, logHash: 'deadbeef' } });
  await s.auth.putSession({ tokenHash: 'a'.repeat(64), accountId: id, expiresAt: new Date(Date.now() + 60000).toISOString() });
  assert.equal(await s.accounts.remove(id), true);
  assert.equal(await s.accounts.get(id), null);
  assert.equal(await s.auth.session('a'.repeat(64)), null);
  const seat = (await s.matches.get(m.id)).seats.find((x) => x.seat === 'player');
  assert.equal(seat.accountId, null); assert.equal(seat.displayName, 'Player');
});

test('SP07 migrate(): nothing to do after db/migrate.sh (same checksums); every migration on an empty schema, once', { skip: SKIP }, async () => {
  const s = await pg();
  assert.deepEqual(await s.migrate(), [], 'the shell runner and the server agree on what is applied');
  const { pgStore } = await import('../../apps/server/src/store-pg.mjs'), { default: PG } = await import('pg');
  const c = new PG.Client({ connectionString: process.env.DATABASE_URL }), schema = 'fresh_' + uid().slice(0, 8);
  await c.connect(); await c.query(`CREATE SCHEMA ${schema}`);
  const f = await pgStore({ connectionString: process.env.DATABASE_URL + `?options=-c%20search_path%3D${schema}` });
  try {
    assert.ok((await f.migrate()).includes('0003_google.sql'));
    assert.deepEqual(await f.migrate(), []);
  } finally { await f.close(); await c.query(`DROP SCHEMA ${schema} CASCADE`); await c.end(); }
});
