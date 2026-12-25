import { Tabs } from 'expo-router/js-tabs';

// FloatingNav in the root layout is the only tab bar.
// Every tab is built at the start and stays attached, so changing tab never shows an empty frame.
export default function TabsLayout() {
  return (
    <Tabs tabBar={() => null} detachInactiveScreens={false} screenOptions={{ headerShown: false, lazy: false }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="patients" />
      <Tabs.Screen name="log" />
      <Tabs.Screen name="more" />
    </Tabs>
  );
}
