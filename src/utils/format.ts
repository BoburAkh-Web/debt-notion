const withSpaces = (n: number) =>
  n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");

export const formatMoney = (n: number) => `${withSpaces(n)} so'm`;

export function parseMoney(text: string): number {
  const digits = text.replace(/\D/g, "");
  return digits ? parseInt(digits, 10) : 0;
}

// input ichida yozayotganda: "100000" → "100 000"
export function formatInput(text: string): string {
  const n = parseMoney(text);
  return n ? withSpaces(n) : "";
}
