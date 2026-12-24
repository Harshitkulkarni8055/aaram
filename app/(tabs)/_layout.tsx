import { Tabs } from 'expo-router/js-tabs';

// FloatingNav in the root layout is the only tab bar.
export default function TabsLayout() {
  return (
    <Tabs tabBar={() => null} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="patients" />
      <Tabs.Screen name="log" />
      <Tabs.Screen name="more" />
    </Tabs>
  );
}
