import {
  FormInput,
  FormLayout,
  Icon,
  pressable,
  ScreenMessage,
  Section,
  type TextInputRef,
} from "@/components/form";
import {
  deleteCustomer,
  getCustomer,
  updateCustomer,
} from "@/db/customers";
import type { Customer } from "@/db/types";
import { rescheduleReminders } from "@/notifications/schedule";
import { colors, fontSize, radius, spacing, touch } from "@/theme";
import { router, useLocalSearchParams } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useRef, useState } from "react";
import { Alert, Pressable, StyleSheet, Text } from "react-native";

export default function EditCustomer() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const customerId = Number(id);
  const db = useSQLiteContext();

  // undefined — yuklanmoqda, null — topilmadi
  const [customer, setCustomer] = useState<Customer | null | undefined>(
    undefined,
  );
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");

  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const phoneRef = useRef<TextInputRef>(null);

  useEffect(() => {
    let active = true;
    getCustomer(db, customerId).then((c) => {
      if (!active) return;
      setCustomer(c);
      if (!c) return;
      setFullName(c.full_name);
      setPhone(c.phone);
    });
    return () => {
      active = false;
    };
  }, [db, customerId]);

  async function handleSave() {
    if (!customer) return;
    setError("");
    if (!fullName.trim()) return setError("Ism familiyani kiriting");
    if (phone.replace(/\D/g, "").length < 9)
      return setError("Telefon raqamni to'liq kiriting");

    setSaving(true);
    try {
      await updateCustomer(db, customer.id, { fullName, phone });
      // eslatmalarda mijoz ismi bor — yangilash kerak
      rescheduleReminders(db).catch(() => {});
      router.back();
    } catch {
      setError("Saqlashda xato. Qaytadan urinib ko'ring");
      setSaving(false);
    }
  }

  function handleDelete() {
    if (!customer) return;
    Alert.alert(
      "Mijozni o'chirish",
      `${customer.full_name} va uning BUTUN tarixi (qarzlar, to'lovlar) o'chiriladi. Bu amalni qaytarib bo'lmaydi.`,
      [
        { text: "Bekor qilish", style: "cancel" },
        {
          text: "O'chirish",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteCustomer(db, customer.id);
              rescheduleReminders(db).catch(() => {});
              router.dismissTo("/");
            } catch {
              setError("O'chirishda xato. Qaytadan urinib ko'ring");
            }
          },
        },
      ],
      { cancelable: true },
    );
  }

  if (customer === undefined) return <ScreenMessage />;
  if (customer === null) return <ScreenMessage text="Mijoz topilmadi" />;

  return (
    <FormLayout error={error} saving={saving} onSave={handleSave}>
      <Section icon="person" title="Mijoz">
        <FormInput
          icon="person"
          placeholder="Ism familiya"
          autoCapitalize="words"
          value={fullName}
          onChangeText={setFullName}
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => phoneRef.current?.focus()}
        />
        <FormInput
          ref={phoneRef}
          icon="phone"
          keyboardType="phone-pad"
          placeholder="+998 90 123 45 67"
          value={phone}
          onChangeText={setPhone}
          returnKeyType="done"
        />
      </Section>

      <Pressable
        style={pressable(s.deleteBtn)}
        onPress={handleDelete}
        accessibilityRole="button"
      >
        <Icon name="trash" color={colors.danger} />
        <Text style={s.deleteBtnText}>Mijozni o'chirish</Text>
      </Pressable>
    </FormLayout>
  );
}

const s = StyleSheet.create({
  deleteBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    minHeight: touch.button,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.danger,
    backgroundColor: colors.dangerLight,
    marginTop: spacing.xl,
  },
  deleteBtnText: {
    fontSize: fontSize.md,
    fontWeight: "700",
    color: colors.danger,
  },
});
