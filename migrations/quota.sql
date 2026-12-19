-- One row shared across users, profiles and isolates. UTC windows.
CREATE TABLE IF NOT EXISTS model_budget (
  id INTEGER PRIMARY KEY CHECK(id = 1),
  minute INTEGER NOT NULL,
  day INTEGER NOT NULL,
  calls_min INTEGER NOT NULL,
  calls_day INTEGER NOT NULL
);
