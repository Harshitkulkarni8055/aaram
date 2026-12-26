import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';
import type { PartOfDay } from '@/lib/day';
import { color, radius } from '@/theme';

const RINGS = [180, 280, 380];
const SKY_RINGS = [124, 158, 192]; // small enough not to be cut off by the banner above
const SKY = 92;

// Decoration behind the orange headers: the rings of the logo.
// On Home it follows the day: a sun in the morning, a sun sinking into clouds in the afternoon, then a moon.
export function HeaderArt({ sky }: { sky?: PartOfDay }) {
  const centre = sky ? { top: 96, right: 72 } : { top: 20, right: 20 };
  return (
    <View style={styles.fill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <LinearGradient colors={[color.brand, color.brandSoft]} style={StyleSheet.absoluteFill} />
      {(sky ? SKY_RINGS : RINGS).map((size) => (
        <View key={size} style={[styles.ring, { width: size, height: size, top: centre.top - size / 2, right: centre.right - size / 2 }]} />
      ))}
      {sky ? (
        <View style={[styles.sky, { top: centre.top - SKY / 2, right: centre.right - SKY / 2 }]}>
          <LinearGradient colors={[color.surface, color.highlight]} style={StyleSheet.absoluteFill} />
          {sky === 'evening' ? <View style={styles.shade} /> : null}
        </View>
      ) : null}
      {sky === 'afternoon' ? (
        <>
          <Cloud tint={color.watermark} width={88} top={centre.top - 14} right={centre.right - 64} />
          <Cloud tint={color.surface} width={116} top={centre.top + 6} right={centre.right - 38} />
        </>
      ) : null}
    </View>
  );
}

// A flat base with two round tops, all one colour so the parts read as one shape.
function Cloud({ tint, width, top, right }: { tint: string; width: number; top: number; right: number }) {
  const part = (left: number, y: number, w: number, h = w) => (
    <View style={[styles.puff, { backgroundColor: tint, left: left * width, top: y * width, width: w * width, height: h * width }]} />
  );
  return (
    <View style={{ position: 'absolute', top, right, width, height: width * 0.46 }}>
      {part(0, 0.2, 1, 0.26)}
      {part(0.16, 0.08, 0.34)}
      {part(0.4, 0, 0.42)}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    ...StyleSheet.absoluteFill, overflow: 'hidden', pointerEvents: 'none',
    borderBottomLeftRadius: radius.curve, borderBottomRightRadius: radius.curve,
  },
  ring: { position: 'absolute', borderRadius: radius.pill, borderWidth: 1, borderColor: color.ring, backgroundColor: color.halo },
  sky: { position: 'absolute', width: SKY, height: SKY, borderRadius: radius.pill, overflow: 'hidden' },
  shade: { position: 'absolute', width: SKY, height: SKY, top: -14, right: 26, borderRadius: radius.pill, backgroundColor: color.moonShade },
  puff: { position: 'absolute', borderRadius: radius.pill },
});
