import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';
import { color, radius } from '@/theme';

const RINGS = [180, 280, 380];
const SKY_RINGS = [124, 158, 192]; // small enough not to be cut off by the banner above
const SKY = 92;

// Decoration behind the green headers: the rings of the logo. On Home its sun is up by day, and a moon by night.
export function HeaderArt({ sky }: { sky?: 'sun' | 'moon' }) {
  const centre = sky ? { top: 96, right: 72 } : { top: 20, right: 20 };
  return (
    <View style={styles.fill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <LinearGradient colors={[color.primary, color.navBg]} style={StyleSheet.absoluteFill} />
      {(sky ? SKY_RINGS : RINGS).map((size) => (
        <View key={size} style={[styles.ring, { width: size, height: size, top: centre.top - size / 2, right: centre.right - size / 2 }]} />
      ))}
      {sky ? (
        <View style={[styles.sky, { top: centre.top - SKY / 2, right: centre.right - SKY / 2 }]}>
          <LinearGradient
            colors={sky === 'sun' ? [color.highlight, color.accent] : [color.surface, color.border]}
            style={StyleSheet.absoluteFill}
          />
          {sky === 'moon' ? <View style={styles.shade} /> : null}
        </View>
      ) : null}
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
});
