import { File, Paths } from 'expo-file-system';
import {
  backupDatabaseAsync, openDatabaseAsync, type SQLiteDatabase,
} from 'expo-sqlite';
import { backupTableNames, restoreSql } from './backupSql';
import { backupIdentity, backupVersion } from './schema';

export async function makeSnapshot(db: SQLiteDatabase, recovery = false) {
  const name = (recovery ? 'BeforeRestore-' : 'MetriLedger-') +
    new Date().toISOString().replace(/[:.]/g, '-') + '.db';
  const directory = recovery ? Paths.document : Paths.cache;
  const file = new File(directory, name);
  try {
    const dest = await openDatabaseAsync(name, { useNewConnection: true }, directory.uri);
    try {
      await backupDatabaseAsync({ sourceDatabase: db, destDatabase: dest });
    } finally {
      await dest.closeAsync();
    }
    return file;
  } catch (error) {
    if (file.exists) file.delete();
    throw error;
  }
}

export async function inspectBackup(file: File) {
  if (!file.exists || file.size < 100) throw new Error('invalid');
  const source = await openDatabaseAsync(file.name, { useNewConnection: true }, file.parentDirectory.uri);
  try {
    await source.execAsync('PRAGMA trusted_schema=OFF; PRAGMA query_only=ON;');
    const identity = await source.getFirstAsync<{application_id: number}>('PRAGMA application_id');
    if (identity?.application_id !== backupIdentity) throw new Error('invalid');
    const version = await source.getFirstAsync<{user_version: number}>('PRAGMA user_version');
    if (version?.user_version !== backupVersion) throw new Error('version');
    const tables = await source.getAllAsync<{name: string}>(
      "SELECT name FROM pragma_table_list WHERE schema='main' AND type='table'");
    if (backupTableNames.some(name => !tables.some(table => table.name === name))) throw new Error('invalid');
    const integrity = await source.getFirstAsync<{integrity_check: string}>('PRAGMA integrity_check');
    if (integrity?.integrity_check !== 'ok' || await source.getFirstAsync('PRAGMA foreign_key_check')) {
      throw new Error('invalid');
    }
    return await source.getFirstAsync<{meters: number; readings: number; tariffs: number}>(
      'SELECT (SELECT count(*) FROM meters) AS meters, (SELECT count(*) FROM readings) AS readings, ' +
      '(SELECT count(*) FROM meter_tariffs) AS tariffs');
  } finally {
    await source.closeAsync();
  }
}

export async function restoreSnapshot(db: SQLiteDatabase, file: File) {
  await inspectBackup(file);
  await makeSnapshot(db, true);
  await db.withExclusiveTransactionAsync(async tx => {
    await tx.execAsync('PRAGMA trusted_schema=OFF');
    // ATTACH expects a filesystem path. The picker supplies a private file URI.
    await tx.runAsync('ATTACH DATABASE ? AS incoming', decodeURIComponent(file.uri.slice('file://'.length)));
    await tx.execAsync(restoreSql);
    if (await tx.getFirstAsync('PRAGMA main.foreign_key_check')) throw new Error('invalid');
    // The transaction's connection closes after commit or rollback and releases the attachment.
  });
}
