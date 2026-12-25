import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { initials } from '@/lib/format';
import { avatarTints, color, radius, type } from '@/theme';
import { AppText } from './AppText';

type Props = { name: string; size: number; photoUri?: string | null; a11yLabel?: string };

// The same person always gets the same tint.
const tintOf = (name: string) => avatarTints[[...name].reduce((sum, c) => (sum * 35 + c.charCodeAt(0)) % 997, 0) % avatarTints.length];

export function Avatar({ name, size, photoUri, a11yLabel }: Props) {
  const shape = { width: size, height: size, borderRadius: size >= 96 ? radius.md : radius.pill };
  const label = { accessible: !!a11yLabel, accessibilityLabel: a11yLabel, accessibilityRole: 'image' as const };
  if (photoUri) return <Image source={{ uri: photoUri }} style={[shape, styles.photo]} contentFit="cover" {...label} />;
  const text = size >= 88 ? type.display : size >= 56 ? type.section : size >= 44 ? type.bodyStrong : type.caption;
  const tint = tintOf(name);
  return (
    <View style={[styles.box, shape, { backgroundColor: tint.bg }]} {...label}>
      <AppText style={[text, { color: tint.fg }]} maxFontSizeMultiplier={1.15} accessible={false}>{initials(name)}</AppText>
    </View>
  );
}

const RING = 4;

// How much of a patient's list is done. Always shown with the "to do" words, never alone.
export function ProgressAvatar({ done, todo, size, ...rest }: Props & { done: number; todo: number }) {
  const outer = size + RING * 4;
  const r = (outer - RING) / 2;
  const length = 2 * Math.PI * r;
  const share = done + todo === 0 ? 1 : done / (done + todo);
  return (
    <View style={[styles.box, styles.disc, { width: outer, height: outer }]}>
      <Svg width={outer} height={outer} style={styles.ring}>
        <Circle cx={outer / 2} cy={outer / 2} r={r} stroke={todo > 0 ? color.accent : color.border} strokeWidth={RING} fill="none" />
        <Circle
          cx={outer / 2} cy={outer / 2} r={r} stroke={color.primary} strokeWidth={RING} fill="none" strokeLinecap="round"
          strokeDasharray={`${length * share} ${length}`}
        />
      </Svg>
      <Avatar size={size} {...rest} />
    </View>
  );
}

const styles = StyleSheet.create({
  photo: { borderWidth: 1, borderColor: color.imageEdge },
  box: { alignItems: 'center', justifyContent: 'center' },
  disc: { borderRadius: radius.pill, backgroundColor: color.surface },
  ring: { position: 'absolute', transform: [{ rotate: '-90deg' }] },
});
