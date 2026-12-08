import type { SQLiteDatabase } from "expo-sqlite";
import type { Debt } from "./types";
type NewDebt = {
  customerId: number;
  description: string;
  amount: number;
  dueDate: number;
};

export async function createDebt(db: SQLiteDatabase, d: NewDebt) {
  await db.runAsync(
    "INSERT INTO debts (customer_id, description, amount, due_date, created_at) VALUES (?, ?, ?, ?, ?)",
    d.customerId,
    d.description.trim(),
    d.amount,
    d.dueDate,
    Date.now(),
  );
}
export function getDebtsByCustomer(db: SQLiteDatabase, customerId: number) {
  return db.getAllAsync<Debt>(
    "SELECT * FROM debts WHERE customer_id = ?",
    customerId,
  );
}

export function getDebt(db: SQLiteDatabase, id: number) {
  return db.getFirstAsync<Debt>("SELECT * FROM debts WHERE id = ?", id);
}

type DebtUpdate = {
  description: string;
  amount: number;
  dueDate: number;
};

export async function updateDebt(
  db: SQLiteDatabase,
  id: number,
  d: DebtUpdate,
) {
  await db.runAsync(
    "UPDATE debts SET description = ?, amount = ?, due_date = ? WHERE id = ?",
    d.description.trim(),
    d.amount,
    d.dueDate,
    id,
  );
}

export async function deleteDebt(db: SQLiteDatabase, id: number) {
  await db.runAsync("DELETE FROM debts WHERE id = ?", id);
}
