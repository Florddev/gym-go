import { drizzle } from 'drizzle-orm/expo-sqlite';
import * as SQLite from 'expo-sqlite';

import * as schema from './schema';

export const DATABASE_NAME = 'gymgo.db';

/**
 * `enableChangeListener` is what makes drizzle's `useLiveQuery` reactive, so the
 * program/session screens refresh themselves after a write.
 */
export const sqliteDb = SQLite.openDatabaseSync(DATABASE_NAME, { enableChangeListener: true });

// SQLite disables FK enforcement by default; our cascades depend on it.
sqliteDb.execSync('PRAGMA foreign_keys = ON;');
sqliteDb.execSync('PRAGMA journal_mode = WAL;');

export const db = drizzle(sqliteDb, { schema });

export type Database = typeof db;
