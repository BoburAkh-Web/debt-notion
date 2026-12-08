import type { Debt } from "../db/types";

export type DebtStatus = "overdue" | "due_soon" | "ok" | "paid";

export type Summary = {
  balance: number; // umumiy qoldiq
  nextDueDate: number | null; // to'lanmagan qarzlar ichida eng yaqin muddat
  daysLeft: number | null; // manfiy bo'lsa — shuncha kun o'tib ketgan
  status: DebtStatus;
};

const DAY = 24 * 60 * 60 * 1000;

function startOfToday(now: number) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

// FIFO: to'lovlar eng eski qarzdan boshlab yopiladi
export function getUnpaidDebts(debts: Debt[], totalPaid: number) {
  const sorted = [...debts].sort((a, b) => a.created_at - b.created_at);
  let left = totalPaid;
  const unpaid: { debt: Debt; remaining: number }[] = [];

  for (const debt of sorted) {
    if (left >= debt.amount) {
      left -= debt.amount; // bu qarz to'liq yopildi
      continue;
    }
    unpaid.push({ debt, remaining: debt.amount - left });
    left = 0;
  }
  return unpaid;
}

// ---------- Tahrirlash / o'chirish validatsiyasi ----------
// Invariant: har bir mijoz uchun SUM(to'lovlar) <= SUM(qarzlar)

export function canUpdateDebt(
  totalDebts: number,
  totalPaid: number,
  oldAmount: number,
  newAmount: number,
): boolean {
  return totalDebts - oldAmount + newAmount >= totalPaid;
}

export function canDeleteDebt(
  totalDebts: number,
  totalPaid: number,
  amount: number,
): boolean {
  return totalDebts - amount >= totalPaid;
}

// to'lovni tahrirlashda qo'yish mumkin bo'lgan eng katta summa
export function maxPaymentAmount(
  totalDebts: number,
  totalPaid: number,
  oldAmount: number,
): number {
  return totalDebts - (totalPaid - oldAmount);
}

export function summarize(
  debts: Debt[],
  totalPaid: number,
  now = Date.now(),
): Summary {
  const unpaid = getUnpaidDebts(debts, totalPaid);
  if (unpaid.length === 0) {
    return { balance: 0, nextDueDate: null, daysLeft: null, status: "paid" };
  }

  const balance = unpaid.reduce((sum, u) => sum + u.remaining, 0);
  const nextDueDate = Math.min(...unpaid.map((u) => u.debt.due_date));
  const daysLeft = Math.round((nextDueDate - startOfToday(now)) / DAY);
  const status: DebtStatus =
    daysLeft < 0 ? "overdue" : daysLeft <= 1 ? "due_soon" : "ok";

  return { balance, nextDueDate, daysLeft, status };
}
