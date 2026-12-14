-- Small gestures between neighbours: a wave, a sticker or a gift plant. Only the kind (one of a
-- fixed list) and the two flat ids are kept, and not for long: the service drops them after two
-- weeks, and a flat's gestures go with it when it's deleted.
CREATE TABLE gestures (
  id        TEXT PRIMARY KEY,
  from_flat TEXT NOT NULL,
  to_flat   TEXT NOT NULL,
  kind      TEXT NOT NULL,
  at        INTEGER NOT NULL
);
CREATE INDEX gestures_to ON gestures (to_flat, at);
CREATE INDEX gestures_from ON gestures (from_flat, at);
CREATE INDEX gestures_at ON gestures (at);
