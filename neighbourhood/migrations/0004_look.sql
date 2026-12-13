-- How each flat's avatar looks when it visits: a few small numbers, as JSON. Empty for flats
-- shared by an older app, which then get a look made up from their id.
ALTER TABLE flats ADD COLUMN look_json TEXT NOT NULL DEFAULT '';
