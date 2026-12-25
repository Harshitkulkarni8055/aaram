import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { initials } from '@/lib/format';
import { color, radius, type } from '@/theme';
import { AppText } from './AppText';

type Props = { name: string; size: number; photoUri?: string | null; a11yLabel?: string };

export function Avatar({ name, size, photoUri, a11yLabel }: Props) {
  const shape = { width: size, height: size, borderRadius: size >= 96 ? radius.md : radius.pill };
  const label = { accessible: !!a11yLabel, accessibilityLabel: a11yLabel, accessibilityRole: 'image' as const };
  if (photoUri) return <Image source={{ uri: photoUri }} style={[shape, styles.photo]} contentFit="cover" {...label} />;
  const text = size >= 88 ? type.display : size >= 56 ? type.heading : type.bodyStrong;
  return (
    <View style={[styles.box, shape]} {...label}>
      <AppText tone="brand700" style={text} maxFontSizeMultiplier={1.15} accessible={false}>{initials(name)}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  photo: { borderWidth: 1, borderColor: color.imageEdge },
  box: { backgroundColor: color.brand200, alignItems: 'center', justifyContent: 'center' },
});
