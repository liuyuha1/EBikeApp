import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
    <View style={{ backgroundColor: theme.card, flexDirection: 'row', paddingBottom: Math.max(6, bottom),
      borderTopWidth: 1, borderColor: theme.line }}>
      {tabs.map(([name, label, Icon]) => {
        const selected = active === name;
        const color = selected ? (dark ? '#89BEFF' : theme.brand) : theme.textTertiary;
        return (
          <Pressable key={name} accessibilityRole="tab" accessibilityState={{ selected }}
            onPress={() => router.navigate(('/' + name) as '/home' | '/details' | '/service' | '/profile')}
            style={{ alignItems: 'center', flex: 1, paddingTop: 10, paddingBottom: 3, gap: 4 }}>
            <Icon size={23} color={color} strokeWidth={selected ? 2.35 : 1.8} />
            <Text style={{ color, fontSize: 11, fontWeight: selected ? '700' : '500' }}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
