/* ---------------------------------------------------------------------
   STORE, Postgres binding (roadmap M7 step 2)

   The same calls as memoryStore() in store.mjs, against the schema in
   db/migrations/0001_init.sql. `pg` is imported lazily and only here, so the
   rest of the server (and every test that does not set DATABASE_URL) never
   needs the package installed - the plan keeps npm installs in CI.

   Two rules that keep this thin:
     * the checks of store.mjs run first, so a bad call fails with the same
       message on both implementations (the SQL CHECKs stay as the last word);
     * writes of one match (the row, its two seats and the replay) are one
       transaction, so a half-recorded match cannot exist.
   --------------------------------------------------------------------- */
import { readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { checkAccount, checkDeckSlot, checkMatch, checkAuthRow } from './store.mjs';

const clone = (v) => JSON.parse(JSON.stringify(v));

/** Load `pg` on first use with an error that says what to do. */
async function loadPg() {
  try { return await import('pg'); } catch (e) {
    throw new Error("store-pg: the 'pg' package is not installed (npm install --no-save pg); the memory store needs no package");
  }
}

/**
 * @param {{ connectionString?: string, ssl?: boolean|object }} opts
 * @returns the store contract of store.mjs
 */
export async function pgStore({ connectionString = process.env.DATABASE_URL, ssl = false } = {}) {
  if (!connectionString) throw new Error('store-pg: no connection string (set DATABASE_URL or pass connectionString)');
  const { Pool } = await loadPg();
  const pool = new Pool({ connectionString, ssl });
  pool.on('error', e => console.error('[store] idle database connection lost: ' + e.message));      // the host closes idle connections; without a listener that ends the process and every match
  const q = (text, params) => pool.query(text, params);
  const tx = async (fn) => {
    const c = await pool.connect();
    try { await c.query('BEGIN'); const out = await fn((t, p) => c.query(t, p)); await c.query('COMMIT'); return out; }
    catch (e) { try { await c.query('ROLLBACK'); } catch (x) { /* the connection is gone */ } throw e; }
    finally { c.release(); }
  };
  const row = (r) => (r.rows.length ? r.rows[0] : null);
  const account = (r) => (r ? { id: r.id, email: r.email, discordId: r.discord_id, googleId: r.google_id, displayName: r.display_name } : null);
  const COLS = 'id, email, discord_id, google_id, display_name';
  const slot = (r) => ({ id: r.id, accountId: r.account_id, slot: r.slot, name: r.name, format: r.format, cards: r.cards, keyCard: r.key_card, sleeve: r.sleeve });

  return {
    kind: 'postgres',
    /** Apply db/migrations/*.sql that are not recorded yet: the same table, order and checksum rule as db/migrate.sh, for a host without psql. */
    async migrate(dir = fileURLToPath(new URL('../../../db/migrations/', import.meta.url))) {
      const done = [], c = await pool.connect();
      try {
        await c.query("SELECT pg_advisory_lock(hashtext('aeterna_migrations'))");
        await c.query('CREATE TABLE IF NOT EXISTS schema_migrations (version integer PRIMARY KEY, name text NOT NULL, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())');
        for (const f of readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) {
          const sql = readFileSync(dir + f, 'utf8'), sum = createHash('sha256').update(sql).digest('hex'), version = Number(f.split('_')[0]);
          const have = row(await c.query('SELECT checksum FROM schema_migrations WHERE version = $1', [version]));
          if (have && have.checksum !== sum) throw new Error(`store-pg: ${f} was applied with another content; write a new migration instead of editing an applied one`);
          if (have) continue;
          await c.query(sql);
          await c.query('INSERT INTO schema_migrations (version, name, checksum) VALUES ($1,$2,$3)', [version, f, sum]);
          done.push(f);
        }
      } finally { try { await c.query("SELECT pg_advisory_unlock(hashtext('aeterna_migrations'))"); } catch (e) { /* the connection is gone */ } c.release(); }
      return done;
    },
    /** Close the pool (the server calls this on shutdown; tests call it in after()). */
    async close() { await pool.end(); },
    accounts: {
      async create(a) {
        const acc = { email: null, discordId: null, googleId: null, ...checkAccount(a) };
        const r = await q(`INSERT INTO accounts (id, email, discord_id, google_id, display_name) VALUES ($1,$2,$3,$4,$5) RETURNING ${COLS}`, [acc.id, acc.email, acc.discordId, acc.googleId, acc.displayName]);
        return account(row(r));
      },
      async byLogin({ email = null, discordId = null, googleId = null } = {}) {
        if (!email && !discordId && !googleId) return null;
        const r = await q(`SELECT ${COLS} FROM accounts
                           WHERE ($1::text IS NOT NULL AND email = $1::text) OR ($2::text IS NOT NULL AND discord_id = $2::text)
                              OR ($3::text IS NOT NULL AND google_id = $3::text) LIMIT 1`, [email, discordId, googleId]);
        return account(row(r));
      },
      async get(id) {
        const r = await q(`SELECT ${COLS} FROM accounts WHERE id = $1`, [id]);
        return account(row(r));
      },
      async rename(id, displayName) {
        const r = await q(`UPDATE accounts SET display_name = $2, updated_at = now() WHERE id = $1 RETURNING ${COLS}`, [id, displayName]);
        return account(row(r));
      },
      async remove(id) {
        await q("UPDATE match_seats SET display_name = 'Player' WHERE account_id = $1", [id]);
        return (await q('DELETE FROM accounts WHERE id = $1', [id])).rowCount > 0;
      },      // sessions, links and decks go with it (ON DELETE CASCADE)
    },
    decks: {
      async put(d) {
        const s = { keyCard: null, sleeve: null, ...checkDeckSlot(d) };
        // one live row per (account, slot): the UNIQUE key plus an upsert keeps slot semantics
        const r = await q(`INSERT INTO deck_slots (id, account_id, slot, name, format, cards, key_card, sleeve)
                           VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
                           ON CONFLICT (account_id, slot) DO UPDATE
                             SET name = EXCLUDED.name, format = EXCLUDED.format, cards = EXCLUDED.cards,
                                 key_card = EXCLUDED.key_card, sleeve = EXCLUDED.sleeve, updated_at = now()
                           RETURNING id, account_id, slot, name, format, cards, key_card, sleeve`,
          [s.id, s.accountId, s.slot, s.name, s.format, s.cards, s.keyCard, s.sleeve]);
        return slot(row(r));
      },
      async list(accountId) {
        const r = await q('SELECT id, account_id, slot, name, format, cards, key_card, sleeve FROM deck_slots WHERE account_id = $1 ORDER BY slot', [accountId]);
        return r.rows.map(slot);
      },
      async remove(accountId, slotNo) { return (await q('DELETE FROM deck_slots WHERE account_id = $1 AND slot = $2', [accountId, slotNo])).rowCount > 0; },
    },
    // login tokens and sessions: hashes only, expiry checked by the query that reads them
    auth: {
      async putLogin(r) {
        const row = checkAuthRow(r, 'login token');
        await q('INSERT INTO login_tokens (token_hash, account_id, expires_at) VALUES ($1,$2,$3)', [row.tokenHash, row.accountId, row.expiresAt]);
        return { tokenHash: row.tokenHash, accountId: row.accountId, expiresAt: row.expiresAt };
      },
      /** Single use: the UPDATE is the gate, so two parallel clicks cannot both log in. */
      async takeLogin(tokenHash, nowIso = new Date().toISOString()) {
        const r = await q(`UPDATE login_tokens SET used_at = $2
                           WHERE token_hash = $1 AND used_at IS NULL AND expires_at > $2::timestamptz
                           RETURNING account_id`, [tokenHash, nowIso]);
        return r.rows.length ? r.rows[0].account_id : null;
      },
      async putSession(r) {
        const row = checkAuthRow(r, 'session');
        await q('INSERT INTO sessions (token_hash, account_id, expires_at) VALUES ($1,$2,$3)', [row.tokenHash, row.accountId, row.expiresAt]);
        return { tokenHash: row.tokenHash, accountId: row.accountId, expiresAt: row.expiresAt };
      },
      async session(tokenHash, nowIso = new Date().toISOString()) {
        const r = await q('SELECT account_id FROM sessions WHERE token_hash = $1 AND expires_at > $2::timestamptz', [tokenHash, nowIso]);
        return r.rows.length ? r.rows[0].account_id : null;
      },
      async dropSession(tokenHash) {
        const r = await q('DELETE FROM sessions WHERE token_hash = $1', [tokenHash]);
        return r.rowCount > 0;
      },
      async dropAccountSessions(accountId) {
        const r = await q('DELETE FROM sessions WHERE account_id = $1', [accountId]);
        return r.rowCount;
      },
    },
    matches: {
      async record(m) {
        const match = checkMatch(m);
        return tx(async (t) => {
          await t(`INSERT INTO matches (id, room_code, format, seed, deck_a, deck_b, key_a, key_b, build, winner, turns)
                   VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
            [match.id, match.roomCode || null, match.format, match.seed, match.deckA, match.deckB, match.keyA || null, match.keyB || null, match.build, match.winner || null, match.turns == null ? null : match.turns]);
          for (const s of match.seats) {
            await t('INSERT INTO match_seats (match_id, seat, account_id, display_name, is_bot) VALUES ($1,$2,$3,$4,$5)',
              [match.id, s.seat, s.accountId || null, s.displayName, s.isBot === true]);
          }
          if (match.replay) await t('INSERT INTO match_replays (match_id, record, log_hash) VALUES ($1,$2,$3)', [match.id, match.replay.record, match.replay.logHash]);
          return clone(match);
        });
      },
      async get(id) {
        const r = await q(`SELECT m.id, m.room_code, m.format, m.seed, m.deck_a, m.deck_b, m.key_a, m.key_b, m.build, m.winner, m.turns,
                                  COALESCE(json_agg(json_build_object('seat', s.seat, 'accountId', s.account_id, 'displayName', s.display_name, 'isBot', s.is_bot)) FILTER (WHERE s.seat IS NOT NULL), '[]') AS seats
                           FROM matches m LEFT JOIN match_seats s ON s.match_id = m.id WHERE m.id = $1 GROUP BY m.id`, [id]);
        if (!r.rows.length) return null;
        const x = r.rows[0];
        return { id: x.id, roomCode: x.room_code, format: x.format, seed: x.seed, deckA: x.deck_a, deckB: x.deck_b, keyA: x.key_a, keyB: x.key_b, build: x.build, winner: x.winner, turns: x.turns, seats: x.seats };
      },
      async listOf(accountId, { limit = 20 } = {}) {
        const n = Math.max(1, Math.min(100, limit));
        const r = await q(`SELECT m.id, m.format, m.build, m.winner, m.turns, m.started_at AS at, s.seat, o.display_name AS vs, o.is_bot AS bot,
                                  EXISTS (SELECT 1 FROM match_replays p WHERE p.match_id = m.id) AS replay
                           FROM matches m JOIN match_seats s ON s.match_id = m.id JOIN match_seats o ON o.match_id = m.id AND o.seat <> s.seat
                           WHERE s.account_id = $1 ORDER BY m.started_at DESC LIMIT $2`, [accountId, n]);
        return r.rows.map((x) => ({ ...x, at: new Date(x.at).toISOString() }));
      },
      async replay(id) {
        const r = await q('SELECT record, log_hash FROM match_replays WHERE match_id = $1', [id]);
        if (!r.rows.length) return null;
        return { record: r.rows[0].record, logHash: r.rows[0].log_hash };
      },
    },
  };
}
