import { router, useFocusEffect } from "expo-router";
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
import { getCustomersWithSummary, type DebtorRow } from "@/db/debtors";
import { formatMoney } from "@/utils/format";

export default function Customers() {
  const db = useSQLiteContext();
  const [rows, setRows] = useState<DebtorRow[]>([]);
  const [query, setQuery] = useState("");

  useFocusEffect(
    useCallback(() => {
      getCustomersWithSummary(db).then((all) =>
        setRows(
          all.sort((a, b) =>
            a.customer.full_name.localeCompare(b.customer.full_name),
          ),
        ),
      );
    }, [db]),
  );

  const q = query.trim().toLowerCase();
  const digits = q.replace(/\D/g, "");
  const filtered = q
    ? rows.filter(
        (r) =>
          r.customer.full_name.toLowerCase().includes(q) ||
          (digits.length > 0 &&
            r.customer.phone.replace(/\D/g, "").includes(digits)),
      )
    : rows;

  return (
    <FlatList
      style={{ backgroundColor: "#fff" }}
      data={filtered}
      keyExtractor={(r) => String(r.customer.id)}
      contentContainerStyle={s.list}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <TextInput
          style={s.search}
          placeholder="Ism yoki telefon"
          value={query}
          onChangeText={setQuery}
        />
      }
      ListEmptyComponent={
        <Text style={s.empty}>
          {q ? "Hech kim topilmadi" : "Hozircha mijozlar yo'q"}
        </Text>
      }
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
          <View style={{ flex: 1 }}>
            <Text style={s.name}>{item.customer.full_name}</Text>
            <Text style={s.muted}>{item.customer.phone}</Text>
          </View>
          {item.balance > 0 ? (
            <Text style={s.amount}>{formatMoney(item.balance)}</Text>
          ) : (
            <Text style={s.paid}>Qarzi yo'q</Text>
          )}
        </Pressable>
      )}
    />
  );
}

const s = StyleSheet.create({
  list: { padding: 16 },
  search: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    marginBottom: 8,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: "#eee",
  },
  name: { fontSize: 16, fontWeight: "500" },
  muted: { color: "#666", fontSize: 13, marginTop: 2 },
  amount: { fontSize: 16, fontWeight: "600" },
  paid: { color: "#2e7d32", fontSize: 14 },
  empty: { textAlign: "center", color: "#888", marginTop: 40 },
});
