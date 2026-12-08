import { Icon } from "@/components/form";
import { colors, fontSize, radius, spacing } from "@/theme";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLock } from "./LockProvider";
import {
  authenticateBiometric,
  canUseBiometric,
  isBiometricEnabled,
  setBiometricEnabled,
  setPin,
} from "./pin";
import { PinPad } from "./PinPad";
import { usePinCheck } from "./usePinCheck";

// Stack ustidagi to'liq ekranli qatlam: Stack unmount qilinmaydi, navigatsiya holati saqlanadi.
export function LockOverlay() {
  const { locked } = useLock();
  if (!locked) return null;
  return (
    <View style={StyleSheet.absoluteFill}>
      <LockScreen />
    </View>
  );
}

export function LockScreen() {
  const { hasPin } = useLock();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    Keyboard.dismiss();
    // qulf ochiq turganda "orqaga" tugmasi ostidagi sahifalarni almashtirmasin
    const sub = BackHandler.addEventListener("hardwareBackPress", () => true);
    return () => sub.remove();
  }, []);

  return (
    <View
      style={[
        s.screen,
        {
          paddingTop: insets.top + spacing.xl,
          paddingBottom: insets.bottom + spacing.lg,
        },
      ]}
    >
      <View style={s.brand}>
        <View style={s.brandIcon}>
          <Icon name="lock" size={28} color={colors.primary} />
        </View>
        <Text style={s.brandText}>Qarz daftari</Text>
      </View>

      {hasPin === null ? (
        <ActivityIndicator color={colors.primary} />
      ) : hasPin ? (
        <UnlockFlow />
      ) : (
        <SetupFlow />
      )}
    </View>
  );
}

// ---------- PIN kiritish ----------

function UnlockFlow() {
  const { unlock } = useLock();
  const { check, lockedOut, message } = usePinCheck();
  const [biometricOn, setBiometricOn] = useState(false);

  const tryBiometric = useCallback(async () => {
    if (await authenticateBiometric("Qarz daftariga kirish", "PIN bilan kirish"))
      unlock();
  }, [unlock]);

  // barmoq izi yoqilgan bo'lsa — ekran ochilishi bilan avtomatik so'raladi
  useEffect(() => {
    let active = true;
    (async () => {
      const enabled = (await isBiometricEnabled()) && (await canUseBiometric());
      if (!active) return;
      setBiometricOn(enabled);
      if (enabled) tryBiometric();
    })();
    return () => {
      active = false;
    };
  }, [tryBiometric]);

  function forgotPin() {
    Alert.alert(
      "PIN'ni unutdingizmi?",
      "PIN'ni tiklashning imkoni yo'q. Ilovani o'chirib qayta o'rnating va ma'lumotlarni backup faylidan tiklang.",
    );
  }

  return (
    <View style={s.flow}>
      <PinPad
        title="PIN kiriting"
        message={message}
        disabled={lockedOut}
        onComplete={async (pin) => {
          const ok = await check(pin);
          if (ok) unlock();
          return ok;
        }}
        onBiometric={biometricOn ? tryBiometric : undefined}
      />
      <Pressable
        style={s.link}
        onPress={forgotPin}
        hitSlop={8}
        accessibilityRole="button"
      >
        <Text style={s.linkText}>PIN'ni unutdingizmi?</Text>
      </Pressable>
    </View>
  );
}

// ---------- Birinchi marta: PIN o'rnatish ----------

function askYesNo(title: string, message: string, yes: string, no: string) {
  return new Promise<boolean>((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: no, style: "cancel", onPress: () => resolve(false) },
        { text: yes, onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

async function offerBiometric() {
  if (!(await canUseBiometric())) return;
  const yes = await askYesNo(
    "Barmoq izi",
    "Barmoq izi bilan kirishni yoqasizmi?",
    "Yoqish",
    "Yo'q",
  );
  if (!yes) return;
  // ishlashini bir marta tekshirib olamiz
  if (await authenticateBiometric("Barmoq izini tasdiqlang", "Bekor qilish"))
    await setBiometricEnabled(true);
}

function SetupFlow() {
  const { unlock, refreshHasPin } = useLock();
  const [first, setFirst] = useState<string | null>(null);
  const [message, setMessage] = useState("");

  async function onComplete(pin: string) {
    if (first === null) {
      setFirst(pin);
      setMessage("");
      return true;
    }
    if (pin !== first) {
      setFirst(null);
      setMessage("PIN mos kelmadi, qaytadan kiriting");
      return false;
    }
    try {
      await setPin(pin);
    } catch {
      setFirst(null);
      setMessage("PIN saqlanmadi, qaytadan urinib ko'ring");
      return false;
    }
    await offerBiometric();
    // avval qulfni ochamiz, keyin hasPin yangilanadi — "PIN kiriting" ekrani bir zum ham ko'rinmaydi
    unlock();
    refreshHasPin();
    return true;
  }

  return (
    <View style={s.flow}>
      <PinPad
        title={first === null ? "PIN o'rnating" : "PIN'ni takrorlang"}
        subtitle={
          first === null
            ? "Ilovaga kirish uchun 4 xonali PIN o'ylab toping"
            : "Tasdiqlash uchun yana bir bor kiriting"
        }
        message={message}
        onComplete={onComplete}
      />
    </View>
  );
}

const s = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.surface,
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    gap: spacing.xl,
  },
  brand: { alignItems: "center", gap: spacing.sm },
  brandIcon: {
    width: 56,
    height: 56,
    borderRadius: radius.full,
    backgroundColor: colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  brandText: { fontSize: fontSize.lg, fontWeight: "700", color: colors.text },
  flow: { flex: 1, alignItems: "center", justifyContent: "space-between" },
  link: { minHeight: 48, justifyContent: "center", paddingHorizontal: spacing.md },
  linkText: {
    fontSize: fontSize.md,
    color: colors.primary,
    textDecorationLine: "underline",
  },
});
