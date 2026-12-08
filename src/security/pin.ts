// PIN va barmoq izi sozlamalari. Hammasi faqat SecureStore'da (Android Keystore / iOS Keychain),
// SQLite'ga hech narsa yozilmaydi. PIN ochiq holda saqlanmaydi: SHA-256(salt + pin).

import * as Crypto from "expo-crypto";
import * as LocalAuthentication from "expo-local-authentication";
import * as SecureStore from "expo-secure-store";

export const PIN_LENGTH = 4;
export const MAX_ATTEMPTS = 5;
export const LOCKOUT_MS = 30_000;

const KEY_SALT = "pin_salt";
const KEY_HASH = "pin_hash";
const KEY_BIOMETRIC = "biometric_enabled";
// noto'g'ri urinishlar — ilovani qayta ochish blokni chetlab o'tmasligi uchun
const KEY_FAILED = "pin_failed_attempts";
const KEY_LOCKED_UNTIL = "pin_locked_until";

// ---------- PIN ----------

function toHex(bytes: Uint8Array) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function hashPin(salt: string, pin: string) {
  return Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    salt + pin,
  );
}

// vaqt bo'yicha farq qilmaydigan solishtirish
function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function hasPin(): Promise<boolean> {
  return (await SecureStore.getItemAsync(KEY_HASH)) !== null;
}

export async function setPin(pin: string): Promise<void> {
  const salt = toHex(Crypto.getRandomBytes(16));
  const hash = await hashPin(salt, pin);
  await SecureStore.setItemAsync(KEY_SALT, salt);
  await SecureStore.setItemAsync(KEY_HASH, hash);
  await resetAttempts();
}

export async function verifyPin(pin: string): Promise<boolean> {
  const [salt, hash] = await Promise.all([
    SecureStore.getItemAsync(KEY_SALT),
    SecureStore.getItemAsync(KEY_HASH),
  ]);
  if (!salt || !hash) return false;
  return safeEqual(await hashPin(salt, pin), hash);
}

// ---------- Urinishlar va bloklash ----------

export type AttemptState = { failed: number; lockedUntil: number };

export async function getAttemptState(): Promise<AttemptState> {
  const [failed, lockedUntil] = await Promise.all([
    SecureStore.getItemAsync(KEY_FAILED),
    SecureStore.getItemAsync(KEY_LOCKED_UNTIL),
  ]);
  return {
    failed: Number(failed) || 0,
    lockedUntil: Number(lockedUntil) || 0,
  };
}

async function saveAttemptState(s: AttemptState) {
  await SecureStore.setItemAsync(KEY_FAILED, String(s.failed));
  await SecureStore.setItemAsync(KEY_LOCKED_UNTIL, String(s.lockedUntil));
}

async function resetAttempts() {
  await saveAttemptState({ failed: 0, lockedUntil: 0 });
}

export type PinCheckResult =
  | { ok: true }
  | { ok: false; attemptsLeft: number; lockedUntil: number };

// PIN'ni tekshiradi va urinishlarni hisobga oladi:
// MAX_ATTEMPTS marta xato bo'lsa — LOCKOUT_MS ga bloklanadi.
export async function checkPin(
  pin: string,
  now = Date.now(),
): Promise<PinCheckResult> {
  const state = await getAttemptState();
  if (state.lockedUntil > now)
    return { ok: false, attemptsLeft: 0, lockedUntil: state.lockedUntil };

  if (await verifyPin(pin)) {
    await resetAttempts();
    return { ok: true };
  }

  const failed = state.failed + 1;
  if (failed >= MAX_ATTEMPTS) {
    const lockedUntil = now + LOCKOUT_MS;
    await saveAttemptState({ failed: 0, lockedUntil });
    return { ok: false, attemptsLeft: 0, lockedUntil };
  }
  await saveAttemptState({ failed, lockedUntil: 0 });
  return { ok: false, attemptsLeft: MAX_ATTEMPTS - failed, lockedUntil: 0 };
}

// ---------- Barmoq izi ----------

export async function isBiometricEnabled(): Promise<boolean> {
  return (await SecureStore.getItemAsync(KEY_BIOMETRIC)) === "1";
}

export async function setBiometricEnabled(enabled: boolean): Promise<void> {
  if (enabled) await SecureStore.setItemAsync(KEY_BIOMETRIC, "1");
  else await SecureStore.deleteItemAsync(KEY_BIOMETRIC);
}

export async function canUseBiometric(): Promise<boolean> {
  try {
    return (
      (await LocalAuthentication.hasHardwareAsync()) &&
      (await LocalAuthentication.isEnrolledAsync())
    );
  } catch {
    return false;
  }
}

// Barmoq izi so'raladi. Qurilma paroliga o'tish o'chirilgan: zaxira yo'l — ilovaning o'z PIN'i.
export async function authenticateBiometric(
  promptMessage: string,
  cancelLabel: string,
): Promise<boolean> {
  try {
    const res = await LocalAuthentication.authenticateAsync({
      promptMessage,
      cancelLabel,
      disableDeviceFallback: true,
    });
    return res.success;
  } catch {
    return false;
  }
}
