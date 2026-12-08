import {
  FormInput,
  FormLayout,
  Hint,
  Label,
  ReadonlyText,
  ScreenMessage,
  Section,
} from "@/components/form";
import { getCustomerDetails } from "@/db/customerDetails";
import { getPayment, updatePayment } from "@/db/payments";
import type { Payment } from "@/db/types";
import { maxPaymentAmount } from "@/logic/balance";
import { rescheduleReminders } from "@/notifications/schedule";
import { formatDate } from "@/utils/date";
import { formatInput, formatMoney, parseMoney } from "@/utils/format";
import { router, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import type { SQLiteDatabase } from "expo-sqlite";
import { useEffect, useState } from "react";
import { View } from "react-native";

// to'lov uchun ruxsat etilgan eng katta summa (bazadagi joriy holat bo'yicha)
async function loadMax(db: SQLiteDatabase, payment: Payment) {
  const { customer, debts, payments, totalPaid } = await getCustomerDetails(
    db,
    payment.customer_id,
  );
  const totalDebts = debts.reduce((sum, d) => sum + d.amount, 0);
  const oldAmount =
    payments.find((p) => p.id === payment.id)?.amount ?? payment.amount;
  return {
    customerName: customer?.full_name ?? "",
    max: maxPaymentAmount(totalDebts, totalPaid, oldAmount),
  };
}

export default function EditPayment() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const paymentId = Number(id);
  const db = useSQLiteContext();

  // undefined — yuklanmoqda, null — topilmadi
  const [payment, setPayment] = useState<Payment | null | undefined>(
    undefined,
  );
  const [customerName, setCustomerName] = useState("");
  const [max, setMax] = useState(0);
  const [amount, setAmount] = useState("");

  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const p = await getPayment(db, paymentId);
      if (!active) return;
      setPayment(p);
      if (!p) return;
      setAmount(formatInput(String(p.amount)));
      const info = await loadMax(db, p);
      if (!active) return;
      setCustomerName(info.customerName);
      setMax(info.max);
    })();
    return () => {
      active = false;
    };
  }, [db, paymentId]);

  async function handleSave() {
    if (!payment) return;
    setError("");
    const value = parseMoney(amount);
    if (value <= 0) return setError("Summani kiriting");

    setSaving(true);
    try {
      const { max: freshMax } = await loadMax(db, payment);
      setMax(freshMax);
      if (value > freshMax) {
        setSaving(false);
        return setError(`Eng ko'pi ${formatMoney(freshMax)} bo'lishi mumkin.`);
      }

      await updatePayment(db, payment.id, value);
      rescheduleReminders(db).catch(() => {});
      router.back();
    } catch {
      setError("Saqlashda xato. Qaytadan urinib ko'ring");
      setSaving(false);
    }
  }

  if (payment === undefined) return <ScreenMessage />;
  if (payment === null) return <ScreenMessage text="To'lov topilmadi" />;

  return (
    <FormLayout error={error} saving={saving} onSave={handleSave}>
      <Section icon="person" title="Mijoz">
        <ReadonlyText>{customerName}</ReadonlyText>
        <Hint>To'lov sanasi: {formatDate(payment.created_at)}</Hint>
      </Section>

      <Section icon="money" title="To'lov">
        <View>
          <Label>Summa</Label>
          <FormInput
            big
            suffix="so'm"
            keyboardType="number-pad"
            placeholder="0"
            value={amount}
            onChangeText={(t) => setAmount(formatInput(t))}
            returnKeyType="done"
          />
        </View>
        {max > 0 && <Hint>Eng ko'pi: {formatMoney(max)}</Hint>}
      </Section>
    </FormLayout>
  );
}
