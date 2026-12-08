import {
  BackupError,
  exportBackup,
  pickBackupFile,
  restoreBackup,
  type BackupData,
} from "@/backup/backup";
import { Hint, Icon, pressable, Section } from "@/components/form";
import { getSetting, LAST_BACKUP_AT } from "@/db/settings";
import { ChangePinModal } from "@/security/ChangePinModal";
import {
  authenticateBiometric,
  canUseBiometric,
  isBiometricEnabled,
  setBiometricEnabled,
} from "@/security/pin";
import { colors, fontSize, radius, spacing, touch } from "@/theme";
import { formatDate } from "@/utils/date";
import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";

function messageOf(e: unknown, fallback: string) {
  return e instanceof BackupError ? e.message : fallback;
}

export default function Settings() {
  const db = useSQLiteContext();
  // undefined — yuklanmoqda, null — hali backup qilinmagan
  const [lastBackup, setLastBackup] = useState<number | null | undefined>(
    undefined,
  );
  const [exporting, setExporting] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const busy = exporting || restoring;

  const loadLastBackup = useCallback(() => {
    getSetting(db, LAST_BACKUP_AT).then((v) =>
      setLastBackup(v ? Number(v) : null),
    );
  }, [db]);

  useFocusEffect(loadLastBackup);

  // ---------- Xavfsizlik ----------
  const [changePinOpen, setChangePinOpen] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricOn, setBiometricOn] = useState(false);

  useFocusEffect(
    useCallback(() => {
      canUseBiometric().then(setBiometricAvailable);
      isBiometricEnabled()
        .then(setBiometricOn)
        .catch(() => setBiometricOn(false));
    }, []),
  );

  async function toggleBiometric(value: boolean) {
    // yoqishdan oldin bir marta tasdiqlanadi
    if (
      value &&
      !(await authenticateBiometric("Barmoq izini tasdiqlang", "Bekor qilish"))
    )
      return;
    try {
      await setBiometricEnabled(value);
      setBiometricOn(value);
    } catch {
      Alert.alert("Xato", "Sozlamani saqlab bo'lmadi. Qaytadan urinib ko'ring.");
    }
  }

  async function handleExport() {
    setExporting(true);
    try {
      await exportBackup(db);
      loadLastBackup();
    } catch (e) {
      Alert.alert(
        "Backup qilinmadi",
        messageOf(e, "Backup qilishda xato. Qaytadan urinib ko'ring."),
      );
    } finally {
      setExporting(false);
    }
  }

  async function doRestore(data: BackupData) {
    setRestoring(true);
    try {
      await restoreBackup(db, data);
      Alert.alert(
        "Tayyor",
        "Ma'lumotlar tiklandi",
        [{ text: "OK", onPress: () => router.dismissTo("/") }],
        { cancelable: false },
      );
    } catch {
      Alert.alert(
        "Tiklanmadi",
        "Tiklashda xato. Hozirgi ma'lumot o'zgarmadi.",
      );
    } finally {
      setRestoring(false);
    }
  }

  async function handleRestore() {
    let data: BackupData | null;
    try {
      data = await pickBackupFile();
    } catch (e) {
      Alert.alert(
        "Faylni ochib bo'lmadi",
        messageOf(e, "Faylni o'qishda xato. Qaytadan urinib ko'ring."),
      );
      return;
    }
    if (!data) return; // bekor qilindi

    const picked = data;
    Alert.alert(
      "Backup'dan tiklash",
      `Backup sanasi: ${formatDate(picked.exportedAt)}\n` +
        `${picked.customers.length} mijoz, ${picked.debts.length} qarz, ${picked.payments.length} to'lov.\n\n` +
        "Hozirgi BARCHA ma'lumot o'chiriladi va backup'dagi bilan almashtiriladi.",
      [
        { text: "Bekor qilish", style: "cancel" },
        {
          text: "Tiklash",
          style: "destructive",
          onPress: () => doRestore(picked),
        },
      ],
      { cancelable: true },
    );
  }

  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      <Section icon="backup" title="Backup">
        <View>
          <Text style={s.label}>Oxirgi backup</Text>
          {lastBackup === undefined ? (
            <ActivityIndicator color={colors.primary} style={s.loader} />
          ) : (
            <Text style={[s.lastText, lastBackup === null && s.lastTextNone]}>
              {lastBackup === null
                ? "Hali backup qilinmagan"
                : formatDate(lastBackup)}
            </Text>
          )}
        </View>

        <Pressable
          style={({ pressed }) => [
            s.primaryBtn,
            busy && s.disabled,
            pressed && s.pressed,
          ]}
          onPress={handleExport}
          disabled={busy}
          accessibilityRole="button"
          accessibilityState={{ disabled: busy, busy: exporting }}
        >
          {exporting ? (
            <ActivityIndicator color={colors.onPrimary} />
          ) : (
            <Icon name="upload" color={colors.onPrimary} />
          )}
          <Text style={s.primaryBtnText}>Backup yuborish</Text>
        </Pressable>

        <Pressable
          style={pressable([s.dangerBtn, busy && s.disabled])}
          onPress={handleRestore}
          disabled={busy}
          accessibilityRole="button"
          accessibilityState={{ disabled: busy, busy: restoring }}
        >
          {restoring ? (
            <ActivityIndicator color={colors.danger} />
          ) : (
            <Icon name="restore" color={colors.danger} />
          )}
          <Text style={s.dangerBtnText}>Backup'dan tiklash</Text>
        </Pressable>

        <View style={s.note}>
          <Icon name="info" size={20} color={colors.primary} />
          <View style={s.flex}>
            <Hint>
              Backup faylini Telegram'dagi Saved Messages'ga yuboring. Telefon
              yo'qolsa yoki almashsa, shu fayl orqali hamma ma'lumot tiklanadi.
            </Hint>
          </View>
        </View>
      </Section>

      <Section icon="lock" title="Xavfsizlik">
        <Pressable
          style={pressable(s.outlineBtn)}
          onPress={() => setChangePinOpen(true)}
          accessibilityRole="button"
        >
          <Icon name="key" color={colors.primary} />
          <Text style={s.outlineBtnText}>PIN'ni o'zgartirish</Text>
        </Pressable>

        {biometricAvailable && (
          <View style={s.switchRow}>
            <Icon name="fingerprint" color={colors.primary} />
            <Text style={s.switchText}>Barmoq izi bilan kirish</Text>
            <Switch
              value={biometricOn}
              onValueChange={toggleBiometric}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={colors.surface}
              accessibilityLabel="Barmoq izi bilan kirish"
            />
          </View>
        )}
      </Section>

      <ChangePinModal
        visible={changePinOpen}
        onClose={() => setChangePinOpen(false)}
      />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xl },
  flex: { flex: 1 },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.6 },

  label: {
    fontSize: fontSize.md,
    fontWeight: "500",
    color: colors.muted,
    marginBottom: spacing.xs,
  },
  loader: { alignSelf: "flex-start" },
  lastText: { fontSize: fontSize.xl, fontWeight: "700", color: colors.text },
  lastTextNone: { color: colors.warning },

  primaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    height: touch.button,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  primaryBtnText: {
    fontSize: fontSize.lg,
    fontWeight: "700",
    color: colors.onPrimary,
  },
  dangerBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    minHeight: touch.button,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.danger,
    backgroundColor: colors.surface,
  },
  dangerBtnText: {
    fontSize: fontSize.md,
    fontWeight: "700",
    color: colors.danger,
  },
  outlineBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    minHeight: touch.button,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  outlineBtnText: {
    fontSize: fontSize.md,
    fontWeight: "700",
    color: colors.primary,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: touch.button,
  },
  switchText: { flex: 1, fontSize: fontSize.md, color: colors.text },
  note: {
    flexDirection: "row",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.primaryLight,
  },
});
