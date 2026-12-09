-- Coles specials searches, kept for the check (Wednesday or Saturday) they were made in. The key
-- is a hash of the postcode and the words; nothing says who asked.
CREATE TABLE searches (
  key TEXT PRIMARY KEY,
  slot TEXT NOT NULL,
  items_json TEXT NOT NULL
);
