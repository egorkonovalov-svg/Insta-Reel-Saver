import { Stack } from "expo-router";

export default function AppLayout() {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: "#fff" },
        headerTintColor: "#4F46E5",
        headerTitleStyle: { fontWeight: "700" },
      }}
    >
      <Stack.Screen name="index" options={{ title: "ReelMind" }} />
      <Stack.Screen name="add" options={{ title: "Add Reel", presentation: "modal" }} />
      <Stack.Screen name="reel/[id]" options={{ title: "" }} />
    </Stack>
  );
}
