import { countCustomers } from "@/db/customers";
import { getSetting, LAST_BACKUP_AT, setSetting } from "@/db/settings";
import type { Customer, Debt, Payment } from "@/db/types";
import { rescheduleReminders } from "@/notifications/schedule";
import { resumeLock, suspendLock } from "@/security/LockProvider";
import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import * as LegacyFS from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import type { SQLiteDatabase } from "expo-sqlite";
import { Platform } from "react-native";

const APP = "qarz-daftari";
const VERSION = 1;
const DAY = 24 * 60 * 60 * 1000;
const REMIND_AFTER_DAYS = 7;

export type BackupData = {
  app: typeof APP;
  version: typeof VERSION;
  exportedAt: number;
  customers: Customer[];
  debts: Debt[];
  payments: Payment[];
};

// Foydalanuvchiga ko'rsatsa bo'ladigan (o'zbekcha) xato.
// Boshqa xatolar (native, tizim) uchun UI umumiy xabar ko'rsatadi.
export class BackupError extends Error {}

const INVALID = "Bu fayl qarz daftari backup'i emas yoki buzilgan.";

function invalid(): never {
  throw new BackupError(INVALID);
}

// ---------- Fayl o'qish / yozish ----------
// expo-file-system 58: asosiy yo'l — yangi API (File).
// U ishlamasa — expo-file-system/legacy, o'qishda oxirgi zaxira — fetch.
// Har bir muvaffaqiyatsiz urinish haqiqiy xato bilan log qilinadi.

async function readTextFile(uri: string): Promise<string> {
  try {
    return await new File(uri).text();
  } catch (e) {
    console.error("[backup] read failed (File.text)", uri, e);
  }
  try {
    return await LegacyFS.readAsStringAsync(uri);
  } catch (e) {
    console.error("[backup] read failed (legacy readAsStringAsync)", uri, e);
  }
  try {
    return await (await fetch(uri)).text();
  } catch (e) {
    console.error("[backup] read failed (fetch)", uri, e);
  }
  throw new BackupError("Faylni o'qib bo'lmadi.");
}

async function writeTextFile(file: File, text: string): Promise<void> {
  try {
    file.create({ overwrite: true });
    await file.write(text);
    return;
  } catch (e) {
    console.error("[backup] write failed (File.write)", file.uri, e);
  }
  try {
    await LegacyFS.writeAsStringAsync(file.uri, text);
  } catch (e) {
    console.error("[backup] write failed (legacy writeAsStringAsync)", file.uri, e);
    throw new BackupError("Backup faylini yozib bo'lmadi.");
  }
}

// ---------- Eksport ----------

// "qarz-daftari-2026-12-09.json"
function backupFileName(ts: number) {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${APP}-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;
}

export async function exportBackup(db: SQLiteDatabase) {
  if (!(await Sharing.isAvailableAsync()))
    throw new BackupError("Bu qurilmada fayl ulashib bo'lmaydi.");

  const [customers, debts, payments] = await Promise.all([
    db.getAllAsync<Customer>(
      "SELECT id, full_name, phone, created_at FROM customers ORDER BY id",
    ),
    db.getAllAsync<Debt>(
      "SELECT id, customer_id, description, amount, due_date, created_at FROM debts ORDER BY id",
    ),
    db.getAllAsync<Payment>(
      "SELECT id, customer_id, amount, created_at FROM payments ORDER BY id",
    ),
  ]);

  const data: BackupData = {
    app: APP,
    version: VERSION,
    exportedAt: Date.now(),
    customers,
    debts,
    payments,
  };

  const file = new File(Paths.cache, backupFileName(data.exportedAt));
  await writeTextFile(file, JSON.stringify(data));

  // ulashish oynasi yopilganda resolve bo'ladi.
  // Ilova bu vaqtda background'ga o'tadi — qaytganda PIN so'ralmasin.
  suspendLock();
  try {
    await Sharing.shareAsync(file.uri, {
      mimeType: "application/json",
      UTI: "public.json",
      dialogTitle: "Backup'ni yuborish",
    });
  } finally {
    resumeLock();
  }

  await setSetting(db, LAST_BACKUP_AT, String(Date.now()));

  return {
    customers: customers.length,
    debts: debts.length,
    payments: payments.length,
  };
}

// ---------- Import: fayl tanlash va tekshirish ----------

export async function pickBackupFile(): Promise<BackupData | null> {
  // '*/*' — Telegram'dan saqlangan .json ko'pincha octet-stream bo'lib keladi;
  // haqiqiy tekshiruv parseBackup'da.
  //
  // Android'da nusxa OLINMAYDI: Expo Go'da copyToCacheDirectory faylni Expo Go'ning
  // umumiy cache'iga (host.exp.exponent/cache/DocumentPicker) ko'chiradi, bu loyihaning
  // sandbox'idan tashqarida — expo-file-system uni o'qimaydi ("Missing 'READ' permission").
  // Nusxasiz picker content:// URI qaytaradi, File.text() uni ContentResolver orqali o'qiydi
  // (Expo Go'da ham, development build'da ham).
  // picker ochiq turganda ilova background'da — qaytganda PIN so'ralmasin
  suspendLock();
  let result: DocumentPicker.DocumentPickerResult;
  try {
    result = await DocumentPicker.getDocumentAsync({
      type: "*/*",
      copyToCacheDirectory: Platform.OS !== "android",
    });
  } finally {
    resumeLock();
  }
  if (result.canceled) return null;
  const uri = result.assets[0]?.uri;
  if (!uri) return null;

  const text = await readTextFile(uri);
  return parseBackup(text);
}

const isInt = (v: unknown): v is number => Number.isSafeInteger(v);
const isStr = (v: unknown): v is string => typeof v === "string";
const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function assertUniqueIds(rows: { id: number }[]) {
  const ids = new Set(rows.map((r) => r.id));
  if (ids.size !== rows.length) invalid();
}

// PURE: matndan backup'ni o'qiydi va qat'iy tekshiradi
export function parseBackup(text: string): BackupData {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    invalid();
  }

  if (!isObj(raw)) invalid();
  if (raw.app !== APP || raw.version !== VERSION) invalid();
  if (!isInt(raw.exportedAt)) invalid();
  if (
    !Array.isArray(raw.customers) ||
    !Array.isArray(raw.debts) ||
    !Array.isArray(raw.payments)
  )
    invalid();

  const customers: Customer[] = raw.customers.map((c: unknown) => {
    if (
      !isObj(c) ||
      !isInt(c.id) ||
      !isStr(c.full_name) ||
      !isStr(c.phone) ||
      !isInt(c.created_at)
    )
      invalid();
    return {
      id: c.id,
      full_name: c.full_name,
      phone: c.phone,
      created_at: c.created_at,
    };
  });
  assertUniqueIds(customers);
  const customerIds = new Set(customers.map((c) => c.id));

  const debts: Debt[] = raw.debts.map((d: unknown) => {
    if (
      !isObj(d) ||
      !isInt(d.id) ||
      !isInt(d.customer_id) ||
      !isStr(d.description) ||
      !isInt(d.amount) ||
      !isInt(d.due_date) ||
      !isInt(d.created_at) ||
      d.amount <= 0 ||
      !customerIds.has(d.customer_id)
    )
      invalid();
    return {
      id: d.id,
      customer_id: d.customer_id,
      description: d.description,
      amount: d.amount,
      due_date: d.due_date,
      created_at: d.created_at,
    };
  });
  assertUniqueIds(debts);

  const payments: Payment[] = raw.payments.map((p: unknown) => {
    if (
      !isObj(p) ||
      !isInt(p.id) ||
      !isInt(p.customer_id) ||
      !isInt(p.amount) ||
      !isInt(p.created_at) ||
      p.amount <= 0 ||
      !customerIds.has(p.customer_id)
    )
      invalid();
    return {
      id: p.id,
      customer_id: p.customer_id,
      amount: p.amount,
      created_at: p.created_at,
    };
  });
  assertUniqueIds(payments);

  return {
    app: APP,
    version: VERSION,
    exportedAt: raw.exportedAt,
    customers,
    debts,
    payments,
  };
}

// ---------- Import: tiklash ----------

async function insertAll(
  db: SQLiteDatabase,
  sql: string,
  rows: (string | number)[][],
) {
  const stmt = await db.prepareAsync(sql);
  try {
    for (const row of rows) await stmt.executeAsync(row);
  } finally {
    await stmt.finalizeAsync();
  }
}

// Hammasi bitta tranzaksiyada: biror joyda xato bo'lsa — rollback, eski ma'lumot qoladi.
export async function restoreBackup(db: SQLiteDatabase, data: BackupData) {
  await db.withTransactionAsync(async () => {
    // avval bog'liq jadvallar, keyin customers (foreign key tartibi)
    await db.runAsync("DELETE FROM debts");
    await db.runAsync("DELETE FROM payments");
    await db.runAsync("DELETE FROM customers");

    await insertAll(
      db,
      "INSERT INTO customers (id, full_name, phone, created_at) VALUES (?, ?, ?, ?)",
      data.customers.map((c) => [c.id, c.full_name, c.phone, c.created_at]),
    );
    await insertAll(
      db,
      "INSERT INTO debts (id, customer_id, description, amount, due_date, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      data.debts.map((d) => [
        d.id,
        d.customer_id,
        d.description,
        d.amount,
        d.due_date,
        d.created_at,
      ]),
    );
    await insertAll(
      db,
      "INSERT INTO payments (id, customer_id, amount, created_at) VALUES (?, ?, ?, ?)",
      data.payments.map((p) => [p.id, p.customer_id, p.amount, p.created_at]),
    );
  });

  rescheduleReminders(db).catch(() => {});
}

// ---------- Home banneri ----------

// Home tepasidagi sariq banner matni; ko'rsatish kerak bo'lmasa — null
export async function getBackupReminder(
  db: SQLiteDatabase,
  now = Date.now(),
): Promise<string | null> {
  const [count, last] = await Promise.all([
    countCustomers(db),
    getSetting(db, LAST_BACKUP_AT),
  ]);
  if (count === 0) return null;
  if (!last)
    return "Hali backup qilinmagan. Ma'lumot yo'qolmasligi uchun backup yuboring.";

  const elapsed = now - Number(last);
  if (elapsed > REMIND_AFTER_DAYS * DAY)
    return `Oxirgi backup ${Math.floor(elapsed / DAY)} kun oldin qilingan.`;
  return null;
}
