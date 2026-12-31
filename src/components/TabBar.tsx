import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SpringPressable } from './UI';
import { useBikeSettings } from '../store/EbikeContext';
import { BikeIcon, HomeIcon, UserIcon, WrenchIcon } from './Icons';

const tabs = [
  ['home', '首页', HomeIcon], ['details', '骑行', BikeIcon],
  ['service', '服务', WrenchIcon], ['profile', '我的', UserIcon],
] as const;

export function TabBar({ active }: { active: string }) {
  const { theme, dark } = useBikeSettings();
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: dark ? 'rgba(15,24,41,0.92)' : 'rgba(255,255,255,0.92)', flexDirection: 'row', paddingBottom: Math.max(6, bottom),
      borderTopWidth: 1, borderColor: theme.cardBorder }}>
      {tabs.map(([name, label, Icon]) => {
        const selected = active === name;
        const color = selected ? (dark ? '#89BEFF' : theme.brand) : theme.textSecondary;
        return (
          <SpringPressable haptic key={name} accessibilityRole="tab" accessibilityState={{ selected }}
            onPress={() => router.navigate(('/' + name) as '/home' | '/details' | '/service' | '/profile')}
            style={{ alignItems: 'center', flex: 1, paddingTop: 7, paddingBottom: 4, gap: 3, minHeight: 60 }}>
            <View style={{ width: 50, height: 30, alignItems: 'center', justifyContent: 'center',
              borderRadius: 16, backgroundColor: selected ? theme.brandSoft : 'transparent' }}>
              <Icon size={22} color={color} strokeWidth={selected ? 2.25 : 1.8} />
            </View>
            <Text style={{ color, fontSize: 11, fontWeight: selected ? '700' : '500' }}>{label}</Text>
          </SpringPressable>
        );
      })}
    </View>
  );
}
