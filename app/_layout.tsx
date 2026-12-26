import { Barlow_400Regular } from '@expo-google-fonts/barlow/400Regular';
import { Barlow_500Medium } from '@expo-google-fonts/barlow/500Medium';
import { Barlow_600SemiBold } from '@expo-google-fonts/barlow/600SemiBold';
import { Barlow_700Bold } from '@expo-google-fonts/barlow/700Bold';
import { Barlow_800ExtraBold } from '@expo-google-fonts/barlow/800ExtraBold';
import { NotoSansDevanagari_400Regular } from '@expo-google-fonts/noto-sans-devanagari/400Regular';
import { NotoSansDevanagari_600SemiBold } from '@expo-google-fonts/noto-sans-devanagari/600SemiBold';
import { NotoSansTelugu_400Regular } from '@expo-google-fonts/noto-sans-telugu/400Regular';
import { NotoSansTelugu_600SemiBold } from '@expo-google-fonts/noto-sans-telugu/600SemiBold';
import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { FloatingNav } from '@/components/nav/FloatingNav';
import { ToastHost } from '@/components/ui/Toast';
import { useServerSync } from '@/api/useServerSync';
import { isSignedIn, useSession, useSignedIn } from '@/store/useSession';
import { useQuickNote } from '@/store/useQuickNote';
import { color } from '@/theme';

SplashScreen.preventAutoHideAsync();

// The router paints this behind every screen. Its own default is grey and flashes between pages.
const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: color.bg } };

// Screens closed with an X rise from the bottom. The rest slide in from the side.
// Every screen here needs a sign-in. A new screen must be added to one of these lists, or anyone can open it.
const PAGES = ['(tabs)', 'patient/[id]', 'profile', 'audit'];
const TASKS = ['handover', 'note/record', 'note/type', 'note/review', 'visitor/new', 'visitor/check'];

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Barlow_400Regular, Barlow_500Medium, Barlow_600SemiBold, Barlow_700Bold, Barlow_800ExtraBold,
    NotoSansDevanagari_400Regular, NotoSansDevanagari_600SemiBold,
    NotoSansTelugu_400Regular, NotoSansTelugu_600SemiBold,
  });
  const open = useQuickNote((s) => s.open);
  const signedIn = useSignedIn();
  const ready = loaded || !!error;
  useServerSync(signedIn);

  useEffect(() => { if (ready) SplashScreen.hide(); }, [ready]);
  // The token lasts one shift. Coming back to the app after that asks for a new sign-in.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      const { token, signOut } = useSession.getState();
      if (state === 'active' && token && !isSignedIn(token)) signOut();
    });
    return () => sub.remove();
  }, []);
  if (!ready) return null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <View style={styles.root} importantForAccessibility={open ? 'no-hide-descendants' : 'auto'}>
          <ThemeProvider value={theme}>
            <Stack screenOptions={{ headerShown: false, animation: 'ios_from_right', contentStyle: { backgroundColor: color.bg } }}>
              <Stack.Protected guard={signedIn} redirectTo="sign-in">
                {PAGES.map((name) => <Stack.Screen key={name} name={name} />)}
                {TASKS.map((name) => <Stack.Screen key={name} name={name} options={{ animation: 'fade_from_bottom' }} />)}
              </Stack.Protected>
              <Stack.Protected guard={!signedIn} redirectTo="(tabs)">
                <Stack.Screen name="sign-in" />
                <Stack.Screen name="sign-up" />
              </Stack.Protected>
            </Stack>
          </ThemeProvider>
        </View>
        {signedIn ? <FloatingNav /> : null}
        <ToastHost />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

// The colour shows behind screens while they slide. Without it, going back flashes white.
const styles = StyleSheet.create({ root: { flex: 1, backgroundColor: color.bg } });
