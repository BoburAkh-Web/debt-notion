import { Link, useFocusEffect, type Href } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { getDebtors, type DebtorRow } from "@/db/debtors";
import { formatMoney } from "@/utils/format";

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
    <Link href={href} asChild>
      <Pressable style={[s.menuBtn, primary && s.menuBtnPrimary]}>
        <Text style={s.menuIcon}>{icon}</Text>
        <View style={{ flex: 1 }}>
          <Text style={[s.menuTitle, primary && { color: "#fff" }]}>
            {title}
          </Text>
          {!!subtitle && (
            <Text style={[s.menuSub, primary && { color: "#ccc" }]}>
              {subtitle}
            </Text>
          )}
        </View>
        <Text style={[s.chevron, primary && { color: "#fff" }]}>›</Text>
      </Pressable>
    </Link>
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

  const total = debtors.reduce((sum, d) => sum + d.balance, 0);
  const overdue = debtors.filter((d) => d.status === "overdue").length;
  const dueSoon = debtors.filter((d) => d.status === "due_soon").length;

  return (
    <ScrollView contentContainerStyle={s.container}>
      <View style={s.totalCard}>
        <Text style={s.muted}>Jami qarz</Text>
        <Text style={s.totalValue}>{formatMoney(total)}</Text>
        <Text style={s.muted}>{debtors.length} kishi qarzdor</Text>
      </View>

      <Link href="/debtors" asChild>
        <Pressable style={s.statsRow}>
          <View style={[s.stat, { backgroundColor: "#fdecec" }]}>
            <Text style={[s.statValue, { color: "#c62828" }]}>{overdue}</Text>
            <Text style={{ color: "#c62828", fontSize: 13 }}>
              Muddati o'tgan
            </Text>
          </View>
          <View style={[s.stat, { backgroundColor: "#fff4d6" }]}>
            <Text style={[s.statValue, { color: "#8a5a00" }]}>{dueSoon}</Text>
            <Text style={{ color: "#8a5a00", fontSize: 13 }}>
              Bugun / ertaga
            </Text>
          </View>
        </Pressable>
      </Link>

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
});
