import { getBackupReminder } from "@/backup/backup";
import { getDebtors, type DebtorRow } from "@/db/debtors";
import {
  CHANNEL_ID,
  rescheduleReminders,
  setupNotifications,
} from "@/notifications/schedule";
import { colors, fontSize, radius, spacing } from "@/theme";
import { formatMoney } from "@/utils/format";
import * as Notifications from "expo-notifications"; // TEST — keyin o'chirish
import { router, useFocusEffect, type Href } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

function MenuButton({
  href,
  icon,
  title,
  subtitle,
  primary,
}: {
  href: Href;
  icon: string;
  title: string;
  subtitle?: string;
  primary?: boolean;
}) {
  return (
    <Pressable
      style={[s.menuBtn, primary && s.menuBtnPrimary]}
      onPress={() => router.push(href)}
    >
      <Text style={s.menuIcon}>{icon}</Text>
      <View style={{ flex: 1 }}>
        <Text style={[s.menuTitle, primary && { color: "#fff" }]}>{title}</Text>
        {!!subtitle && (
          <Text style={[s.menuSub, primary && { color: "#ccc" }]}>
            {subtitle}
          </Text>
        )}
      </View>
      <Text style={[s.chevron, primary && { color: "#fff" }]}>›</Text>
    </Pressable>
  );
}
export default function Home() {
  const db = useSQLiteContext();
  const [debtors, setDebtors] = useState<DebtorRow[]>([]);

  useFocusEffect(
    useCallback(() => {
      getDebtors(db).then(setDebtors);
    }, [db]),
  );

  // backup eslatmasi (sariq banner)
  const [backupWarning, setBackupWarning] = useState<string | null>(null);
  useFocusEffect(
    useCallback(() => {
      getBackupReminder(db)
        .then(setBackupWarning)
        .catch(() => setBackupWarning(null));
    }, [db]),
  );

  useEffect(() => {
    (async () => {
      await setupNotifications();
      await rescheduleReminders(db);

      // TEST — keyin o'chirish
      // (rescheduleReminders hammasini bekor qiladi, shuning uchun undan KEYIN)
      await Notifications.scheduleNotificationAsync({
        content: { title: "Qarz eslatmasi", body: "Eslatma ishlayapti ✓" },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: 10,
          channelId: CHANNEL_ID,
        },
      });

      // TEST — keyin o'chirish
      const scheduled = await Notifications.getAllScheduledNotificationsAsync();
      console.log(`Rejalashtirilgan eslatmalar: ${scheduled.length} ta`);
      scheduled
        .slice(0, 3)
        .forEach((n, i) => console.log(`${i + 1}.`, n.content.body));
    })().catch((e) => console.warn("Eslatmalarni sozlashda xato:", e));
  }, [db]);

  const total = debtors.reduce((sum, d) => sum + d.balance, 0);
  const overdue = debtors.filter((d) => d.status === "overdue").length;
  const dueSoon = debtors.filter((d) => d.status === "due_soon").length;

  return (
    <ScrollView contentContainerStyle={s.container}>
      {!!backupWarning && (
        <Pressable
          style={({ pressed }) => [s.banner, pressed && s.bannerPressed]}
          onPress={() => router.push("/settings")}
          accessibilityRole="button"
        >
          <Text style={s.bannerIcon}>⚠️</Text>
          <View style={{ flex: 1 }}>
            <Text style={s.bannerText}>{backupWarning}</Text>
            <Text style={s.bannerLink}>Backup qilish ›</Text>
          </View>
        </Pressable>
      )}

      <View style={s.totalCard}>
        <Text style={s.muted}>Jami qarz</Text>
        <Text style={s.totalValue}>{formatMoney(total)}</Text>
        <Text style={s.muted}>{debtors.length} kishi qarzdor</Text>
      </View>

      <View style={s.statsRow}>
        <Pressable
          style={[s.stat, { backgroundColor: "#fdecec" }]}
          onPress={() =>
            router.push({
              pathname: "/debtors",
              params: { filter: "overdue" },
            })
          }
        >
          <Text style={[s.statValue, { color: "#c62828" }]}>{overdue}</Text>
          <Text style={{ color: "#c62828", fontSize: 13 }}>
            Muddati o'tgan
          </Text>
        </Pressable>

        <Pressable
          style={[s.stat, { backgroundColor: "#fff4d6" }]}
          onPress={() =>
            router.push({
              pathname: "/debtors",
              params: { filter: "due_soon" },
            })
          }
        >
          <Text style={[s.statValue, { color: "#8a5a00" }]}>{dueSoon}</Text>
          <Text style={{ color: "#8a5a00", fontSize: 13 }}>
            Bugun / ertaga
          </Text>
        </Pressable>
      </View>

      <MenuButton href="/debt/new" icon="➕" title="Qarz yozish" primary />
      <MenuButton
        href="/debtors"
        icon="📋"
        title="Qarzdorlar"
        subtitle={`${debtors.length} kishi`}
      />
      <MenuButton
        href="/customers"
        icon="👥"
        title="Barcha mijozlar"
        subtitle="Qarzini to'laganlar ham"
      />
      <MenuButton href="/settings" icon="⚙️" title="Sozlamalar" />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: { padding: 16, gap: 12, backgroundColor: "#fff", flexGrow: 1 },
  totalCard: { backgroundColor: "#f2f2f2", borderRadius: 12, padding: 16 },
  totalValue: { fontSize: 28, fontWeight: "600", marginVertical: 2 },
  muted: { color: "#666", fontSize: 13 },
  statsRow: { flexDirection: "row", gap: 12 },
  stat: { flex: 1, borderRadius: 12, padding: 14 },
  statValue: { fontSize: 24, fontWeight: "600" },
  menuBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 12,
    padding: 16,
  },
  menuBtnPrimary: { backgroundColor: "#111", borderColor: "#111" },
  menuIcon: { fontSize: 22 },
  menuTitle: { fontSize: 17, fontWeight: "500" },
  menuSub: { fontSize: 13, color: "#666", marginTop: 2 },
  chevron: { fontSize: 24, color: "#999" },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.warningLight,
  },
  bannerPressed: { opacity: 0.7 },
  bannerIcon: { fontSize: fontSize.xl },
  bannerText: {
    fontSize: fontSize.md,
    fontWeight: "600",
    color: colors.warning,
  },
  bannerLink: {
    fontSize: fontSize.md,
    color: colors.warning,
    marginTop: spacing.xs,
    textDecorationLine: "underline",
  },
});
