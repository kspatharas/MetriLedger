import { compare, type Targets } from '../compare';
import { File } from 'expo-file-system';
import { backupDatabaseAsync, deserializeDatabaseAsync, openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

type Meter = { _id: number; name: string; units: string; comment: string | null };
type Reading = { _id: number; meterid: number; date: string; value: number; comment: string | null };

export type Preview = {
  name: string;
  meters: Meter[];
  readings: Reading[];
  original: Uint8Array;
};

function validDate(date: string) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(date)) return false;
  const parsed = new Date(date + 'Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 19) === date;
}

export async function inspect(uri: string, name: string): Promise<Preview> {
  const file = new File(uri);
  try {
    if (file.size > 16 * 1024 * 1024) throw new Error('Το όριο εισαγωγής είναι 16 MB.');
    const original = await file.bytes();
    if (String.fromCharCode(...original.slice(0, 16)) !== 'SQLite format 3\0') {
      throw new Error('Επίλεξε αρχείο SQLite από το ECAS.');
    }
    const source = await deserializeDatabaseAsync(original);
    try {
      await source.execAsync('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON;');
      const tables = await source.getAllAsync(
        "SELECT name FROM pragma_table_list WHERE schema='main' AND type='table' AND name IN ('meter','reading')");
      const integrity = await source.getFirstAsync<{integrity_check: string}>('PRAGMA integrity_check');
      if (tables.length !== 2 || integrity?.integrity_check !== 'ok') throw new Error();
      const meters = await source.getAllAsync<Meter>(
        `SELECT _id, name, COALESCE(NULLIF(trim(CAST(units AS TEXT)), ''), 'μον.') AS units, comment
         FROM meter`);
      const readings = await source.getAllAsync<Reading>(
        'SELECT _id,meterid,date,value,comment FROM reading ORDER BY date');
      validate(meters, readings);
      return { name, meters, readings, original };
    } finally {
      await source.closeAsync();
    }
  } finally {
    if (file.exists) file.delete();
  }
}

export function validate(meters: Meter[], readings: Reading[]) {
  const ids = new Set<number>();
  const times = new Set<string>();
  if (!meters.length) throw new Error();
  for (const meter of meters) {
    if (!Number.isSafeInteger(meter._id) || ids.has(meter._id) ||
        !meter.name?.trim() || !meter.units?.trim()) throw new Error();
    ids.add(meter._id);
  }
  for (const row of readings) {
    const key = row.meterid + '/' + row.date;
    const value = Number(row.value);
    if (!ids.has(row.meterid) || !validDate(row.date) || times.has(key) ||
        row.value == null || !String(row.value).trim() || !Number.isFinite(value) || value < 0) {
      throw new Error();
    }
    row.value = value;
    times.add(key);
  }
}

export async function existingReadings(db: SQLiteDatabase) {
  return db.getAllAsync<{ meter_id: number; recorded_at: string; value: number; notes: string | null }>(
    'SELECT meter_id,recorded_at,value,notes FROM readings');
}

export async function importEcas(db: SQLiteDatabase, preview: Preview, targets: Targets) {
  const selected = Object.values(targets).filter(id => id !== undefined);
  if (new Set(selected).size !== selected.length) throw new Error('conflict');
  let inserted = 0;
  const backup = await openDatabaseAsync('before-ecas-' + Date.now() + '.db');
  try {
    await backupDatabaseAsync({ sourceDatabase: db, destDatabase: backup });
  } finally {
    await backup.closeAsync();
  }

  await db.withExclusiveTransactionAsync(async tx => {
    await tx.execAsync(`CREATE TABLE IF NOT EXISTS ecas_sources (
      id INTEGER PRIMARY KEY, original BLOB NOT NULL, imported_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS ecas_meters (
      source_id INTEGER NOT NULL, old_id INTEGER NOT NULL, new_id INTEGER NOT NULL,
      PRIMARY KEY(source_id,old_id)
    );`);
    const duplicate = await tx.getFirstAsync('SELECT id FROM ecas_sources WHERE original=?', preview.original);
    if (duplicate) throw new Error('duplicate');
    const plan = compare(preview.readings, await existingReadings(tx), targets);
    if (plan.conflicts.length) throw new Error('conflict');
    const batch = await tx.runAsync('INSERT INTO ecas_sources(original) VALUES (?)', preview.original);
    const mapping = new Map<number, number>();
    for (const meter of preview.meters) {
      let id = targets[meter._id];
      if (id === undefined) {
        const result = await tx.runAsync(
          `INSERT INTO meters(name,unit,notes,category,calculation_mode) VALUES (?,?,?,'other','unsupported')`,
          meter.name, meter.units, meter.comment);
        id = result.lastInsertRowId;
      } else {
        const target = await tx.getFirstAsync(
          'SELECT id FROM meters WHERE id=? AND unit=? AND archived_at IS NULL', id, meter.units);
        if (!target) throw new Error('conflict');
      }
      mapping.set(meter._id, id);
      await tx.runAsync('INSERT INTO ecas_meters VALUES (?,?,?)', batch.lastInsertRowId, meter._id, id);
    }
    for (const row of plan.additions) {
      await tx.runAsync('INSERT INTO readings(meter_id,recorded_at,value,notes) VALUES (?,?,?,?)',
        mapping.get(row.meterid)!, row.date, row.value, row.comment);
      inserted++;
    }
  });
  return inserted;
}
