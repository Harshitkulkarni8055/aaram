import { Tabs } from 'expo-router/js-tabs';
import { color } from '@/theme';

// FloatingNav in the root layout is the only tab bar.
// Every tab is built at the start and stays attached, so changing tab is instant and never shows an empty frame.
export default function TabsLayout() {
  return (
    <Tabs
      tabBar={() => null}
      detachInactiveScreens={false}
      screenOptions={{ headerShown: false, lazy: false, animation: 'none', sceneStyle: { backgroundColor: color.bg } }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="patients" />
      <Tabs.Screen name="log" />
      <Tabs.Screen name="more" />
    </Tabs>
  );
}
