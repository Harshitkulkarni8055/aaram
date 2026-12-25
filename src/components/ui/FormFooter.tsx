import { type ReactNode, useEffect, useState } from 'react';
import { Keyboard, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { color, space } from '@/theme';

function useKeyboardOpen() {
  const [open, setOpen] = useState(() => Keyboard.isVisible());
  useEffect(() => {
    // The same events KeyboardAvoidingView uses, so both move together.
    const ios = Platform.OS === 'ios';
    const show = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setOpen(true));
    const hide = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setOpen(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  return open;
}

// The button area at the bottom of a screen. The keyboard already covers the system bar,
// so its inset is dropped while typing. Long forms hide the whole area until typing ends.
export function FormFooter({ children, hideWhileTyping = false }: { children: ReactNode; hideWhileTyping?: boolean }) {
  const insets = useSafeAreaInsets();
  const typing = useKeyboardOpen();
  if (typing && hideWhileTyping) return null;
  return (
    <View style={[styles.footer, { paddingBottom: typing ? space.sm : Math.max(insets.bottom, space.md) }]}>{children}</View>
  );
}

const styles = StyleSheet.create({
  footer: { paddingHorizontal: space.lg, paddingTop: space.md, gap: space.sm, borderTopWidth: 1, borderTopColor: color.border, backgroundColor: color.surface },
});
