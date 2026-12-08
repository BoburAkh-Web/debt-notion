import type { SQLiteDatabase } from "expo-sqlite";
import type { Payment } from "./types";

export async function createPayment(
  db: SQLiteDatabase,
  customerId: number,
  amount: number,
) {
  await db.runAsync(
    "INSERT INTO payments (customer_id, amount, created_at) VALUES (?, ?, ?)",
    customerId,
    amount,
    Date.now(),
  );
}

export function getPaymentsByCustomer(db: SQLiteDatabase, customerId: number) {
  return db.getAllAsync<Payment>(
    "SELECT * FROM payments WHERE customer_id = ?",
    customerId,
  );
}
