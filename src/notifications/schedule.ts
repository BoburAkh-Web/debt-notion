import { getDebtors, type DebtorRow } from "@/db/debtors";
import { formatMoney } from "@/utils/format";
import * as Notifications from "expo-notifications";
import type { SQLiteDatabase } from "expo-sqlite";
import { Platform } from "react-native";

export const REMINDER_HOUR = 9;
export const DAYS_AHEAD = 30;
export const CHANNEL_ID = "reminders";

const DAY = 24 * 60 * 60 * 1000;
const MAX_NAMES = 3; // guruhda shundan ko'p bo'lsa — "va yana N kishi"

// ilova ochiq turganda ham eslatma ko'rinsin
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// Android 13+ da ruxsat oynasi faqat kamida bitta channel yaratilgandan keyin chiqadi,
// shuning uchun avval channel, keyin ruxsat.
export async function setupNotifications(): Promise<boolean> {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: "Qarz eslatmalari",
      importance: Notifications.AndroidImportance.HIGH,
    });
  }

  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;

  const requested = await Notifications.requestPermissionsAsync();
  return requested.granted;
}

// "Sardor (450 000 so'm), Jasur (200 000 so'm) va yana 2 kishi"
function formatGroup(rows: DebtorRow[]): string {
  const names = rows
    .slice(0, MAX_NAMES)
    .map((r) => `${r.customer.full_name} (${formatMoney(r.balance)})`)
    .join(", ");
  const rest = rows.length - MAX_NAMES;
  return rest > 0 ? `${names} va yana ${rest} kishi` : names;
}

// dayStart kuni uchun eslatma matni; hech kim bo'lmasa — null
function buildReminderBody(
  debtors: DebtorRow[],
  dayStart: number,
): string | null {
  const overdue: DebtorRow[] = [];
  const today: DebtorRow[] = [];
  const tomorrow: DebtorRow[] = [];

  for (const d of debtors) {
    if (d.nextDueDate == null) continue;
    const daysLeft = Math.round((d.nextDueDate - dayStart) / DAY);
    if (daysLeft < 0) overdue.push(d);
    else if (daysLeft === 0) today.push(d);
    else if (daysLeft === 1) tomorrow.push(d);
  }

  const lines: string[] = [];
  if (overdue.length > 0) lines.push(`Muddati o'tgan: ${formatGroup(overdue)}`);
  if (today.length > 0) lines.push(`Bugun: ${formatGroup(today)}`);
  if (tomorrow.length > 0) lines.push(`Ertaga: ${formatGroup(tomorrow)}`);

  return lines.length > 0 ? lines.join("\n") : null;
}

async function doReschedule(db: SQLiteDatabase): Promise<void> {
  // ma'lumotni avval o'qiymiz: o'qishda xato bo'lsa, eski eslatmalar o'chib ketmaydi
  const debtors = await getDebtors(db);

  await Notifications.cancelAllScheduledNotificationsAsync();

  const now = Date.now();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (let i = 0; i < DAYS_AHEAD; i++) {
    const day = new Date(today);
    day.setDate(today.getDate() + i);

    const fireAt = new Date(day);
    fireAt.setHours(REMINDER_HOUR, 0, 0, 0);
    if (fireAt.getTime() <= now) continue; // bugungi 09:00 o'tib ketgan

    const body = buildReminderBody(debtors, day.getTime());
    if (!body) continue;

    await Notifications.scheduleNotificationAsync({
      content: { title: "Qarz eslatmasi", body },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: fireAt,
        channelId: CHANNEL_ID,
      },
    });
  }
}

// Bir vaqtda ikki marta chaqirilsa (masalan, Home + saqlash), ikkinchisi birinchisi
// tugashini kutadi. Aks holda ikkalasi ham "cancel" qilib, keyin ikkalasi ham
// rejalashtirib, eslatmalar ikki nusxada chiqib qolardi (ID'lar saqlanmaydi).
let queue: Promise<void> = Promise.resolve();

export function rescheduleReminders(db: SQLiteDatabase): Promise<void> {
  const run = queue.then(() => doReschedule(db));
  queue = run.catch(() => {});
  return run;
}
