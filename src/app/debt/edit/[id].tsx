import {
  DateField,
  FormInput,
  FormLayout,
  Label,
  ReadonlyText,
  ScreenMessage,
  Section,
  type TextInputRef,
} from "@/components/form";
import { getCustomerDetails } from "@/db/customerDetails";
import { getCustomer } from "@/db/customers";
import { getDebt, updateDebt } from "@/db/debts";
import type { Debt } from "@/db/types";
import { canUpdateDebt } from "@/logic/balance";
import { rescheduleReminders } from "@/notifications/schedule";
import { formatInput, formatMoney, parseMoney } from "@/utils/format";
import { router, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";

export default function EditDebt() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const debtId = Number(id);
  const db = useSQLiteContext();

  // undefined — yuklanmoqda, null — topilmadi
  const [debt, setDebt] = useState<Debt | null | undefined>(undefined);
  const [customerName, setCustomerName] = useState("");

  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [dueDate, setDueDate] = useState(0);

  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const amountRef = useRef<TextInputRef>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const d = await getDebt(db, debtId);
      if (!active) return;
      setDebt(d);
      if (!d) return;
      setDescription(d.description);
      setAmount(formatInput(String(d.amount)));
      setDueDate(d.due_date);
      const c = await getCustomer(db, d.customer_id);
      if (active) setCustomerName(c?.full_name ?? "");
    })();
    return () => {
      active = false;
    };
  }, [db, debtId]);

  async function handleSave() {
    if (!debt) return;
    setError("");
    const newAmount = parseMoney(amount);
    if (!description.trim()) return setError("Nima olganini yozing");
    if (newAmount <= 0) return setError("Summani kiriting");

    setSaving(true);
    try {
      // summalarni bazadan yangidan olamiz — ekran ochilgandan beri o'zgargan bo'lishi mumkin
      const { debts, totalPaid } = await getCustomerDetails(
        db,
        debt.customer_id,
      );
      const totalDebts = debts.reduce((sum, d) => sum + d.amount, 0);
      const oldAmount =
        debts.find((d) => d.id === debt.id)?.amount ?? debt.amount;

      if (!canUpdateDebt(totalDebts, totalPaid, oldAmount, newAmount)) {
        setSaving(false);
        return setError(
          `Bu mijoz ${formatMoney(totalPaid)} to'lagan. Qarzlar yig'indisi undan kam bo'lishi mumkin emas.`,
        );
      }

      await updateDebt(db, debt.id, {
        description,
        amount: newAmount,
        dueDate,
      });
      rescheduleReminders(db).catch(() => {});
      router.back();
    } catch {
      setError("Saqlashda xato. Qaytadan urinib ko'ring");
      setSaving(false);
    }
  }

  if (debt === undefined) return <ScreenMessage />;
  if (debt === null) return <ScreenMessage text="Qarz topilmadi" />;

  return (
    <FormLayout error={error} saving={saving} onSave={handleSave}>
      <Section icon="person" title="Mijoz">
        <ReadonlyText>{customerName}</ReadonlyText>
      </Section>

      <Section icon="bag" title="Nima oldi">
        <FormInput
          placeholder="Kraska + cho'tka"
          value={description}
          onChangeText={setDescription}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => amountRef.current?.focus()}
        />
        <View>
          <Label>Summa</Label>
          <FormInput
            ref={amountRef}
            big
            suffix="so'm"
            keyboardType="number-pad"
            placeholder="0"
            value={amount}
            onChangeText={(t) => setAmount(formatInput(t))}
            returnKeyType="done"
          />
        </View>
      </Section>

      <Section icon="calendar" title="Qachon qaytaradi">
        {/* minimumDate yo'q: eski qarzning muddati o'tgan bo'lishi mumkin */}
        <DateField value={dueDate} onChange={setDueDate} />
      </Section>
    </FormLayout>
  );
}
