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

export function getCustomer(db: SQLiteDatabase, id: number) {
  return db.getFirstAsync<Customer>("SELECT * FROM customers WHERE id = ?", id);
}
