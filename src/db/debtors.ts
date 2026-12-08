import type { SQLiteDatabase } from "expo-sqlite";
import { summarize, type Summary } from "../logic/balance";
import type { Customer, Debt } from "./types";

export type DebtorRow = Summary & { customer: Customer };

// barcha mijozlar (qarzi borlar ham, yo'qlar ham)
export async function getCustomersWithSummary(
  db: SQLiteDatabase,
): Promise<DebtorRow[]> {
  const customers = await db.getAllAsync<Customer & { paid: number }>(`
    SELECT c.*,
      COALESCE((SELECT SUM(amount) FROM payments p WHERE p.customer_id = c.id), 0) AS paid
    FROM customers c
  `);
  const debts = await db.getAllAsync<Debt>("SELECT * FROM debts");

  const byCustomer = new Map<number, Debt[]>();
  for (const d of debts) {
    const list = byCustomer.get(d.customer_id) ?? [];
    list.push(d);
    byCustomer.set(d.customer_id, list);
  }

  return customers.map(({ paid, ...customer }) => ({
    customer,
    ...summarize(byCustomer.get(customer.id) ?? [], paid),
  }));
}

// faqat qarzdorlar, muddati bo'yicha saralangan
export async function getDebtors(db: SQLiteDatabase): Promise<DebtorRow[]> {
  const all = await getCustomersWithSummary(db);
  return all
    .filter((r) => r.balance > 0)
    .sort((a, b) => a.nextDueDate! - b.nextDueDate!);
}
