import type { SQLiteDatabase } from 'expo-sqlite';
import Storage from 'expo-sqlite/kv-store';
import { initialSchema, meterList, tariffSchema, backupSchema, backupVersion } from './schema';
import type { Tariff } from '../statistics';

export type Meter = {
  id: number;
  name: string;
  unit: string;
  category: string;
  scaling: number;
  calculation_mode: string;
  currency: string;
  value: number | null;
  recorded_at: string | null;
};
export type Reading = {
  id: number;
  value: number;
  recorded_at: string;
  notes: string | null;
};

export async function initialize(db: SQLiteDatabase) {
  await db.execAsync('PRAGMA foreign_keys = ON');
  const version = await db.getFirstAsync<{user_version: number}>('PRAGMA user_version');
  if (version?.user_version === backupVersion) return;
  if (!version || ![0, 1, 2].includes(version.user_version)) throw new Error('Unsupported database version');
  const legacyTheme = await Storage.getItem('theme');
  await db.withTransactionAsync(async () => {
    if (version.user_version === 0) await db.execAsync(initialSchema);
    if (version.user_version < 2) await db.execAsync(tariffSchema);
    await db.execAsync(backupSchema);
    if (legacyTheme === 'dark' || legacyTheme === 'light') {
      await db.runAsync("INSERT INTO preferences(key,value) VALUES ('theme',?)", legacyTheme);
    }
  });
}

export async function tariffFor(db: SQLiteDatabase, id: number) {
  return db.getFirstAsync<Tariff>('SELECT unit_price,fixed_cost,fixed_period FROM meter_tariffs WHERE meter_id=?', id);
}

export async function saveTariff(db: SQLiteDatabase, id: number, tariff: Tariff) {
  await db.runAsync(
    `INSERT INTO meter_tariffs(meter_id,unit_price,fixed_cost,fixed_period) VALUES (?,?,?,?)
     ON CONFLICT(meter_id) DO UPDATE SET unit_price=excluded.unit_price,
       fixed_cost=excluded.fixed_cost,fixed_period=excluded.fixed_period`,
    id, tariff.unit_price, tariff.fixed_cost, tariff.fixed_period);
}

export function listMeters(db: SQLiteDatabase) {
  return db.getAllAsync<Meter>(meterList);
}

export async function listDashboardMeters(db: SQLiteDatabase) {
  const meters = await listMeters(db);
  const preference = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM preferences WHERE key='meter_order' AND json_valid(value)");
  if (!preference) return meters;
  const order: unknown = JSON.parse(preference.value);
  if (!Array.isArray(order)) return meters;
  const positions = new Map<number, number>();
  order.forEach((id, index) => {
    if (Number.isSafeInteger(id) && !positions.has(id)) positions.set(id, index);
  });
  return meters.sort((a, b) =>
    (positions.get(a.id) ?? order.length) - (positions.get(b.id) ?? order.length));
}

export async function saveMeterOrder(db: SQLiteDatabase, ids: number[]) {
  await db.runAsync("INSERT OR REPLACE INTO preferences(key,value) VALUES ('meter_order',?)", JSON.stringify(ids));
}

export function history(db: SQLiteDatabase, id: number) {
  return db.getAllAsync<Reading>(
    'SELECT * FROM readings WHERE meter_id = ? ORDER BY recorded_at DESC', id);
}

export function latestReading(db: SQLiteDatabase, id: number) {
  return db.getAllAsync<Pick<Reading, 'recorded_at' | 'value'>>(
    'SELECT recorded_at,value FROM readings WHERE meter_id=? ORDER BY recorded_at DESC LIMIT 1', id);
}

export function addMeter(db: SQLiteDatabase, name: string, category: string, unit: string) {
  return db.runAsync('INSERT INTO meters(name, category, unit) VALUES (?, ?, ?)',
    name.trim(), category, unit.trim());
}

export function addReading(db: SQLiteDatabase, id: number, time: string, value: number, notes: string) {
  return db.runAsync(
    `INSERT INTO readings(meter_id, recorded_at, value, notes) VALUES (?, ?, ?, ?)
     ON CONFLICT(meter_id, recorded_at) DO NOTHING`, id, time, value, notes.trim() || null);
}

export async function editMeter(db: SQLiteDatabase, id: number, name: string, category: string, unit: string) {
  const result = await db.runAsync(
    'UPDATE meters SET name=?, category=?, unit=?, updated_at=CURRENT_TIMESTAMP WHERE id=?',
    name.trim(), category, unit.trim(), id);
  if (!result.changes) throw new Error('Missing meter');
}

export async function editReading(db: SQLiteDatabase, meter: number, reading: number,
  time: string, value: number, notes: string) {
  return db.runAsync(
    `UPDATE readings SET recorded_at=?, value=?, notes=?, updated_at=CURRENT_TIMESTAMP
     WHERE id=? AND meter_id=? AND NOT EXISTS (
       SELECT 1 FROM readings WHERE meter_id=? AND recorded_at=? AND id<>?
     )`, time, value, notes.trim() || null, reading, meter, meter, time, reading);
}

export async function remove(db: SQLiteDatabase, meter: number, reading?: number) {
  // A single DELETE also removes child readings atomically via ON DELETE CASCADE.
  const result = reading === undefined
    ? await db.runAsync('DELETE FROM meters WHERE id=?', meter)
    : await db.runAsync('DELETE FROM readings WHERE meter_id=? AND id=?', meter, reading);
  if (!result.changes) throw new Error('Missing record');
}
