import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import type { PropsWithChildren, ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBikeSettings } from '../store/EbikeContext';
import { ChevronLeftIcon } from './Icons';

export function backHome() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

export function Page({ children, tab = false }: PropsWithChildren<{ tab?: boolean }>) {
  const { theme } = useBikeSettings();
  const insets = useSafeAreaInsets();
  return (
    <LinearGradient colors={[theme.pageBgTop, theme.pageBgBottom]} style={{ flex: 1, paddingTop: insets.top,
      paddingBottom: tab ? 0 : Math.max(10, insets.bottom) }}>
      <View style={{ flex: 1, width: '100%', maxWidth: 620, alignSelf: 'center', paddingHorizontal: 18 }}>
        {children}
      </View>
    </LinearGradient>
  );
}

export function Header({ title, back = true, right }: { title: string; back?: boolean; right?: ReactNode }) {
  const { theme } = useBikeSettings();
  return (
    <View style={[ui.row, { height: 58 }]}>
      {back && <Pressable accessibilityLabel="返回" onPress={backHome} hitSlop={10} style={{ paddingRight: 14 }}>
        <ChevronLeftIcon color={theme.ink} />
      </Pressable>}
      <Text style={{ color: theme.ink, fontWeight: '800', fontSize: 23, flex: 1 }}>{title}</Text>
      {right}
    </View>
  );
}

export function Card({ children, style }: PropsWithChildren<{ style?: ViewStyle }>) {
  const { theme } = useBikeSettings();
  return <View style={[ui.card, { backgroundColor: theme.card }, style]}>{children}</View>;
}

export function Primary({ label, onPress, icon }: { label: string; onPress: () => void; icon?: ReactNode }) {
  const { theme } = useBikeSettings();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [ui.row, {
      backgroundColor: theme.brand, justifyContent: 'center', gap: 9, borderRadius: 17, height: 56,
      opacity: pressed ? 0.82 : 1, boxShadow: '0 6px 14px rgba(39,91,161,0.20)',
    }]}>
      {icon}<Text style={{ color: '#fff', fontSize: 18, fontWeight: '700', letterSpacing: 1 }}>{label}</Text>
    </Pressable>
  );
}

export const ui = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  card: { padding: 18, borderRadius: 22, boxShadow: '0 5px 18px rgba(24,54,94,0.06)' },
  digits: { fontVariant: ['tabular-nums'], fontWeight: '700' },
  heading: { fontSize: 17, fontWeight: '700' },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
