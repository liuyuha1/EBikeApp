import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { interpolateColor, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useBikeSettings } from '../store/EbikeContext';

const spring = { damping: 18, stiffness: 320, mass: 0.7 };

export function IOSSwitch({ label, value, onValueChange }: {
  label: string; value: boolean; onValueChange: (next: boolean) => void;
}) {
  const { theme, reduceMotion } = useBikeSettings();
  const position = useSharedValue(Number(value));
  const stretch = useSharedValue(1);
  useEffect(() => {
    position.set(reduceMotion ? Number(value) : withSpring(Number(value), spring));
  }, [position, reduceMotion, value]);
  const track = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(position.value, [0, 1], [theme.switchOff, theme.switchGreen]),
  }));
  const thumb = useAnimatedStyle(() => ({
    transform: [{ translateX: 19 * position.value }, { scaleX: stretch.value }],
  }));
  return <Pressable accessibilityLabel={label} accessibilityRole="switch" accessibilityState={{ checked: value }} aria-checked={value}
    style={styles.target} hitSlop={4} onPressIn={() => {
      if (!reduceMotion) stretch.set(withSpring(1.08, spring));
    }} onPressOut={() => stretch.set(reduceMotion ? 1 : withSpring(1, spring))}
    onPress={() => {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
      onValueChange(!value);
    }}>
    <Animated.View style={[styles.track, track]}>
      <Animated.View style={[styles.thumb, thumb]} />
    </Animated.View>
  </Pressable>;
}

const styles = StyleSheet.create({
  target: { minHeight: 44, justifyContent: 'center' },
  track: { width: 58, height: 31, borderRadius: 15.5, padding: 3 },
  thumb: { width: 33, height: 25, borderRadius: 12.5, backgroundColor: '#FFFFFF',
    boxShadow: '0 2px 5px rgba(0,0,0,0.16), 0 0 1px rgba(0,0,0,0.18)' },
});
