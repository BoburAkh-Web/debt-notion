import type { SQLiteDatabase } from "expo-sqlite";
import type { Customer } from "./types";

export async function createCustomer(
  db: SQLiteDatabase,
  fullName: string,
  phone: string,
) {
  const res = await db.runAsync(
    "INSERT INTO customers (full_name, phone, created_at) VALUES (?, ?, ?)",
    fullName.trim(),
    phone.trim(),
    Date.now(),
  );
  return res.lastInsertRowId;
}

export function searchCustomers(db: SQLiteDatabase, query: string) {
  const q = `%${query.trim()}%`;
  return db.getAllAsync<Customer>(
    "SELECT * FROM customers WHERE full_name LIKE ? OR phone LIKE ? ORDER BY full_name LIMIT 5",
    q,
    q,
  );
}

export async function countCustomers(db: SQLiteDatabase): Promise<number> {
  const row = await db.getFirstAsync<{ n: number }>(
    "SELECT COUNT(*) AS n FROM customers",
  );
  return row?.n ?? 0;
}

export function getCustomer(db: SQLiteDatabase, id: number) {
  return db.getFirstAsync<Customer>("SELECT * FROM customers WHERE id = ?", id);
}

type CustomerUpdate = {
  fullName: string;
  phone: string;
};

export async function updateCustomer(
  db: SQLiteDatabase,
  id: number,
  c: CustomerUpdate,
) {
  await db.runAsync(
    "UPDATE customers SET full_name = ?, phone = ? WHERE id = ?",
    c.fullName.trim(),
    c.phone.trim(),
    id,
  );
}

// qarzlar va to'lovlar ON DELETE CASCADE orqali o'chadi
// (PRAGMA foreign_keys = ON — migrateDb'da yoqiladi)
export async function deleteCustomer(db: SQLiteDatabase, id: number) {
  await db.runAsync("DELETE FROM customers WHERE id = ?", id);
}
