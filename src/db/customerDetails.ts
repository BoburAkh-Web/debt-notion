import type { SQLiteDatabase } from "expo-sqlite";
import { summarize } from "../logic/balance";
import { getCustomer } from "./customers";
import { getDebtsByCustomer } from "./debts";
import { getPaymentsByCustomer } from "./payments";

export async function getCustomerDetails(db: SQLiteDatabase, id: number) {
  const [customer, debts, payments] = await Promise.all([
    getCustomer(db, id),
    getDebtsByCustomer(db, id),
    getPaymentsByCustomer(db, id),
  ]);
  const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
  return {
    customer,
    debts,
    payments,
    totalPaid,
    summary: summarize(debts, totalPaid),
  };
}

export type CustomerDetails = Awaited<ReturnType<typeof getCustomerDetails>>;
