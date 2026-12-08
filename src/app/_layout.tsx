import { migrateDb } from "@/db/scheme";
import { Stack } from "expo-router";
import { SQLiteProvider } from "expo-sqlite";

export default function RootLayout() {
  return (
    <SQLiteProvider databaseName="qarz-daftari.db" onInit={migrateDb}>
      <Stack>
        <Stack.Screen name="index" options={{ title: "Qarz daftari" }} />
        <Stack.Screen name="debtors" options={{ title: "Qarzdorlar" }} />
        <Stack.Screen name="customers" options={{ title: "Barcha mijozlar" }} />
        <Stack.Screen name="debt/new" options={{ title: "Qarz yozish" }} />
        <Stack.Screen name="customer/[id]" options={{ title: "Mijoz" }} />
        <Stack.Screen
          name="payment/[customerId]"
          options={{ title: "To'lov" }}
        />
      </Stack>
    </SQLiteProvider>
  );
}
