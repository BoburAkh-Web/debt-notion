// 4 xonali PIN klaviaturasi: tepada nuqtalar, pastda katta raqamli tugmalar.
// Tizim klaviaturasi ishlatilmaydi. 4-raqam kiritilishi bilan onComplete chaqiriladi.

import { Icon } from "@/components/form";
import { colors, fontSize, radius, spacing } from "@/theme";
import { useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { PIN_LENGTH } from "./pin";

const KEY_SIZE = 72; // kamida 64dp
const KEY_ROWS = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
  ["bio", "0", "del"],
] as const;

type Props = {
  title: string;
  subtitle?: string;
  message?: string;
  messageTone?: "error" | "muted";
  disabled?: boolean;
  // true — qabul qilindi (nuqtalar tozalanadi), false — xato (qizarib silkinadi, keyin tozalanadi)
  onComplete: (pin: string) => Promise<boolean>;
  // berilsa — chap pastda barmoq izi tugmasi chiqadi
  onBiometric?: () => void;
};

export function PinPad({
  title,
  subtitle,
  message,
  messageTone = "error",
  disabled,
  onComplete,
  onBiometric,
}: Props) {
  const [pin, setPinState] = useState("");
  const [errorFlash, setErrorFlash] = useState(false);
  // tez-tez bosilganda raqam yo'qolmasligi uchun ref
  const pinRef = useRef("");
  const busyRef = useRef(false);
  const shake = useRef(new Animated.Value(0)).current;

  function setPin(value: string) {
    pinRef.current = value;
    setPinState(value);
  }

  function shakeAndClear() {
    setErrorFlash(true);
    shake.setValue(0);
    Animated.sequence(
      [14, -14, 10, -10, 5, -5, 0].map((toValue) =>
        Animated.timing(shake, {
          toValue,
          duration: 45,
          useNativeDriver: true,
        }),
      ),
    ).start(() => {
      setErrorFlash(false);
      setPin("");
      busyRef.current = false;
    });
  }

  async function submit(value: string) {
    busyRef.current = true;
    let ok = false;
    try {
      ok = await onComplete(value);
    } catch {
      ok = false;
    }
    if (ok) {
      setPin("");
      busyRef.current = false;
    } else {
      shakeAndClear();
    }
  }

  function press(key: string) {
    if (busyRef.current || disabled) return;
    if (key === "del") {
      setPin(pinRef.current.slice(0, -1));
      return;
    }
    if (pinRef.current.length >= PIN_LENGTH) return;
    const next = pinRef.current + key;
    setPin(next);
    if (next.length === PIN_LENGTH) submit(next);
  }

  return (
    <View style={s.wrap}>
      <Text style={s.title}>{title}</Text>
      {!!subtitle && <Text style={s.subtitle}>{subtitle}</Text>}

      <Animated.View
        style={[s.dots, { transform: [{ translateX: shake }] }]}
        accessible
        accessibilityLabel={`${pin.length} ta raqam kiritildi, ${PIN_LENGTH} tadan`}
      >
        {Array.from({ length: PIN_LENGTH }, (_, i) => (
          <View
            key={i}
            style={[
              s.dot,
              i < pin.length && s.dotFilled,
              errorFlash && s.dotError,
            ]}
          />
        ))}
      </Animated.View>

      <Text
        style={[s.message, messageTone === "error" && s.messageError]}
        accessibilityLiveRegion="polite"
      >
        {message || " "}
      </Text>

      <View style={[s.pad, disabled && s.padDisabled]}>
        {KEY_ROWS.map((row, r) => (
          <View key={r} style={s.row}>
            {row.map((key) => {
              if (key === "bio") {
                return onBiometric ? (
                  <Pressable
                    key={key}
                    style={({ pressed }) => [s.key, s.keyGhost, pressed && s.keyPressed]}
                    onPress={onBiometric}
                    accessibilityRole="button"
                    accessibilityLabel="Barmoq izi bilan kirish"
                  >
                    <Icon name="fingerprint" size={32} color={colors.primary} />
                  </Pressable>
                ) : (
                  <View key={key} style={s.keySpacer} />
                );
              }
              if (key === "del") {
                return (
                  <Pressable
                    key={key}
                    style={({ pressed }) => [s.key, s.keyGhost, pressed && s.keyPressed]}
                    onPress={() => press("del")}
                    disabled={disabled}
                    accessibilityRole="button"
                    accessibilityLabel="Oxirgi raqamni o'chirish"
                  >
                    <Icon name="backspace" size={28} color={colors.text} />
                  </Pressable>
                );
              }
              return (
                <Pressable
                  key={key}
                  style={({ pressed }) => [s.key, pressed && s.keyPressed]}
                  onPress={() => press(key)}
                  disabled={disabled}
                  accessibilityRole="button"
                  accessibilityLabel={key}
                >
                  <Text style={s.keyText}>{key}</Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { alignItems: "center", gap: spacing.md },
  title: {
    fontSize: fontSize.xl,
    fontWeight: "700",
    color: colors.text,
    textAlign: "center",
  },
  subtitle: {
    fontSize: fontSize.md,
    color: colors.muted,
    textAlign: "center",
  },

  dots: {
    flexDirection: "row",
    gap: spacing.lg,
    marginTop: spacing.md,
  },
  dot: {
    width: 18,
    height: 18,
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: colors.primary,
  },
  dotFilled: { backgroundColor: colors.primary },
  dotError: { backgroundColor: colors.danger, borderColor: colors.danger },

  message: {
    minHeight: 44,
    fontSize: fontSize.md,
    color: colors.muted,
    textAlign: "center",
    paddingHorizontal: spacing.lg,
  },
  messageError: { color: colors.danger, fontWeight: "600" },

  pad: { gap: spacing.md },
  padDisabled: { opacity: 0.4 },
  row: { flexDirection: "row", gap: spacing.xl },
  key: {
    width: KEY_SIZE,
    height: KEY_SIZE,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
  },
  keyGhost: { backgroundColor: colors.surface },
  keyPressed: { backgroundColor: colors.primaryLight },
  keySpacer: { width: KEY_SIZE, height: KEY_SIZE },
  keyText: { fontSize: 30, fontWeight: "500", color: colors.text },
});
