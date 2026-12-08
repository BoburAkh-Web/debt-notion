import {
  Link,
  Stack,
  router,
  useFocusEffect,
  useLocalSearchParams,
} from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useState } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { getDebtors, type DebtorRow } from "@/db/debtors";
import { formatShortDate } from "@/utils/date";
import { formatMoney } from "@/utils/format";

const FILTER_TITLES = {
  overdue: "Muddati o'tganlar",
  due_soon: "Bugun / ertaga",
} as const;
type Filter = keyof typeof FILTER_TITLES;

function StatusBadge({ row }: { row: DebtorRow }) {
  const { status, daysLeft, nextDueDate } = row;
  if (status === "overdue")
    return (
      <View style={[s.badge, s.red]}>
        <Text style={s.redText}>{-daysLeft!} kun o'tdi</Text>
      </View>
    );
  if (status === "due_soon")
    return (
      <View style={[s.badge, s.yellow]}>
        <Text style={s.yellowText}>{daysLeft === 0 ? "Bugun" : "Ertaga"}</Text>
      </View>
    );
  return <Text style={s.muted}>{formatShortDate(nextDueDate!)}</Text>;
}

export default function Debtors() {
  const db = useSQLiteContext();
  const [rows, setRows] = useState<DebtorRow[]>([]);
  const [query, setQuery] = useState("");

  useFocusEffect(
    useCallback(() => {
      getDebtors(db).then(setRows);
    }, [db]),
  );

  const { filter } = useLocalSearchParams<{ filter?: Filter }>();

  // avval status bo'yicha, keyin qidiruv bo'yicha
  const base = filter ? rows.filter((r) => r.status === filter) : rows;
  const total = base.reduce((sum, r) => sum + r.balance, 0);

  const q = query.trim().toLowerCase();
  const digits = q.replace(/\D/g, "");
  const filtered = q
    ? base.filter(
        (r) =>
          r.customer.full_name.toLowerCase().includes(q) ||
          (digits.length > 0 &&
            r.customer.phone.replace(/\D/g, "").includes(digits)),
      )
    : base;

  const emptyText = q
    ? "Hech kim topilmadi"
    : filter === "overdue"
      ? "Muddati o'tgan qarzdor yo'q"
      : filter === "due_soon"
        ? "Bugun va ertaga muddati tugaydigan qarz yo'q"
        : "Hozircha qarzdorlar yo'q";

  return (
    <View style={s.screen}>
      <Stack.Screen
        options={{ title: filter ? FILTER_TITLES[filter] : "Qarzdorlar" }}
      />
      <FlatList
        data={filtered}
        keyExtractor={(r) => String(r.customer.id)}
        contentContainerStyle={s.list}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={{ gap: 12, marginBottom: 8 }}>
            <View style={s.totalCard}>
              <Text style={s.muted}>Jami qarz · {base.length} kishi</Text>
              <Text style={s.totalValue}>{formatMoney(total)}</Text>
            </View>
            <TextInput
              style={s.search}
              placeholder="Ism yoki telefon"
              value={query}
              onChangeText={setQuery}
            />
          </View>
        }
        ListEmptyComponent={<Text style={s.empty}>{emptyText}</Text>}
        renderItem={({ item }) => (
          <Pressable
            style={s.row}
            onPress={() =>
              router.push({
                pathname: "/customer/[id]",
                params: { id: item.customer.id },
              })
            }
          >
            <View style={{ flex: 1, gap: 4, alignItems: "flex-start" }}>
              <Text style={s.name}>{item.customer.full_name}</Text>
              <StatusBadge row={item} />
            </View>
            <Text style={s.amount}>{formatMoney(item.balance)}</Text>
          </Pressable>
        )}
      />

      <Link href="/debt/new" asChild>
        <Pressable style={s.fab}>
          <Text style={s.fabText}>+ Qarz yozish</Text>
        </Pressable>
      </Link>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#fff" },
  list: { padding: 16, paddingBottom: 100 },
  totalCard: { backgroundColor: "#f2f2f2", borderRadius: 10, padding: 14 },
  totalValue: { fontSize: 24, fontWeight: "600", marginTop: 2 },
  search: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: "#eee",
  },
  name: { fontSize: 16, fontWeight: "500" },
  amount: { fontSize: 16, fontWeight: "600" },
  muted: { color: "#666", fontSize: 13 },
  badge: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 },
  red: { backgroundColor: "#fdecec" },
  redText: { color: "#c62828", fontSize: 12 },
  yellow: { backgroundColor: "#fff4d6" },
  yellowText: { color: "#8a5a00", fontSize: 12 },
  empty: { textAlign: "center", color: "#888", marginTop: 40 },
  fab: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 24,
    backgroundColor: "#111",
    borderRadius: 10,
    padding: 16,
    alignItems: "center",
  },
  fabText: { color: "#fff", fontSize: 16, fontWeight: "600" },
});
