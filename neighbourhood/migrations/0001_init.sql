-- Public flat snapshots and the neighbourhoods they're shared in. Nothing personal lives here.
CREATE TABLE flats (
  id TEXT PRIMARY KEY,
  secret_hash TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  owned_json TEXT NOT NULL DEFAULT '{}',
  level INTEGER NOT NULL DEFAULT 1,
  updated_day TEXT NOT NULL
);

CREATE TABLE hoods (
  code TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE members (
  code TEXT NOT NULL,
  flat_id TEXT NOT NULL,
  PRIMARY KEY (code, flat_id)
);
CREATE INDEX members_by_flat ON members (flat_id);

-- request counts per address, for rate limits
CREATE TABLE rate (
  key TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  n INTEGER NOT NULL
);
