// Tahrirlash formalari uchun umumiy UI qismlari.
// Ko'rinishi app/debt/new.tsx bilan bir xil (theme.ts ranglari va o'lchamlari).

import { colors, fontSize, radius, spacing, touch } from "@/theme";
import { formatDate } from "@/utils/date";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useHeaderHeight } from "expo-router/react-navigation";
import { SymbolView, type AndroidSymbol, type SFSymbol } from "expo-symbols";
import {
  useEffect,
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

// ---------- Ikonkalar ----------

const sym = (ios: SFSymbol, android: AndroidSymbol) => ({
  ios,
  android,
  web: android,
});

const ICONS = {
  person: sym("person.fill", "person"),
  phone: sym("phone.fill", "call"),
  bag: sym("bag.fill", "shopping_bag"),
  money: sym("banknote.fill", "payments"),
  calendar: sym("calendar", "calendar_month"),
  chevron: sym("chevron.right", "chevron_right"),
  check: sym("checkmark", "check"),
  error: sym("exclamationmark.circle.fill", "error"),
  info: sym("info.circle.fill", "info"),
  trash: sym("trash.fill", "delete"),
  backup: sym("externaldrive.fill", "backup"),
  upload: sym("square.and.arrow.up", "upload"),
  restore: sym("arrow.counterclockwise", "restore"),
  lock: sym("lock.fill", "lock"),
  key: sym("key.fill", "key"),
  fingerprint: sym("touchid", "fingerprint"),
  backspace: sym("delete.left", "backspace"),
  close: sym("xmark", "close"),
};

export type IconName = keyof typeof ICONS;

export function Icon({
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
export const pressable =
  (base: StyleProp<ViewStyle>) =>
  ({ pressed }: PressableStateCallbackType) => [base, pressed && s.pressed];

// ---------- Kartochka ----------

export function Section({
  icon,
  title,
  children,
}: {
  icon: IconName;
  title: string;
  children: ReactNode;
}) {
  return (
    <View style={s.card}>
      <View style={s.cardHeader}>
        <View style={s.cardIcon}>
          <Icon name={icon} size={20} color={colors.primary} />
        </View>
        <Text style={s.cardTitle}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

export function Label({ children }: { children: ReactNode }) {
  return <Text style={s.label}>{children}</Text>;
}

export function Hint({ children }: { children: ReactNode }) {
  return <Text style={s.hint}>{children}</Text>;
}

// faqat o'qish uchun qiymat (masalan, mijoz ismi)
export function ReadonlyText({ children }: { children: ReactNode }) {
  return <Text style={s.readonly}>{children}</Text>;
}

// ---------- Input ----------

export type TextInputRef = ComponentRef<typeof TextInput>;

export function FormInput({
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

// ---------- Sana ----------

export function DateField({
  value,
  onChange,
  minimumDate,
}: {
  value: number;
  onChange: (ts: number) => void;
  minimumDate?: Date;
}) {
  const [showPicker, setShowPicker] = useState(false);
  return (
    <>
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
          <Text style={s.dateText}>{formatDate(value)}</Text>
          <Text style={s.hint}>Boshqa sana tanlash</Text>
        </View>
        <Icon name="chevron" size={20} color={colors.muted} />
      </Pressable>

      {showPicker && (
        <DateTimePicker
          value={new Date(value)}
          mode="date"
          minimumDate={minimumDate}
          onChange={(event, date) => {
            setShowPicker(false);
            if (event.type === "set" && date) {
              date.setHours(0, 0, 0, 0);
              onChange(date.getTime());
            }
          }}
        />
      )}
    </>
  );
}

// ---------- Sahifa qobig'i: scroll + sticky "Saqlash" ----------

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

export function FormLayout({
  children,
  error,
  saving,
  onSave,
}: {
  children: ReactNode;
  error: string;
  saving: boolean;
  onSave: () => void;
}) {
  const headerHeight = useHeaderHeight();
  const insets = useSafeAreaInsets();
  const keyboardVisible = useKeyboardVisible();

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
        {children}
      </ScrollView>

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
          onPress={onSave}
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

// yuklanayotganda yoki yozuv topilmaganda
export function ScreenMessage({ text }: { text?: string }) {
  return (
    <View style={s.center}>
      {text ? (
        <Text style={s.hint}>{text}</Text>
      ) : (
        <ActivityIndicator color={colors.primary} />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
    padding: spacing.xl,
  },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xl },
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

  // matnlar
  label: {
    fontSize: fontSize.md,
    fontWeight: "500",
    color: colors.muted,
    marginBottom: spacing.xs,
  },
  hint: { fontSize: fontSize.md, color: colors.muted },
  readonly: { fontSize: fontSize.lg, fontWeight: "600", color: colors.text },

  // input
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

  // sana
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
