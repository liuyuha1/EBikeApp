import * as Haptics from 'expo-haptics';
import { router, useIsFocused } from 'expo-router';
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useState, type PropsWithChildren, type ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, FadeInUp, FadeOutUp, useAnimatedStyle, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBikeSettings } from '../store/EbikeContext';
import { ChevronLeftIcon } from './Icons';
import { iosFont, Text } from './Typography';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const spring = { damping: 18, stiffness: 340 };
type SpringProps = Omit<PressableProps, 'style' | 'children'> & {
  style?: StyleProp<ViewStyle>; children: ReactNode; haptic?: boolean; highlight?: boolean; nudge?: number;
};

function PressHighlight({ press }: { press: SharedValue<number> }) {
  const { theme } = useBikeSettings();
  const shade = useAnimatedStyle(() => ({ opacity: press.value }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: theme.press }, shade]} />;
}

export function SpringPressable({ style, onPress, onPressIn, onPressOut, children, haptic, highlight, nudge = 0, ...props }: SpringProps) {
  const { reduceMotion } = useBikeSettings();
  const press = useSharedValue(0);
  const motion = useAnimatedStyle(() => ({
    transform: [{ translateX: reduceMotion ? 0 : press.value * nudge }, { scale: reduceMotion ? 1 : 1 - press.value * 0.025 }],
  }));
  return <AnimatedPressable accessibilityRole="button" aria-checked={props.accessibilityState?.checked}
    aria-selected={props.accessibilityState?.selected} aria-expanded={props.accessibilityState?.expanded}
    {...props} style={[style, motion]}
    onPressIn={event => {
      press.set(reduceMotion ? 1 : withSpring(1, spring));
      onPressIn?.(event);
    }}
    onPressOut={event => {
      press.set(reduceMotion ? 0 : withSpring(0, spring));
      onPressOut?.(event);
    }}
    onPress={event => {
      if (haptic) void Haptics.selectionAsync().catch(() => undefined);
      onPress?.(event);
    }}>
    {children}
    {highlight && <PressHighlight press={press} />}
  </AnimatedPressable>;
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
      backgroundColor: dark ? '#F2F2F7' : '#1C1C1E', boxShadow: '0 6px 22px #00000026' }}>
    <Text accessibilityLiveRegion="polite" accessibilityRole="alert"
      style={{ fontWeight: '600', textAlign: 'center', color: dark ? '#000000' : 'white' }}>{message}</Text>
  </Animated.View>;
}

export function backHome() {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}

export function Page({ children, tab = false }: PropsWithChildren<{ tab?: boolean }>) {
  const { theme, reduceMotion } = useBikeSettings();
  const insets = useSafeAreaInsets();
  const focused = useIsFocused();
  const animate = !reduceMotion && (tab || Platform.OS === 'web');
  const progress = useSharedValue(animate ? 0 : 1);
  // Keep the previous screen fully drawn underneath an interactive swipe.
  useLayoutEffect(() => {
    if (!animate) progress.set(1);
    else if (focused) {
      progress.set(0);
      progress.set(withTiming(1, { duration: 200, easing: Easing.out(Easing.cubic) }));
    }
  }, [animate, focused, progress]);
  const settle = useAnimatedStyle(() => ({
    opacity: 0.65 + 0.35 * progress.value,
    transform: [{ translateY: (1 - progress.value) * 6 }],
  }));
  return (
    <View style={{ flex: 1, backgroundColor: theme.pageBgTop, paddingTop: insets.top,
      paddingBottom: tab ? 0 : Math.max(10, insets.bottom) }}>
      <Animated.View style={[ui.page, settle]}>
        {children}
      </Animated.View>
    </View>
  );
}

export function Header({ title, back = true, right }: { title: string; back?: boolean; right?: ReactNode }) {
  const { theme } = useBikeSettings();
  return (
    <View style={[ui.row, { minHeight: 72, gap: 8 }]}>
      {back && <SpringPressable accessibilityLabel="返回" nudge={-3} onPress={backHome} style={[ui.round, { backgroundColor: theme.card }]}>
        <ChevronLeftIcon color={theme.ink} />
      </SpringPressable>}
      <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit
        style={[ui.largeTitle, { color: theme.ink, fontSize: back ? 32 : 34, flex: 1 }]}>{title}</Text>
      {right}
    </View>
  );
}

export function Card({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  const { theme, dark } = useBikeSettings();
  return <View style={[ui.card, !dark && ui.shadow, { backgroundColor: theme.card, borderColor: theme.cardBorder }, style]}>{children}</View>;
}

export function Primary({ label, onPress, icon, loading = false, disabled = false }: {
  label: string; onPress: () => void; icon?: ReactNode; loading?: boolean; disabled?: boolean;
}) {
  const { theme } = useBikeSettings();
  return <SpringPressable haptic disabled={loading || disabled} accessibilityState={{ busy: loading, disabled }}
    onPress={onPress} style={[ui.row, { opacity: disabled ? 0.56 : 1, backgroundColor: theme.primary,
      justifyContent: 'center', gap: 9, borderRadius: 20, borderCurve: 'continuous', minHeight: 56, paddingVertical: 12 }]}>
    {loading ? <ActivityIndicator color={theme.onPrimary} /> : icon}
    <Text style={{ color: theme.onPrimary, fontSize: 18, fontWeight: '600' }}>{label}</Text>
  </SpringPressable>;
}

export const ui = StyleSheet.create({
  page: { flex: 1, width: '100%', maxWidth: 620, alignSelf: 'center', paddingHorizontal: 18 },
  largeTitle: { fontFamily: iosFont, fontSize: 34, fontWeight: '700', letterSpacing: -0.6 },
  rowTitle: { fontFamily: iosFont, fontSize: 16.5, fontWeight: '400' },
  rowValue: { fontFamily: iosFont, fontSize: 16, fontWeight: '400', textAlign: 'right' },
  row: { flexDirection: 'row', alignItems: 'center' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  card: { padding: 18, borderRadius: 26, borderCurve: 'continuous', borderWidth: StyleSheet.hairlineWidth },
  shadow: { boxShadow: '0 2px 12px rgba(0,0,0,0.035)' },
  digits: { fontFamily: iosFont, fontVariant: ['tabular-nums'], fontWeight: '700' },
  heading: { fontFamily: iosFont, fontSize: 17, fontWeight: '600' },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
