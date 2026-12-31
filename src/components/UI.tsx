import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useState, type PropsWithChildren, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeInUp, FadeOutUp, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBikeSettings } from '../store/EbikeContext';
import { ChevronLeftIcon } from './Icons';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const spring = { damping: 18, stiffness: 340 };
type SpringProps = Omit<PressableProps, 'style' | 'children'> & {
  style?: StyleProp<ViewStyle>; children: ReactNode; haptic?: boolean;
};

export function SpringPressable({ style, onPress, onPressIn, onPressOut, haptic, ...props }: SpringProps) {
  const { reduceMotion } = useBikeSettings();
  const scale = useSharedValue(1);
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return <AnimatedPressable accessibilityRole="button" {...props} style={[style, motion]}
    onPressIn={event => {
      if (!reduceMotion) scale.set(withSpring(0.972, spring));
      onPressIn?.(event);
    }}
    onPressOut={event => {
      scale.set(reduceMotion ? 1 : withSpring(1, spring));
      onPressOut?.(event);
    }}
    onPress={event => {
      if (haptic) void Haptics.selectionAsync().catch(() => undefined);
      onPress?.(event);
    }} />;
}

const ToastContext = createContext<(message: string) => void>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: PropsWithChildren) {
  const [toast, setToast] = useState<{ message: string }>();
  const show = useCallback((message: string) => setToast({ message }), []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(undefined), 2300);
    return () => clearTimeout(timer);
  }, [toast]);
  return <ToastContext.Provider value={show}>
    {children}
    {toast && <ToastBanner message={toast.message} />}
  </ToastContext.Provider>;
}

export function ToastBanner({ message, position = 'top' }: { message: string; position?: 'top' | 'bottom' }) {
  const insets = useSafeAreaInsets();
  const { dark, reduceMotion } = useBikeSettings();
  return <Animated.View pointerEvents="none" entering={reduceMotion ? undefined : FadeInUp.duration(220)}
    exiting={reduceMotion ? undefined : FadeOutUp.duration(170)}
    style={{ position: 'absolute', [position]: insets[position] + 12, alignSelf: 'center', maxWidth: '92%',
      zIndex: 100, elevation: 12, paddingVertical: 13, paddingHorizontal: 21, borderRadius: 24,
      backgroundColor: dark ? '#F8FAFC' : '#102037', boxShadow: '0 6px 22px #071A3733' }}>
    <Text accessibilityLiveRegion="polite" accessibilityRole="alert"
      style={{ fontWeight: '600', textAlign: 'center', color: dark ? '#102037' : 'white' }}>{message}</Text>
  </Animated.View>;
}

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
    <View style={[ui.row, { minHeight: back ? 60 : 70, gap: 6 }]}>
      {back && <SpringPressable accessibilityLabel="返回" onPress={backHome} style={[ui.round, { marginLeft: -10 }]}>
        <ChevronLeftIcon color={theme.ink} />
      </SpringPressable>}
      <Text accessibilityRole="header" style={{ color: theme.ink, fontWeight: '800', fontSize: back ? 22 : 29,
        flex: 1, letterSpacing: -0.6 }}>{title}</Text>
      {right}
    </View>
  );
}

export function Card({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  const { theme } = useBikeSettings();
  return <View style={[ui.card, { backgroundColor: theme.card, borderColor: theme.cardBorder }, style]}>{children}</View>;
}

export function Primary({ label, onPress, icon, loading = false, disabled = false }: {
  label: string; onPress: () => void; icon?: ReactNode; loading?: boolean; disabled?: boolean;
}) {
  const { theme } = useBikeSettings();
  return <SpringPressable haptic disabled={loading || disabled} accessibilityState={{ busy: loading, disabled }}
    onPress={onPress} style={{ opacity: disabled ? 0.56 : 1, borderRadius: 19, boxShadow: '0 7px 16px #1D4ED82B' }}>
    <LinearGradient colors={[theme.brandDeep, theme.brand]} start={{ x: 0, y: 0.2 }} end={{ x: 1, y: 0.8 }}
      style={[ui.row, { justifyContent: 'center', gap: 10, borderRadius: 19, minHeight: 56, paddingVertical: 12 }]}>
      {loading ? <ActivityIndicator color="white" /> : icon}
      <Text style={{ color: 'white', fontSize: 18, fontWeight: '700', letterSpacing: 1 }}>{label}</Text>
    </LinearGradient>
  </SpringPressable>;
}

export const ui = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  card: { padding: 18, borderRadius: 22, borderWidth: 1, boxShadow: '0 6px 20px rgba(19,47,84,0.055)' },
  digits: { fontVariant: ['tabular-nums'], fontWeight: '700' },
  heading: { fontSize: 17, fontWeight: '700' },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
