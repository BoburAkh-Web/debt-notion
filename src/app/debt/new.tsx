import { createCustomer, getCustomer, searchCustomers } from "@/db/customers";
import { createDebt } from "@/db/debts";
import type { Customer } from "@/db/types";
import { rescheduleReminders } from "@/notifications/schedule";
import { colors, fontSize, radius, spacing, touch } from "@/theme";
import { daysFromToday, formatDate } from "@/utils/date";
import { formatInput, formatMoney, parseMoney } from "@/utils/format";
import DateTimePicker from "@react-native-community/datetimepicker";
import { router, useLocalSearchParams } from "expo-router";
import { useHeaderHeight } from "expo-router/react-navigation";
import { useSQLiteContext } from "expo-sqlite";
import { SymbolView, type AndroidSymbol, type SFSymbol } from "expo-symbols";
import {
  useEffect,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
  type Ref,
} from "react";
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type PressableStateCallbackType,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const DUE_OPTIONS = [
  { label: "Ertaga", days: 1 },
  { label: "3 kun", days: 3 },
  { label: "1 hafta", days: 7 },
  { label: "2 hafta", days: 14 },
];

// ---------- UI yordamchilari ----------

const sym = (ios: SFSymbol, android: AndroidSymbol) => ({
  ios,
  android,
  web: android,
});

const ICONS = {
  person: sym("person.fill", "person"),
  personAdd: sym("person.badge.plus", "person_add"),
  phone: sym("phone.fill", "call"),
  bag: sym("bag.fill", "shopping_bag"),
  calendar: sym("calendar", "calendar_month"),
  search: sym("magnifyingglass", "search"),
  list: sym("list.bullet", "list"),
  edit: sym("pencil", "edit"),
  chevron: sym("chevron.right", "chevron_right"),
  check: sym("checkmark", "check"),
  error: sym("exclamationmark.circle.fill", "error"),
};

type IconName = keyof typeof ICONS;

function Icon({
  name,
  size = 22,
  color = colors.text,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) {
  return <SymbolView name={ICONS[name]} size={size} tintColor={color} />;
}

// bosilganda xira bo'lish effekti
const pressable =
  (base: StyleProp<ViewStyle>) =>
  ({ pressed }: PressableStateCallbackType) => [base, pressed && s.pressed];

function Section({
  icon,
  title,
  action,
  children,
}: {
  icon: IconName;
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <View style={s.card}>
      <View style={s.cardHeader}>
        <View style={s.cardIcon}>
          <Icon name={icon} size={20} color={colors.primary} />
        </View>
        <Text style={s.cardTitle}>{title}</Text>
        {action}
      </View>
      {children}
    </View>
  );
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = (parts[0]?.[0] ?? "") + (parts[1]?.[0] ?? "");
  return letters.toUpperCase() || "?";
}

function Avatar({ name, size = 48 }: { name: string; size?: number }) {
  return (
    <View
      style={[s.avatar, { width: size, height: size, borderRadius: size / 2 }]}
    >
      <Text style={[s.avatarText, { fontSize: Math.round(size * 0.38) }]}>
        {initials(name)}
      </Text>
    </View>
  );
}

type TextInputRef = ComponentRef<typeof TextInput>;

function FormInput({
  ref,
  icon,
  suffix,
  big,
  style,
  onFocus,
  onBlur,
  ...props
}: TextInputProps & {
  ref?: Ref<TextInputRef>;
  icon?: IconName;
  suffix?: string;
  big?: boolean;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[s.inputBox, focused && s.inputBoxFocused]}>
      {!!icon && (
        <Icon name={icon} color={focused ? colors.primary : colors.muted} />
      )}
      <TextInput
        ref={ref}
        placeholderTextColor={colors.placeholder}
        {...props}
        style={[s.input, big && s.inputBig, style]}
        onFocus={(e) => {
          setFocused(true);
          onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          onBlur?.(e);
        }}
      />
      {!!suffix && <Text style={s.suffix}>{suffix}</Text>}
    </View>
  );
}

// klaviatura ochiqligida footer'dagi pastki safe-area bo'shlig'i kerak emas
function useKeyboardVisible() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () =>
      setVisible(true),
    );
    const hide = Keyboard.addListener("keyboardDidHide", () =>
      setVisible(false),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return visible;
}

// ---------- Sahifa ----------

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

  // UI
  const headerHeight = useHeaderHeight();
  const insets = useSafeAreaInsets();
  const keyboardVisible = useKeyboardVisible();
  const phoneRef = useRef<TextInputRef>(null);
  const descriptionRef = useRef<TextInputRef>(null);
  const priceRef = useRef<TextInputRef>(null);
  const paidRef = useRef<TextInputRef>(null);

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
      rescheduleReminders(db).catch(() => {});
      router.back();
    } catch {
      setError("Saqlashda xato. Qaytadan urinib ko'ring");
      setSaving(false);
    }
  }

  const changeCustomerButton =
    selected && !params.customerId ? (
      <Pressable
        style={pressable(s.smallOutlineBtn)}
        onPress={() => setSelected(null)}
        accessibilityRole="button"
      >
        <Icon name="edit" size={18} color={colors.primary} />
        <Text style={s.smallOutlineBtnText}>O'zgartirish</Text>
      </Pressable>
    ) : undefined;

  return (
    <KeyboardAvoidingView
      style={s.screen}
      behavior="padding"
      keyboardVerticalOffset={headerHeight}
    >
      <ScrollView
        style={s.flex}
        contentContainerStyle={s.content}
        keyboardShouldPersistTaps="handled"
      >
        {/* ---------- Mijoz ---------- */}
        <Section icon="person" title="Mijoz" action={changeCustomerButton}>
          {selected ? (
            <View style={s.selectedRow}>
              <Avatar name={selected.full_name} />
              <View style={s.flex}>
                <Text style={s.nameText} numberOfLines={2}>
                  {selected.full_name}
                </Text>
                <Text style={s.mutedText}>{selected.phone}</Text>
              </View>
            </View>
          ) : isNew ? (
            <View style={s.stack}>
              <FormInput
                icon="person"
                placeholder="Ism familiya"
                autoCapitalize="words"
                value={newName}
                onChangeText={setNewName}
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => phoneRef.current?.focus()}
              />
              <FormInput
                ref={phoneRef}
                icon="phone"
                keyboardType="phone-pad"
                value={newPhone}
                onChangeText={setNewPhone}
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => descriptionRef.current?.focus()}
              />
              <Pressable
                style={pressable(s.textBtn)}
                onPress={() => setIsNew(false)}
                accessibilityRole="button"
              >
                <Icon name="list" size={20} color={colors.primary} />
                <Text style={s.btnTextPrimary}>Mavjud mijozni tanlash</Text>
              </Pressable>
            </View>
          ) : (
            <View style={s.stack}>
              <FormInput
                icon="search"
                placeholder="Ism yoki telefon bo'yicha qidirish"
                value={query}
                onChangeText={setQuery}
                returnKeyType="search"
              />
              {results.length > 0 && (
                <View style={s.results}>
                  {results.map((c, i) => (
                    <Pressable
                      key={c.id}
                      style={({ pressed }) => [
                        s.resultRow,
                        i > 0 && s.resultDivider,
                        pressed && s.pressed,
                      ]}
                      onPress={() => {
                        setSelected(c);
                        setQuery("");
                      }}
                      accessibilityRole="button"
                    >
                      <Avatar name={c.full_name} size={40} />
                      <View style={s.flex}>
                        <Text style={s.nameText} numberOfLines={1}>
                          {c.full_name}
                        </Text>
                        <Text style={s.mutedText}>{c.phone}</Text>
                      </View>
                      <Icon name="chevron" size={20} color={colors.muted} />
                    </Pressable>
                  ))}
                </View>
              )}
              <Pressable
                style={pressable(s.outlineBtn)}
                onPress={() => {
                  setIsNew(true);
                  setNewName(query);
                }}
                accessibilityRole="button"
              >
                <Icon name="personAdd" color={colors.primary} />
                <Text style={s.btnTextPrimary}>Yangi mijoz</Text>
              </Pressable>
            </View>
          )}
        </Section>

        {/* ---------- Nima oldi ---------- */}
        <Section icon="bag" title="Nima oldi">
          <FormInput
            ref={descriptionRef}
            placeholder="Kraska + cho'tka"
            value={description}
            onChangeText={setDescription}
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => priceRef.current?.focus()}
          />

          <View>
            <Text style={s.label}>Narxi</Text>
            <FormInput
              ref={priceRef}
              big
              suffix="so'm"
              keyboardType="number-pad"
              placeholder="100 000"
              value={price}
              onChangeText={(t) => setPrice(formatInput(t))}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => paidRef.current?.focus()}
            />
          </View>

          <View>
            <Text style={s.label}>Hozir berdi</Text>
            <FormInput
              ref={paidRef}
              big
              suffix="so'm"
              keyboardType="number-pad"
              placeholder="0"
              value={paidNow}
              onChangeText={(t) => setPaidNow(formatInput(t))}
              returnKeyType="done"
            />
          </View>

          {debtAmount > 0 && (
            <View style={s.debtBox}>
              <Text style={s.debtLabel}>Qarzga yoziladi</Text>
              <Text style={s.debtValue}>{formatMoney(debtAmount)}</Text>
            </View>
          )}
        </Section>

        {/* ---------- Qachon qaytaradi ---------- */}
        <Section icon="calendar" title="Qachon qaytaradi">
          <Pressable
            style={pressable(s.dateBox)}
            onPress={() => setShowPicker(true)}
            accessibilityRole="button"
            accessibilityHint="Sana tanlash oynasini ochadi"
          >
            <View style={s.dateIcon}>
              <Icon name="calendar" size={24} color={colors.primary} />
            </View>
            <View style={s.flex}>
              <Text style={s.dateText}>{formatDate(dueDate)}</Text>
              <Text style={s.mutedText}>Boshqa sana tanlash</Text>
            </View>
            <Icon name="chevron" size={20} color={colors.muted} />
          </Pressable>

          <View style={s.chips}>
            {DUE_OPTIONS.map((o) => {
              const value = daysFromToday(o.days);
              const active = dueDate === value;
              return (
                <Pressable
                  key={o.days}
                  onPress={() => setDueDate(value)}
                  style={({ pressed }) => [
                    s.chip,
                    active && s.chipActive,
                    pressed && s.pressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  {active && (
                    <Icon name="check" size={18} color={colors.onPrimary} />
                  )}
                  <Text style={[s.chipText, active && s.chipTextActive]}>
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
        </Section>
      </ScrollView>

      {/* ---------- Sticky footer ---------- */}
      <View
        style={[
          s.footer,
          {
            paddingBottom: keyboardVisible
              ? spacing.md
              : spacing.md + insets.bottom,
          },
        ]}
      >
        {!!error && (
          <View style={s.errorBox} accessibilityRole="alert">
            <Icon name="error" size={22} color={colors.danger} />
            <Text style={s.errorText}>{error}</Text>
          </View>
        )}

        <Pressable
          style={({ pressed }) => [
            s.saveBtn,
            saving && s.saveBtnDisabled,
            pressed && s.pressed,
          ]}
          onPress={handleSave}
          disabled={saving}
          accessibilityRole="button"
          accessibilityState={{ disabled: saving, busy: saving }}
        >
          {saving ? (
            <ActivityIndicator color={colors.onPrimary} />
          ) : (
            <Icon name="check" color={colors.onPrimary} />
          )}
          <Text style={s.saveBtnText}>
            {saving ? "Saqlanmoqda..." : "Saqlash"}
          </Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xl },
  stack: { gap: spacing.md },
  pressed: { opacity: 0.7 },

  // kartochka
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  cardIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    backgroundColor: colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  cardTitle: {
    flex: 1,
    fontSize: fontSize.lg,
    fontWeight: "700",
    color: colors.text,
  },

  // input
  label: {
    fontSize: fontSize.md,
    fontWeight: "500",
    color: colors.muted,
    marginBottom: spacing.xs,
  },
  inputBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: touch.button,
    paddingHorizontal: spacing.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  inputBoxFocused: { borderColor: colors.primary },
  input: {
    flex: 1,
    fontSize: fontSize.md,
    color: colors.text,
    paddingVertical: spacing.md,
  },
  inputBig: { fontSize: fontSize.xl, fontWeight: "600" },
  suffix: { fontSize: fontSize.md, fontWeight: "500", color: colors.muted },

  // mijoz
  avatar: {
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: colors.onPrimary, fontWeight: "700" },
  selectedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.primaryLight,
  },
  nameText: { fontSize: fontSize.lg, fontWeight: "600", color: colors.text },
  mutedText: { fontSize: fontSize.md, color: colors.muted, marginTop: 2 },
  results: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    overflow: "hidden",
  },
  resultRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: 64,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
  },
  resultDivider: { borderTopWidth: 1, borderTopColor: colors.border },

  // tugmalar
  outlineBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    minHeight: touch.button,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  smallOutlineBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    minHeight: touch.min,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  smallOutlineBtnText: {
    fontSize: fontSize.md,
    fontWeight: "600",
    color: colors.primary,
  },
  textBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    minHeight: touch.min,
  },
  btnTextPrimary: {
    fontSize: fontSize.md,
    fontWeight: "600",
    color: colors.primary,
  },

  // qarz summasi
  debtBox: {
    backgroundColor: colors.primaryLight,
    borderRadius: radius.md,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  debtLabel: {
    fontSize: fontSize.md,
    fontWeight: "600",
    color: colors.primary,
  },
  debtValue: {
    fontSize: fontSize.xxl,
    fontWeight: "700",
    color: colors.primary,
  },

  // muddat
  dateBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: 64,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  dateIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
  },
  dateText: { fontSize: fontSize.xl, fontWeight: "700", color: colors.text },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  chip: {
    flexGrow: 1,
    flexBasis: "40%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    minHeight: touch.min,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: fontSize.md, fontWeight: "500", color: colors.text },
  chipTextActive: { color: colors.onPrimary, fontWeight: "700" },

  // footer
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.dangerLight,
  },
  errorText: {
    flex: 1,
    fontSize: fontSize.md,
    fontWeight: "500",
    color: colors.danger,
  },
  saveBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    height: touch.button,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  saveBtnDisabled: { opacity: 0.7 },
  saveBtnText: {
    fontSize: fontSize.lg,
    fontWeight: "700",
    color: colors.onPrimary,
  },
});
