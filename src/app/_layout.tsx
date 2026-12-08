import { migrateDb } from "@/db/scheme";
import { LockProvider } from "@/security/LockProvider";
import { LockOverlay } from "@/security/LockScreen";
import { Stack } from "expo-router";
import { SQLiteProvider } from "expo-sqlite";

export default function RootLayout() {
  return (
    <SQLiteProvider databaseName="qarz-daftari.db" onInit={migrateDb}>
      <LockProvider>
        <Stack>
          <Stack.Screen name="index" options={{ title: "Qarz daftari" }} />
          <Stack.Screen name="debtors" options={{ title: "Qarzdorlar" }} />
          <Stack.Screen
            name="customers"
            options={{ title: "Barcha mijozlar" }}
          />
          <Stack.Screen name="debt/new" options={{ title: "Qarz yozish" }} />
          <Stack.Screen name="customer/[id]" options={{ title: "Mijoz" }} />
          <Stack.Screen
            name="payment/[customerId]"
            options={{ title: "To'lov" }}
          />
          <Stack.Screen
            name="debt/edit/[id]"
            options={{ title: "Qarzni tahrirlash" }}
          />
          <Stack.Screen
            name="payment/edit/[id]"
            options={{ title: "To'lovni tahrirlash" }}
          />
          <Stack.Screen
            name="customer/edit/[id]"
            options={{ title: "Mijozni tahrirlash" }}
          />
          <Stack.Screen name="settings" options={{ title: "Sozlamalar" }} />
        </Stack>
        {/* qulflangan bo'lsa — Stack ustida to'liq ekranli qatlam (Stack unmount qilinmaydi) */}
        <LockOverlay />
      </LockProvider>
    </SQLiteProvider>
  );
}
