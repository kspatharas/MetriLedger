import { compareMonths, compareYear, dailyRates, summarize } from '../src/statistics.ts';

test('annual comparison uses twelve completed months and totals only paired coverage', () => {
  const readings = [
    { recorded_at: '2025-11-01T00:00:00', value: 0 },
    { recorded_at: '2025-12-01T00:00:00', value: 30 },
    { recorded_at: '2026-11-01T00:00:00', value: 50 },
    { recorded_at: '2026-12-02T00:00:00', value: 112 },
  ];
  const result = compareYear(readings, 1, 0);
  assert.equal(result.rows.length, 12);
  assert.equal(result.rows[11].from, Date.UTC(2026, 10, 1));
  assert.equal(result.count, 1);
  assert.equal(result.previous, 30);
  assert.equal(result.current, 60);
  assert.equal(compareYear(readings, 1, 1).rows[11].from, Date.UTC(2025, 10, 1));
});
import { compare } from '../src/compare.ts';
import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { formatDuration, inRange, matches, parseReading, localTime, withChanges } from '../src/domain.ts';

test('history compares consecutive readings before filtering, including leap day', () => {
  const history = withChanges([
    { recorded_at: '2024-03-01T10:00:00', value: 10 },
    { recorded_at: '2024-03-01T08:00:00', value: 12 },
    { recorded_at: '2024-02-28T08:00:00', value: 7.5 },
  ]);
  assert.deepEqual(history.map(entry => entry.change), [
    { minutes: 120, delta: -2 }, { minutes: 2880, delta: 4.5 }, null,
  ]);
});

test('history shows elapsed days, hours and minutes', () => {
  const [latest] = withChanges([
    { recorded_at: '2026-12-12T10:00:00', value: 12 },
    { recorded_at: '2026-12-11T08:00:00', value: 10 },
  ]);
  assert.equal(formatDuration(latest.change.minutes), '1 μέρα 2 ώρες');
  assert.equal(formatDuration(61), '1 ώρα 1 λεπτό');
  assert.equal(formatDuration(2880), '2 μέρες');
  assert.equal(formatDuration(45), '45 λεπτά');
});
import { restoreSql } from '../src/database/backupSql.ts';
import { backupIdentity, backupSchema, backupVersion, initialSchema, meterList, tariffSchema } from '../src/database/schema.ts';

test('local dates and decimal inputs', () => {
  assert.equal(localTime(new Date(2026, 0, 9, 8, 3)), '2026-01-09T08:03:00');
  for (const raw of ['12,25', '12.25']) assert.equal(parseReading(raw), 12.25);
  for (const raw of ['', '-3', '1,2.3', 'NaN']) assert.equal(parseReading(raw), null);
  assert.equal(parseReading('0'), 0);
});

test('persistence, chronological order, unique timestamps and references', t => {
  const dir = mkdtempSync(join(tmpdir(), 'metriledger-'));
  const path = join(dir, 'test.db');
  let db = new DatabaseSync(path);
  t.after(() => {
    db.close();
    rmSync(dir, {recursive: true});
  });
  db.exec(initialSchema);
  db.exec("INSERT INTO meters(name,category,unit) VALUES ('Νερό','water','m³'),('Αέριο','gas','m³')");
  const insert = db.prepare('INSERT INTO readings(meter_id, recorded_at, value) VALUES (?,?,?)');
  const time = '2026-01-09T08:03:00';
  insert.run(1, time, 12.25);
  insert.run(1, '2026-01-09T07:03:00', 11);
  insert.run(2, time, 5);
  assert.throws(() => insert.run(1, time, 15), /UNIQUE/);
  assert.throws(() => insert.run(3, time, 15), /FOREIGN KEY/);
  db.close();
  db = new DatabaseSync(path);
  assert.deepEqual(db.prepare(meterList).all().map(row => row.value), [5, 12.25]);
  assert.equal(db.prepare('SELECT count(*) AS total FROM readings').get().total, 3);
});

test('inclusive date filters and Greek text search', () => {
  assert.ok(matches('Θέρμανση σπιτιού', '  ΘΕΡΜΑΝΣΗ '));
  assert.ok(matches('Μετρητής', 'ΜΕΤΡΗΤΗΣ'));
  assert.ok(!matches('Αέριο', 'ρεύμα'));
  assert.ok(inRange('2026-01-02T23:59:59', '2026-01-02', '2026-01-02'));
  assert.ok(!inRange('2026-01-01T23:59:59', '2026-01-02'));
  assert.ok(!inRange('2026-01-03T00:00:00', undefined, '2026-01-02'));
});

test('ECAS overlap is scoped to the selected meter and preserves differences', () => {
  const date = '2026-12-01T10:00:00';
  const existing = [{ meter_id: 7, recorded_at: date, value: 42, notes: null }];
  const first = { meterid: 1, date, value: 42, comment: null };
  const next = { ...first, date: '2026-12-02T10:00:00', value: 45 };
  const result = compare([first, next], existing, { 1: 7 });
  assert.equal(result.duplicates, 1);
  assert.deepEqual(result.additions, [next]);
  assert.equal(compare([first], existing, {}).additions.length, 1);
  assert.equal(compare([first], existing, { 1: 8 }).additions.length, 1);
  for (const changed of [{ ...first, value: 40 }, { ...first, comment: 'check' }]) {
    assert.deepEqual(compare([changed], existing, { 1: 7 }).conflicts, [changed]);
  }
});

test('consumption is prorated across month boundaries and a reset leaves a gap', () => {
  const reading = (recorded_at, value) => ({ recorded_at, value });
  const result = summarize([
    reading('2024-02-29T12:00:00', 50),
    reading('2024-03-01T12:00:00', 60),
    reading('2024-03-02T12:00:00', 2),
  ], 'month', 2, { unit_price: 0.2, fixed_cost: 24, fixed_period: 'day' });
  assert.equal(result.length, 2);
  assert.deepEqual(result.map(bucket => bucket.consumption), [10, 10]);
  assert.deepEqual(result.map(bucket => bucket.cost), [14, 14]);
  assert.deepEqual(result.map(bucket => bucket.interrupted), [false, true]);
  assert.ok(result.every(bucket => bucket.partial && bucket.coveredDays === 0.5));
});

test('full weeks start on Monday and zero consumption remains a valid result', () => {
  const result = summarize([
    { recorded_at: '2026-01-05T00:00:00', value: 10 },
    { recorded_at: '2026-01-12T00:00:00', value: 10 },
  ], 'week', 1);
  assert.equal(result.length, 1);
  assert.equal(result[0].consumption, 0);
  assert.equal(result[0].partial, false);
  assert.equal(result[0].cost, null);
});

test('full restore preserves readings, tariffs, import metadata and theme', t => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(initialSchema + tariffSchema + backupSchema);
  assert.equal(db.prepare('PRAGMA application_id').get().application_id, backupIdentity);
  assert.equal(db.prepare('PRAGMA user_version').get().user_version, backupVersion);
  db.exec(`
    ATTACH ':memory:' AS incoming;
    CREATE TABLE incoming.meters AS SELECT * FROM main.meters;
    CREATE TABLE incoming.readings AS SELECT * FROM main.readings;
    CREATE TABLE incoming.meter_tariffs AS SELECT * FROM main.meter_tariffs;
    CREATE TABLE incoming.ecas_sources AS SELECT * FROM main.ecas_sources;
    CREATE TABLE incoming.ecas_meters AS SELECT * FROM main.ecas_meters;
    CREATE TABLE incoming.preferences AS SELECT * FROM main.preferences;
    INSERT INTO main.meters(name,category,unit) VALUES ('Previous','gas','m³');
    INSERT INTO incoming.meters(id,name,category,unit,scaling,currency,calculation_mode,created_at,updated_at)
      VALUES (7,'Restored','water','m³',1,'EUR','cumulative','2026-01-01','2026-01-01');
    INSERT INTO incoming.readings(id,meter_id,recorded_at,value,created_at,updated_at)
      VALUES (1,7,'2026-01-01T10:00:00',123,'2026-01-01','2026-01-01');
    INSERT INTO incoming.meter_tariffs VALUES (7,0.25,4,'month');
    INSERT INTO incoming.preferences VALUES ('theme','dark');
    INSERT INTO incoming.ecas_sources VALUES (1,x'CAFE','2026-01-01');
    INSERT INTO incoming.ecas_meters VALUES (1,9,7);
    BEGIN;
  `);
  db.exec(restoreSql);
  db.exec('COMMIT');
  assert.equal(db.prepare(meterList).get().value, 123);
  assert.equal(db.prepare('SELECT fixed_cost FROM meter_tariffs').get().fixed_cost, 4);
  assert.equal(db.prepare('SELECT value FROM preferences').get().value, 'dark');
  assert.equal(db.prepare('SELECT new_id FROM ecas_meters').get().new_id, 7);
  db.exec("UPDATE incoming.meters SET name=''; BEGIN;");
  assert.throws(() => db.exec(restoreSql), /CHECK/);
  db.exec('ROLLBACK');
  assert.equal(db.prepare(meterList).get().name, 'Restored');
});

test('consumption rate uses elapsed days and leaves gaps for resets', () => {
  const values = dailyRates([
    { recorded_at: '2026-12-05T08:00:00', value: 2 },
    { recorded_at: '2026-12-03T08:00:00', value: 24 },
    { recorded_at: '2026-12-01T08:00:00', value: 10 },
  ], 1);
  assert.deepEqual(values.map(point => point.value), [7, null]);
});

test('year-over-year comparison prorates the same elapsed part of both months', () => {
  const values = compareMonths([
    { recorded_at: '2025-12-01T00:00:00', value: 100 },
    { recorded_at: '2026-01-01T00:00:00', value: 131 },
    { recorded_at: '2026-12-01T00:00:00', value: 200 },
    { recorded_at: '2026-12-11T00:00:00', value: 220 },
  ], 1);
  assert.equal(values.previous.value, 10);
  assert.equal(values.current.value, 20);
  assert.ok(values.current.complete && values.previous.complete);
});
