import { createCustomer, getCustomer, searchCustomers } from "@/db/customers";
import { createDebt } from "@/db/debts";
import type { Customer } from "@/db/types";
import { daysFromToday, formatDate } from "@/utils/date";
import { formatInput, formatMoney, parseMoney } from "@/utils/format";
import DateTimePicker from "@react-native-community/datetimepicker";
import { router, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

const DUE_OPTIONS = [
  { label: "Ertaga", days: 1 },
  { label: "3 kun", days: 3 },
  { label: "1 hafta", days: 7 },
  { label: "2 hafta", days: 14 },
];

export default function NewDebt() {
  const db = useSQLiteContext();
  const params = useLocalSearchParams<{ customerId?: string }>();

  // mijoz
  const [selected, setSelected] = useState<Customer | null>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Customer[]>([]);
  const [isNew, setIsNew] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("+998 ");

  // qarz
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [paidNow, setPaidNow] = useState("");
  const [dueDate, setDueDate] = useState(daysFromToday(7));
  const [showPicker, setShowPicker] = useState(false);

  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  // mijoz sahifasidan "+ Yana qarz" bosib kelsa — oldindan tanlangan
  useEffect(() => {
    if (params.customerId)
      getCustomer(db, Number(params.customerId)).then(setSelected);
  }, [db, params.customerId]);

  useEffect(() => {
    if (!query.trim()) return setResults([]);
    searchCustomers(db, query).then(setResults);
  }, [db, query]);

  const debtAmount = parseMoney(price) - parseMoney(paidNow);

  async function handleSave() {
    setError("");
    if (!selected && !isNew)
      return setError("Mijozni tanlang yoki yangisini qo'shing");
    if (isNew && (!newName.trim() || newPhone.replace(/\D/g, "").length < 9))
      return setError("Ism va telefon raqamni to'liq kiriting");
    if (!description.trim()) return setError("Nima olganini yozing");
    if (parseMoney(price) <= 0) return setError("Narxini kiriting");
    if (debtAmount <= 0)
      return setError("Hozir berilgan pul narxdan kam bo'lishi kerak");

    setSaving(true);
    try {
      await db.withTransactionAsync(async () => {
        const customerId = selected
          ? selected.id
          : await createCustomer(db, newName, newPhone);
        await createDebt(db, {
          customerId,
          description,
          amount: debtAmount,
          dueDate: dueDate,
        });
      });
      router.back();
    } catch {
      setError("Saqlashda xato. Qaytadan urinib ko'ring");
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={s.container}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={s.label}>Mijoz</Text>

        {selected ? (
          <View style={s.selected}>
            <Text style={s.selectedText}>
              {selected.full_name} · {selected.phone}
            </Text>
            {!params.customerId && (
              <Pressable onPress={() => setSelected(null)}>
                <Text style={s.link}>O'zgartirish</Text>
              </Pressable>
            )}
          </View>
        ) : isNew ? (
          <>
            <TextInput
              style={s.input}
              placeholder="Ism familiya"
              value={newName}
              onChangeText={setNewName}
            />
            <TextInput
              style={s.input}
              keyboardType="phone-pad"
              value={newPhone}
              onChangeText={setNewPhone}
            />
            <Pressable onPress={() => setIsNew(false)}>
              <Text style={s.link}>Mavjud mijozni tanlash</Text>
            </Pressable>
          </>
        ) : (
          <>
            <TextInput
              style={s.input}
              placeholder="Ism yoki telefon bo'yicha qidirish"
              value={query}
              onChangeText={setQuery}
            />
            {results.map((c) => (
              <Pressable
                key={c.id}
                style={s.result}
                onPress={() => {
                  setSelected(c);
                  setQuery("");
                }}
              >
                <Text>{c.full_name}</Text>
                <Text style={s.muted}>{c.phone}</Text>
              </Pressable>
            ))}
            <Pressable
              onPress={() => {
                setIsNew(true);
                setNewName(query);
              }}
            >
              <Text style={s.link}>+ Yangi mijoz</Text>
            </Pressable>
          </>
        )}

        <Text style={s.label}>Nima oldi</Text>
        <TextInput
          style={s.input}
          placeholder="Kraska + cho'tka"
          value={description}
          onChangeText={setDescription}
        />

        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={s.label}>Narxi</Text>
            <TextInput
              style={s.input}
              keyboardType="number-pad"
              placeholder="100 000"
              value={price}
              onChangeText={(t) => setPrice(formatInput(t))}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.label}>Hozir berdi</Text>
            <TextInput
              style={s.input}
              keyboardType="number-pad"
              placeholder="0"
              value={paidNow}
              onChangeText={(t) => setPaidNow(formatInput(t))}
            />
          </View>
        </View>

        {debtAmount > 0 && (
          <View style={s.summary}>
            <Text style={s.muted}>Qarzga yoziladi</Text>
            <Text style={s.summaryValue}>{formatMoney(debtAmount)}</Text>
          </View>
        )}

        <Text style={s.label}>Qachon qaytaradi</Text>

        <Pressable style={s.dateBox} onPress={() => setShowPicker(true)}>
          <Text style={s.dateText}>{formatDate(dueDate)}</Text>
          <Text style={s.link}>Sana tanlash</Text>
        </Pressable>

        <View style={s.chips}>
          {DUE_OPTIONS.map((o) => {
            const value = daysFromToday(o.days);
            const active = dueDate === value;
            return (
              <Pressable
                key={o.days}
                onPress={() => setDueDate(value)}
                style={[s.chip, active && s.chipActive]}
              >
                <Text style={active ? s.chipActiveText : undefined}>
                  {o.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {showPicker && (
          <DateTimePicker
            value={new Date(dueDate)}
            mode="date"
            minimumDate={new Date()}
            onChange={(event, date) => {
              setShowPicker(false);
              if (event.type === "set" && date) {
                date.setHours(0, 0, 0, 0);
                setDueDate(date.getTime());
              }
            }}
          />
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
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  container: { padding: 16, gap: 8, paddingBottom: 40 },
  label: { fontSize: 13, color: "#666", marginTop: 8 },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    backgroundColor: "#fff",
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
  },
  row: { flexDirection: "row", gap: 8 },
  selected: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 12,
    borderRadius: 8,
    backgroundColor: "#eef4ff",
  },
  selectedText: { fontSize: 16, flexShrink: 1 },
  result: { padding: 12, borderBottomWidth: 1, borderColor: "#eee" },
  muted: { color: "#666" },
  link: { color: "#1a66d9", paddingVertical: 6 },
  summary: {
    flexDirection: "row",
    justifyContent: "space-between",
    padding: 12,
    borderRadius: 8,
    backgroundColor: "#f2f2f2",
    marginTop: 8,
  },
  summaryValue: { fontSize: 16, fontWeight: "600" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipActive: { backgroundColor: "#1a66d9", borderColor: "#1a66d9" },
  chipActiveText: { color: "#fff" },
  error: { color: "#d00", marginTop: 8 },
  button: {
    backgroundColor: "#111",
    borderRadius: 8,
    padding: 14,
    alignItems: "center",
    marginTop: 16,
  },
  buttonText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  dateBox: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    padding: 12,
    backgroundColor: "#fff",
  },
  dateText: { fontSize: 16, fontWeight: "500" },
});
