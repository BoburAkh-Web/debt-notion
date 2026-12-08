import type { SQLiteDatabase } from "expo-sqlite";

const DATABASE_VERSION = 2;

export async function migrateDb(db: SQLiteDatabase) {
  // har ochilishda yoqilishi kerak (connection'ga bog'liq)
  await db.execAsync("PRAGMA foreign_keys = ON;");

  const row = await db.getFirstAsync<{ user_version: number }>(
    "PRAGMA user_version",
  );
  let currentVersion = row?.user_version ?? 0;
  if (currentVersion >= DATABASE_VERSION) return;

  if (currentVersion === 0) {
    await db.execAsync(`
      PRAGMA journal_mode = WAL;

      CREATE TABLE IF NOT EXISTS customers (
        id         INTEGER PRIMARY KEY,
        full_name  TEXT    NOT NULL,
        phone      TEXT    NOT NULL,
        created_at INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS debts (
        id          INTEGER PRIMARY KEY,
        customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
        description TEXT    NOT NULL,
        amount      INTEGER NOT NULL CHECK (amount > 0),
        due_date    INTEGER NOT NULL,
        created_at  INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS payments (
        id          INTEGER PRIMARY KEY,
        customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
        amount      INTEGER NOT NULL CHECK (amount > 0),
        created_at  INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_debts_customer    ON debts(customer_id);
      CREATE INDEX IF NOT EXISTS idx_payments_customer ON payments(customer_id);
    `);
    currentVersion = 1;
  }

  if (currentVersion === 1) {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS settings (
        key   TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `);
    currentVersion = 2;
  }

  await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`);
}
