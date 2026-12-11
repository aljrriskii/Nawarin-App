import { Stack } from "expo-router";

export default function RootLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="profil" options={{ headerShown: false, title: "Profil & Akun" }} />
      <Stack.Screen name="pengaturan" options={{ headerShown: false, title: "Pengaturan Akun" }} />
    </Stack>
  );
}
