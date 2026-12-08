import { router, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { getCustomerDetails } from "@/db/customerDetails";
import { createPayment } from "@/db/payments";
import { rescheduleReminders } from "@/notifications/schedule";
import { formatInput, formatMoney, parseMoney } from "@/utils/format";

export default function PaymentScreen() {
  const { customerId } = useLocalSearchParams<{ customerId: string }>();
  const id = Number(customerId);
  const db = useSQLiteContext();

  const [name, setName] = useState("");
  const [balance, setBalance] = useState(0);
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getCustomerDetails(db, id).then((d) => {
      setName(d.customer?.full_name ?? "");
      setBalance(d.summary.balance);
    });
  }, [db, id]);

  const value = parseMoney(amount);
  const remaining = balance - value;

  async function handleSave() {
    setError("");
    if (value <= 0) return setError("Summani kiriting");
    if (value > balance)
      return setError(
        `Qarzi ${formatMoney(balance)}, undan ko'p bo'lishi mumkin emas`,
      );

    setSaving(true);
    try {
      await createPayment(db, id, value);
      rescheduleReminders(db).catch(() => {});
      router.back();
    } catch {
      setError("Saqlashda xato. Qaytadan urinib ko'ring");
      setSaving(false);
    }
  }

  return (
    <View style={s.container}>
      <Text style={s.muted}>
        {name} · qarzi {formatMoney(balance)}
      </Text>

      <Text style={s.label}>Qancha berdi</Text>
      <TextInput
        style={s.input}
        keyboardType="number-pad"
        autoFocus
        placeholder="0"
        value={amount}
        onChangeText={(t) => setAmount(formatInput(t))}
      />

      <Pressable
        style={s.chip}
        onPress={() => setAmount(formatInput(String(balance)))}
      >
        <Text>Hammasini to'ladi ({formatMoney(balance)})</Text>
      </Pressable>

      {value > 0 && value <= balance && (
        <View style={s.summary}>
          <Text style={s.muted}>Qoladi</Text>
          <Text style={s.summaryValue}>
            {remaining === 0 ? "Qarz yopiladi ✓" : formatMoney(remaining)}
          </Text>
        </View>
      )}

      {!!error && <Text style={s.error}>{error}</Text>}

      <Pressable
        style={[s.button, saving && { opacity: 0.6 }]}
        onPress={handleSave}
        disabled={saving}
      >
        <Text style={s.buttonText}>
          {saving ? "Saqlanmoqda..." : "Saqlash"}
        </Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, padding: 16, gap: 10, backgroundColor: "#fff" },
  label: { fontSize: 13, color: "#666", marginTop: 8 },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 22,
    fontWeight: "500",
  },
  chip: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    padding: 12,
    alignItems: "center",
  },
  summary: {
    flexDirection: "row",
    justifyContent: "space-between",
    padding: 12,
    borderRadius: 8,
    backgroundColor: "#f2f2f2",
  },
  summaryValue: { fontSize: 16, fontWeight: "600" },
  muted: { color: "#666" },
  error: { color: "#d00" },
  button: {
    backgroundColor: "#111",
    borderRadius: 8,
    padding: 14,
    alignItems: "center",
    marginTop: "auto",
    marginBottom: 16,
  },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "600" },
});
