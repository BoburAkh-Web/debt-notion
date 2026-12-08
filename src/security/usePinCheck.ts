import { useCallback, useEffect, useState } from "react";
import { checkPin, getAttemptState } from "./pin";

// PIN tekshiruvi + 5 xato urinishdan keyingi 30 soniyalik blok (SecureStore'da saqlanadi).
export function usePinCheck() {
  const [lockedUntil, setLockedUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState("");

  // ilova qayta ochilganda ham blok davom etsin
  useEffect(() => {
    getAttemptState()
      .then((s) => setLockedUntil(s.lockedUntil))
      .catch(() => {});
  }, []);

  // qolgan vaqtni sanab turish
  useEffect(() => {
    if (lockedUntil <= Date.now()) return;
    setNow(Date.now());
    const timer = setInterval(() => {
      const n = Date.now();
      setNow(n);
      if (n >= lockedUntil) clearInterval(timer);
    }, 500);
    return () => clearInterval(timer);
  }, [lockedUntil]);

  const secondsLeft = Math.max(0, Math.ceil((lockedUntil - now) / 1000));
  const lockedOut = secondsLeft > 0;

  const check = useCallback(async (pin: string): Promise<boolean> => {
    const res = await checkPin(pin);
    if (res.ok) {
      setError("");
      return true;
    }
    setNow(Date.now());
    setLockedUntil(res.lockedUntil);
    setError(
      res.attemptsLeft > 0
        ? `Noto'g'ri PIN. Yana ${res.attemptsLeft} ta urinish qoldi`
        : "Noto'g'ri PIN",
    );
    return false;
  }, []);

  const message = lockedOut
    ? `Juda ko'p xato urinish. ${secondsLeft} soniyadan keyin qayta urinib ko'ring`
    : error;

  return { check, lockedOut, message };
}
