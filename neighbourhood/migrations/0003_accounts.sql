-- Accounts, for keeping a home's lists in the cloud (src/cloud.ts). No password, and no email
-- address in the clear: the address is encrypted, and found by an HMAC of it; a password is
-- checked against an HMAC of what the app made from it. The lists themselves are in each home's
-- Durable Object, encrypted.
CREATE TABLE accounts (
  id TEXT PRIMARY KEY,
  email_mac TEXT NOT NULL UNIQUE,
  email_sealed TEXT NOT NULL,
  salt TEXT NOT NULL,
  verifier TEXT NOT NULL,
  home TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX accounts_by_home ON accounts (home);

-- signed-in devices; only a hash of each device's token
CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  account TEXT NOT NULL,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  seen_at INTEGER NOT NULL
);
CREATE INDEX sessions_by_account ON sessions (account);

-- codes for sharing a home, by their hash
CREATE TABLE home_invites (
  code_hash TEXT PRIMARY KEY,
  home TEXT NOT NULL,
  until INTEGER NOT NULL
);
CREATE INDEX home_invites_by_home ON home_invites (home);
