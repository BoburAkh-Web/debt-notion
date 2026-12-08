// bugundan n kun keyingi kunning boshi (00:00)
export function daysFromToday(n: number): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + n);
  return d.getTime();
}
const MONTHS = [
  "yanvar",
  "fevral",
  "mart",
  "aprel",
  "may",
  "iyun",
  "iyul",
  "avgust",
  "sentabr",
  "oktabr",
  "noyabr",
  "dekabr",
];
const WEEKDAYS = [
  "yakshanba",
  "dushanba",
  "seshanba",
  "chorshanba",
  "payshanba",
  "juma",
  "shanba",
];

// 1765843200000 → "15-dekabr, dushanba"
export function formatDate(ts: number): string {
  const d = new Date(ts);
  return `${d.getDate()}-${MONTHS[d.getMonth()]}, ${WEEKDAYS[d.getDay()]}`;
}

// "15-dekabr"
export function formatShortDate(ts: number): string {
  const d = new Date(ts);
  return `${d.getDate()}-${MONTHS[d.getMonth()]}`;
}
