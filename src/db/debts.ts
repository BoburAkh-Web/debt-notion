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
