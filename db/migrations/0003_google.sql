-- 0003_google.sql - Google sign-in (2026-12-24). google_id is the OpenID "sub" of the Google account: stable, and not an
-- email address, so no email is asked for or stored. An account must stay reachable by one of the three ways in.

BEGIN;

ALTER TABLE accounts ADD COLUMN IF NOT EXISTS google_id text UNIQUE;
ALTER TABLE accounts DROP CONSTRAINT IF EXISTS accounts_check;
ALTER TABLE accounts ADD CONSTRAINT accounts_check CHECK (email IS NOT NULL OR discord_id IS NOT NULL OR google_id IS NOT NULL);

COMMIT;
