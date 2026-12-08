import { Icon } from "@/components/form";
import { colors, fontSize, spacing } from "@/theme";
import { useState } from "react";
import { Alert, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLock } from "./LockProvider";
import { setPin } from "./pin";
import { PinPad } from "./PinPad";
import { usePinCheck } from "./usePinCheck";

// Eski PIN → yangi PIN → yangi PIN'ni takrorlash.
export function ChangePinModal({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) {
  const { locked } = useLock();
  // ilova qulflansa, modal qulf ekrani ustida qolib ketmasin
  return (
    <Modal
      visible={visible && !locked}
      animationType="slide"
      onRequestClose={onClose}
    >
      <ChangePinFlow onClose={onClose} />
    </Modal>
  );
}

type Step = "old" | "new" | "confirm";

const TITLES: Record<Step, string> = {
  old: "Eski PIN'ni kiriting",
  new: "Yangi PIN kiriting",
  confirm: "Yangi PIN'ni takrorlang",
};

function ChangePinFlow({ onClose }: { onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { check, lockedOut, message: checkMessage } = usePinCheck();
  const [step, setStep] = useState<Step>("old");
  const [newPin, setNewPin] = useState("");
  const [message, setMessage] = useState("");

  async function onComplete(pin: string) {
    if (step === "old") {
      const ok = await check(pin);
      if (ok) setStep("new");
      return ok;
    }
    if (step === "new") {
      setNewPin(pin);
      setMessage("");
      setStep("confirm");
      return true;
    }
    if (pin !== newPin) {
      setNewPin("");
      setMessage("PIN mos kelmadi, qaytadan kiriting");
      setStep("new");
      return false;
    }
    try {
      await setPin(pin);
    } catch {
      setMessage("PIN saqlanmadi, qaytadan urinib ko'ring");
      setStep("new");
      return false;
    }
    onClose();
    Alert.alert("Tayyor", "PIN o'zgartirildi");
    return true;
  }

  return (
    <View
      style={[
        s.screen,
        {
          paddingTop: insets.top + spacing.sm,
          paddingBottom: insets.bottom + spacing.lg,
        },
      ]}
    >
      <View style={s.header}>
        <Pressable
          style={s.closeBtn}
          onPress={onClose}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Yopish"
        >
          <Icon name="close" color={colors.text} />
          <Text style={s.closeText}>Bekor qilish</Text>
        </Pressable>
      </View>

      <View style={s.body}>
        <PinPad
          title={TITLES[step]}
          message={step === "old" ? checkMessage : message}
          disabled={step === "old" && lockedOut}
          onComplete={onComplete}
        />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
  },
  header: { flexDirection: "row" },
  closeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    minHeight: 48,
  },
  closeText: { fontSize: fontSize.md, color: colors.text },
  body: { flex: 1, alignItems: "center", justifyContent: "center" },
});
