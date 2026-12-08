import { getCustomerDetails, type CustomerDetails } from "@/db/customerDetails";
import { deleteDebt } from "@/db/debts";
import { deletePayment } from "@/db/payments";
import type { Debt, Payment } from "@/db/types";
import {
  canDeleteDebt,
  getUnpaidDebts,
  type Summary,
} from "@/logic/balance";
import { rescheduleReminders } from "@/notifications/schedule";
import { colors } from "@/theme";
import { formatShortDate } from "@/utils/date";
import { formatMoney } from "@/utils/format";
import {
  router,
  Stack,
  useFocusEffect,
  useLocalSearchParams,
} from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useState } from "react";
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

type HistoryItem =
  | { kind: "debt"; key: string; at: number; debt: Debt; isPaid: boolean }
  | { kind: "payment"; key: string; at: number; payment: Payment };

function statusCard(sm: Summary) {
  if (sm.status === "paid")
    return { bg: "#e8f5e9", color: "#2e7d32", text: "Qarzi yo'q" };
  if (sm.status === "overdue")
    return {
      bg: "#fdecec",
      color: "#c62828",
      text: `Muddati ${-sm.daysLeft!} kun o'tdi`,
    };
  if (sm.status === "due_soon")
    return {
      bg: "#fff4d6",
      color: "#8a5a00",
      text:
        sm.daysLeft === 0
          ? "Bugun qaytarishi kerak"
          : "Ertaga qaytarishi kerak",
    };
  return {
    bg: "#f2f2f2",
    color: "#444",
    text: `Muddat: ${formatShortDate(sm.nextDueDate!)}`,
  };
}

export default function CustomerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const customerId = Number(id);
  const db = useSQLiteContext();
  const [data, setData] = useState<CustomerDetails | null>(null);

  const load = useCallback(() => {
    getCustomerDetails(db, customerId).then(setData);
  }, [db, customerId]);

  useFocusEffect(load);

  if (!data?.customer) return null;
  const { customer, debts, payments, totalPaid, summary } = data;

  function editItem(h: HistoryItem) {
    if (h.kind === "debt")
      router.push({
        pathname: "/debt/edit/[id]",
        params: { id: String(h.debt.id) },
      });
    else
      router.push({
        pathname: "/payment/edit/[id]",
        params: { id: String(h.payment.id) },
      });
  }

  function deleteItem(h: HistoryItem) {
    if (h.kind === "debt") {
      const totalDebts = debts.reduce((sum, d) => sum + d.amount, 0);
      if (!canDeleteDebt(totalDebts, totalPaid, h.debt.amount)) {
        Alert.alert(
          "O'chirib bo'lmaydi",
          "Bu qarzni o'chirib bo'lmaydi: mijozning to'lovlari qolgan qarzlardan oshib ketadi. Avval to'lovni tahrirlang yoki o'chiring.",
        );
        return;
      }
    }

    Alert.alert(
      "Rostdan o'chirasizmi?",
      h.kind === "debt"
        ? `${h.debt.description} · ${formatMoney(h.debt.amount)}`
        : `To'lov · ${formatMoney(h.payment.amount)}`,
      [
        { text: "Bekor qilish", style: "cancel" },
        {
          text: "O'chirish",
          style: "destructive",
          onPress: async () => {
            try {
              if (h.kind === "debt") await deleteDebt(db, h.debt.id);
              else await deletePayment(db, h.payment.id);
              rescheduleReminders(db).catch(() => {});
              load();
            } catch {
              Alert.alert("Xato", "O'chirishda xato. Qaytadan urinib ko'ring");
            }
          },
        },
      ],
      { cancelable: true },
    );
  }

  function openActions(h: HistoryItem) {
    Alert.alert(
      h.kind === "debt" ? h.debt.description : "To'lov",
      h.kind === "debt"
        ? `${formatMoney(h.debt.amount)} · muddat ${formatShortDate(h.debt.due_date)}`
        : `${formatMoney(h.payment.amount)} · ${formatShortDate(h.payment.created_at)}`,
      [
        { text: "Tahrirlash", onPress: () => editItem(h) },
        { text: "O'chirish", style: "destructive", onPress: () => deleteItem(h) },
        { text: "Bekor qilish", style: "cancel" },
      ],
      { cancelable: true },
    );
  }

  const unpaidIds = new Set(
    getUnpaidDebts(debts, totalPaid).map((u) => u.debt.id),
  );
  const history: HistoryItem[] = [
    ...debts.map((d) => ({
      kind: "debt" as const,
      key: `d${d.id}`,
      at: d.created_at,
      debt: d,
      isPaid: !unpaidIds.has(d.id),
    })),
    ...payments.map((p) => ({
      kind: "payment" as const,
      key: `p${p.id}`,
      at: p.created_at,
      payment: p,
    })),
  ].sort((a, b) => b.at - a.at);

  const card = statusCard(summary);

  return (
    <ScrollView contentContainerStyle={s.container}>
      <Stack.Screen
        options={{
          title: customer.full_name,
          headerRight: () => (
            <Pressable
              onPress={() =>
                router.push({
                  pathname: "/customer/edit/[id]",
                  params: { id: String(customerId) },
                })
              }
              style={s.headerBtn}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Mijozni tahrirlash"
            >
              <Text style={s.headerBtnText}>✏️ Tahrirlash</Text>
            </Pressable>
          ),
        }}
      />

      <View style={s.header}>
        <Text style={s.phone}>{customer.phone}</Text>
        <Pressable
          style={s.callBtn}
          onPress={() =>
            Linking.openURL(`tel:${customer.phone.replace(/\s/g, "")}`)
          }
        >
          <Text>📞 Qo'ng'iroq</Text>
        </Pressable>
      </View>

      <View style={[s.card, { backgroundColor: card.bg }]}>
        <Text style={{ color: card.color, fontSize: 13 }}>{card.text}</Text>
        <Text style={[s.balance, { color: card.color }]}>
          {formatMoney(summary.balance)}
        </Text>
      </View>

      <View style={s.actions}>
        {summary.balance > 0 && (
          <Pressable
            style={[s.btn, s.btnPrimary]}
            onPress={() =>
              router.push({
                pathname: "/payment/[customerId]",
                params: { customerId: String(customerId) },
              })
            }
          >
            <Text style={s.btnPrimaryText}>To'lov</Text>
          </Pressable>
        )}
        <Pressable
          style={s.btn}
          onPress={() =>
            router.push({
              pathname: "/debt/new",
              params: { customerId: String(customerId) },
            })
          }
        >
          <Text style={s.btnText}>+ Yana qarz</Text>
        </Pressable>
      </View>

      <Text style={s.sectionTitle}>Tarix</Text>
      {history.map((h) =>
        h.kind === "debt" ? (
          <Pressable
            key={h.key}
            style={({ pressed }) => [s.row, pressed && s.rowPressed]}
            onPress={() => openActions(h)}
            accessibilityRole="button"
          >
            <View style={{ flex: 1 }}>
              <Text style={[s.rowTitle, h.isPaid && s.paidText]}>
                {h.debt.description}
              </Text>
              <Text style={s.muted}>
                {formatShortDate(h.debt.created_at)} · muddat{" "}
                {formatShortDate(h.debt.due_date)}
                {h.isPaid ? " · ✓ yopilgan" : ""}
              </Text>
            </View>
            <Text style={[s.rowAmount, h.isPaid && s.paidText]}>
              +{formatMoney(h.debt.amount)}
            </Text>
          </Pressable>
        ) : (
          <Pressable
            key={h.key}
            style={({ pressed }) => [s.row, pressed && s.rowPressed]}
            onPress={() => openActions(h)}
            accessibilityRole="button"
          >
            <View style={{ flex: 1 }}>
              <Text style={s.rowTitle}>To'lov</Text>
              <Text style={s.muted}>
                {formatShortDate(h.payment.created_at)}
              </Text>
            </View>
            <Text style={[s.rowAmount, { color: "#2e7d32" }]}>
              −{formatMoney(h.payment.amount)}
            </Text>
          </Pressable>
        ),
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  container: {
    padding: 16,
    gap: 12,
    paddingBottom: 40,
    backgroundColor: "#fff",
    flexGrow: 1,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  phone: { fontSize: 16, color: "#444" },
  callBtn: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  card: { borderRadius: 10, padding: 14 },
  balance: { fontSize: 26, fontWeight: "600", marginTop: 2 },
  actions: { flexDirection: "row", gap: 8 },
  btn: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 10,
    padding: 14,
    alignItems: "center",
  },
  btnText: { fontSize: 16, fontWeight: "500" },
  btnPrimary: { backgroundColor: "#111", borderColor: "#111" },
  btnPrimaryText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  sectionTitle: { fontSize: 13, color: "#666", marginTop: 8 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: "#eee",
    gap: 8,
  },
  rowTitle: { fontSize: 15 },
  rowAmount: { fontSize: 15, fontWeight: "500" },
  paidText: { color: "#999", textDecorationLine: "line-through" },
  muted: { color: "#666", fontSize: 12, marginTop: 2 },
  rowPressed: { backgroundColor: colors.background },
  headerBtn: { minHeight: 44, justifyContent: "center", paddingHorizontal: 4 },
  headerBtnText: { color: colors.primary, fontSize: 16, fontWeight: "600" },
});
