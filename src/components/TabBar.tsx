import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBikeSettings } from '../store/EbikeContext';
import { BikeIcon, HomeIcon, UserIcon, WrenchIcon } from './Icons';
import { Text } from './Typography';
import { SpringPressable } from './UI';

const tabs = [
  ['/home', '首页', HomeIcon], ['/details', '骑行', BikeIcon],
  ['/service', '服务', WrenchIcon], ['/profile', '我的', UserIcon],
] as const;

const dockHeight = 66;
const gap = 8;
export const tabBarHeight = (bottom: number) => dockHeight + gap + Math.max(gap, bottom);

function TabItem({ tab: [href, label, Icon], selected }: { tab: typeof tabs[number]; selected: boolean }) {
  const { theme, reduceMotion } = useBikeSettings();
  const scale = useSharedValue(1);
  useEffect(() => {
    scale.set(!selected || reduceMotion ? 1 : withSequence(
      withTiming(0.88, { duration: 55 }),
      withSpring(1.06, { damping: 17, stiffness: 480, mass: 0.45, overshootClamping: true }),
      withSpring(1, { damping: 16, stiffness: 390, mass: 0.5 }),
    ));
  }, [reduceMotion, scale, selected]);
  const pop = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const color = selected ? theme.ink : theme.textSecondary;
  return <SpringPressable haptic={!selected} accessibilityRole="tab" accessibilityLabel={label}
    accessibilityState={{ selected }} onPress={() => { if (!selected) router.navigate(href); }}
    style={styles.item}>
    <Animated.View style={pop}>
      <Icon size={24} color={color} strokeWidth={selected ? 2.35 : 1.9} />
    </Animated.View>
    <Text style={{ color, fontSize: 11, fontWeight: selected ? '600' : '500' }}>{label}</Text>
  </SpringPressable>;
}

export function TabBar({ active }: { active: string }) {
  const { theme, dark, reduceMotion } = useBikeSettings();
  const { bottom } = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const index = tabs.findIndex(([href]) => href === '/' + active);
  const position = useSharedValue(index);
  useEffect(() => {
    position.set(reduceMotion ? index : withSpring(index, { damping: 20, stiffness: 280, mass: 0.85 }));
  }, [index, position, reduceMotion]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: position.value * width }] }));
  return <View style={{ paddingHorizontal: 18, paddingTop: gap, paddingBottom: Math.max(gap, bottom), backgroundColor: theme.pageBgBottom }}>
    <View style={[styles.dock, { backgroundColor: dark ? 'rgba(32,32,34,0.94)' : 'rgba(255,255,255,0.94)',
      borderColor: theme.cardBorder }]}>
      <View style={{ flex: 1, flexDirection: 'row' }} onLayout={e => setWidth(e.nativeEvent.layout.width / tabs.length)}>
        <Animated.View pointerEvents="none" style={[styles.capsule, {
          width, backgroundColor: dark ? '#3A3A3C' : '#ECECF0',
        }, slide]} />
        {tabs.map((tab, i) => <TabItem key={tab[0]} tab={tab} selected={index === i} />)}
      </View>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  dock: { width: '100%', maxWidth: 500, alignSelf: 'center', padding: 5, height: dockHeight, borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth, boxShadow: '0 4px 18px rgba(0,0,0,0.09)' },
  capsule: { position: 'absolute', height: '100%', borderRadius: 999 },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 },
});
