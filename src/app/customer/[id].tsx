import { useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";

export default function CustomerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <View style={{ padding: 16 }}>
      <Text>Mijoz #{id}</Text>
    </View>
  );
}
