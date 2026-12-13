export const initialSchema = `
CREATE TABLE meters (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL CHECK(length(trim(name)) > 0),
  category TEXT NOT NULL,
  unit TEXT NOT NULL CHECK(length(trim(unit)) > 0),
  physical_unit TEXT,
  scaling REAL NOT NULL DEFAULT 1 CHECK(scaling > 0),
  color TEXT, notes TEXT, currency TEXT NOT NULL DEFAULT 'EUR',
  calculation_mode TEXT NOT NULL DEFAULT 'cumulative',
  archived_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE readings (
  id INTEGER PRIMARY KEY,
  meter_id INTEGER NOT NULL REFERENCES meters(id) ON DELETE CASCADE,
  recorded_at TEXT NOT NULL,
  value REAL NOT NULL CHECK(value >= 0),
  notes TEXT, color TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(meter_id, recorded_at)
);
PRAGMA user_version = 1;
`;

export const meterList = `
SELECT m.id, m.name, m.unit, m.category, m.scaling, m.calculation_mode, m.currency, r.value, r.recorded_at
FROM meters m LEFT JOIN readings r ON r.id = (
  SELECT id FROM readings WHERE meter_id = m.id ORDER BY recorded_at DESC LIMIT 1
)
WHERE m.archived_at IS NULL ORDER BY m.id DESC`;

export const tariffSchema = `
CREATE TABLE meter_tariffs (
  meter_id INTEGER PRIMARY KEY REFERENCES meters(id) ON DELETE CASCADE,
  unit_price REAL CHECK(unit_price >= 0),
  fixed_cost REAL CHECK(fixed_cost >= 0),
  fixed_period TEXT NOT NULL CHECK(fixed_period IN ('day', 'month', 'year'))
);
PRAGMA user_version = 2;
`;
export const backupIdentity = 0x4d4c4447;
export const backupVersion = 3;


export const backupSchema = `
CREATE TABLE IF NOT EXISTS ecas_sources (
  id INTEGER PRIMARY KEY, original BLOB NOT NULL, imported_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS ecas_meters (
  source_id INTEGER NOT NULL, old_id INTEGER NOT NULL, new_id INTEGER NOT NULL,
  PRIMARY KEY(source_id,old_id)
);
CREATE TABLE preferences (
  key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL
);
PRAGMA application_id = ${backupIdentity};
PRAGMA user_version = ${backupVersion};
`;
