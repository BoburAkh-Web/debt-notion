import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState } from "react-native";
import { hasPin as readHasPin } from "./pin";

// shuncha vaqt background'da tursa, qaytganda qulflanadi
export const LOCK_AFTER_MS = 60_000;

// ---------- suspendLock / resumeLock ----------
// DocumentPicker yoki Sharing ochilganda ilova background'ga o'tadi. Shu vaqtda
// qulflash o'chirib turiladi. Modul darajasida, chunki backup.ts React komponenti emas.
// Hisoblagich: bir nechta chaqiruv ustma-ust kelsa ham to'g'ri ishlaydi.
let suspendCount = 0;

export function suspendLock() {
  suspendCount++;
}

export function resumeLock() {
  suspendCount = Math.max(0, suspendCount - 1);
}

// ---------- Context ----------

type LockContextValue = {
  locked: boolean;
  hasPin: boolean | null; // null — hali o'qilmagan
  lock: () => void;
  unlock: () => void;
  suspendLock: () => void;
  resumeLock: () => void;
  refreshHasPin: () => Promise<void>;
};

const LockContext = createContext<LockContextValue | null>(null);

export function useLock(): LockContextValue {
  const ctx = useContext(LockContext);
  if (!ctx) throw new Error("useLock LockProvider ichida ishlatilishi kerak");
  return ctx;
}

export function LockProvider({ children }: { children: ReactNode }) {
  const [locked, setLocked] = useState(true);
  const [hasPin, setHasPin] = useState<boolean | null>(null);
  const backgroundAt = useRef<number | null>(null);

  const refreshHasPin = useCallback(async () => {
    try {
      setHasPin(await readHasPin());
    } catch {
      setHasPin(false);
    }
  }, []);

  useEffect(() => {
    refreshHasPin();
  }, [refreshHasPin]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") {
        // picker/share ochiq bo'lsa — vaqt yozilmaydi, qaytganda qulflanmaydi
        backgroundAt.current = suspendCount > 0 ? null : Date.now();
      } else if (state === "active") {
        const at = backgroundAt.current;
        backgroundAt.current = null;
        if (at !== null && Date.now() - at > LOCK_AFTER_MS) setLocked(true);
      }
      // iOS'dagi "inactive" (Control Center, Face ID oynasi) e'tiborga olinmaydi
    });
    return () => sub.remove();
  }, []);

  const lock = useCallback(() => setLocked(true), []);
  const unlock = useCallback(() => setLocked(false), []);

  const value = useMemo<LockContextValue>(
    () => ({
      locked,
      hasPin,
      lock,
      unlock,
      suspendLock,
      resumeLock,
      refreshHasPin,
    }),
    [locked, hasPin, lock, unlock, refreshHasPin],
  );

  return <LockContext.Provider value={value}>{children}</LockContext.Provider>;
}
