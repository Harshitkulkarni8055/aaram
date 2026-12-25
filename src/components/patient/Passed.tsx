import { StyleSheet, View } from 'react-native';
import { ArrowRight } from '@/components/icons';
import { AppText, Avatar } from '@/components/ui';
import { copy } from '@/constants/copy';
import { firstName } from '@/lib/format';
import { color, space } from '@/theme';

// Who a handover ticket goes from and to.
export function Passed({ from, to, time }: { from: string; to: string; time?: string }) {
  const text = [copy.home.passed(firstName(from), firstName(to)), time].filter(Boolean).join(', ');
  return (
    <View style={styles.row} accessible accessibilityLabel={text}>
      <Avatar name={from} size={36} />
      <ArrowRight size={20} strokeWidth={2} color={color.ink} />
      <Avatar name={to} size={36} />
      <AppText style={styles.flex}>{text}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flex: { flex: 1 },
});
