import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { memo, useCallback, useEffect } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import { BIKE_HERO } from '../assets/motinova';
import { HeadlightButton } from '../components/HeadlightButton';
import { BatteryIcon, BoltIcon, ChevronRightIcon, MotinovaWordmark, PlayIcon, SignalBars } from '../components/Icons';
import { tabBarHeight } from '../components/TabBar';
import { Text } from '../components/Typography';
import { Card, Page, Primary, SpringPressable, ui } from '../components/UI';
import { useBikeSettings, useEbike } from '../store/EbikeContext';
import { distanceIn } from '../store/ride';
import { accents, assistBadges, modeFor } from '../theme/tokens';

const BikeStudio = memo(function BikeStudio({ height }: { height: number }) {
  const { dark, reduceMotion } = useBikeSettings();
  const y = useSharedValue(0);
  useFocusEffect(useCallback(() => {
    y.set(reduceMotion ? 0 : withRepeat(withTiming(-5, { duration: 2900, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => { cancelAnimation(y); y.set(0); };
  }, [reduceMotion, y]));
  const float = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const shadow = useAnimatedStyle(() => ({ opacity: 0.95 + y.value * 0.044, transform: [{ scaleX: 1 + y.value / 88 }] }));
  return <View pointerEvents="none" style={{ height, flexGrow: 1, justifyContent: 'center' }}>
    <View pointerEvents="none" style={{ position: 'absolute', alignSelf: 'center', width: '105%', aspectRatio: 1 }}>
      <Svg width="100%" height="100%" viewBox="0 0 360 360">
        <Defs>
          <RadialGradient id="studio" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={dark ? 0.32 : 1} />
            <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={dark ? 0.18 : 0.75} />
            <Stop offset="0.85" stopColor="#FFFFFF" stopOpacity={dark ? 0.035 : 0.24} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={180} cy={180} rx={180} ry={180} fill="url(#studio)" />
      </Svg>
    </View>
    <View style={{ width: '100%', height, alignSelf: 'center' }}>
      <Animated.View style={[{ position: 'absolute', bottom: -16, height: 29, width: '100%' }, shadow]}>
        <Svg width="100%" height="100%" viewBox="0 0 340 30" preserveAspectRatio="none">
          <Defs><RadialGradient id="ground" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor="#000000" stopOpacity={dark ? 0.8 : 0.21} />
            <Stop offset="0.65" stopColor="#000000" stopOpacity={dark ? 0.29 : 0.09} />
            <Stop offset="1" stopColor="#000000" stopOpacity={0} />
          </RadialGradient></Defs>
          <Ellipse cx={170} cy={15} rx={169} ry={14} fill="url(#ground)" />
        </Svg>
      </Animated.View>
      <Animated.Image accessibilityLabel="我的自行车" source={BIKE_HERO} resizeMode="contain"
        style={[{ width: '100%', height: '100%' }, float]} />
    </View>
  </View>;
});

const ChargeBar = memo(function ChargeBar({ soc }: { soc: number }) {
  const { theme, reduceMotion } = useBikeSettings();
  const fill = useSharedValue(0);
  useEffect(() => {
    fill.set(reduceMotion ? soc / 100 : withTiming(soc / 100, { duration: 600, easing: Easing.out(Easing.cubic) }));
  }, [fill, reduceMotion, soc]);
  const motion = useAnimatedStyle(() => ({ transform: [{ scaleX: fill.value }] }));
  return <View style={{ height: 8, borderRadius: 5, overflow: 'hidden', backgroundColor: theme.line }}>
    <Animated.View style={[{ flex: 1, transformOrigin: 'left' }, motion]}>
      <LinearGradient colors={soc < 18 ? ['#E74D42', '#FAAC4D'] : ['#049774', '#38D4A3']}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1, borderRadius: 5 }} />
    </Animated.View>
  </View>;
});

export default function HomeScreen() {
  const { prefs, telemetry: t, connected, rideSession } = useEbike();
  const trip = rideSession?.distance ?? prefs.rideHistory[0]?.distance ?? 0;
  return <Dashboard connected={connected} riding={!!rideSession} soc={connected && t.vbus > 0 ? t.soc : null}
    range={Math.round(distanceIn(t.range, prefs.unit))} trip={distanceIn(trip, prefs.unit).toFixed(2)} />;
}

// Changes to raw samples and sub-second ride time don't need to repaint the dashboard.
const Dashboard = memo(function Dashboard({ connected, riding, soc, range, trip }: {
  connected: boolean; riding: boolean; soc: number | null; range: number; trip: string;
}) {
  const { theme, prefs, dark, startRide } = useBikeSettings();
  const { unit, vehicleName, assistMode } = prefs;
  const { width, height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const usable = height - top - tabBarHeight(bottom);
  const compact = usable < 695;
  const short = usable < 635;
  const tight = usable < 544;
  const gap = tight ? 6 : short ? 8 : compact ? 11 : 15;
  const cardGap = tight ? 8 : compact ? 12 : 16;
  const cardPadding = tight ? 8 : compact ? 14 : 19;
  const paddingTop = short ? 6 : 12;
  // Reserve the single header, buttons and card content, then account for their spacing.
  const controlsHeight = 310 + 2 * cardPadding + 3 * cardGap + paddingTop + 10 + 4 * gap;
  const heroHeight = Math.max(96, Math.min((Math.min(width, 620) - 36) / 1.69, usable - controlsHeight));
  const statusColor = connected ? theme.switchGreen : dark ? '#FF453A' : '#FF3B30';
  const mode = modeFor(assistMode);
  const available = soc != null;
  const metrics = [
    ['助力模式', mode.title.replace('模式', '')],
    ['本次里程', trip],
    ['总里程', distanceIn(prefs.totalOdoKm, unit).toFixed(0)],
  ];
  const pill = { ...styles.pill, ...(!dark && ui.shadow), backgroundColor: theme.card, borderColor: theme.cardBorder };
  return <Page tab>
    <ScrollView showsVerticalScrollIndicator={false}
      contentContainerStyle={{ flexGrow: 1, gap, paddingTop, paddingBottom: 10 }}>
      <View style={{ gap: 2, zIndex: 1 }}>
        <View style={[ui.between, { gap: 10 }]}>
          <SpringPressable accessibilityLabel={'编辑车辆名称，' + vehicleName} onPress={() => router.navigate('/profile')}
            style={[ui.row, { flexShrink: 1, minHeight: 44, gap: 5 }]}>
            <Text accessibilityRole="header" numberOfLines={1} adjustsFontSizeToFit
              style={[ui.largeTitle, { color: theme.ink, flexShrink: 1 }]}>{vehicleName}</Text>
            <View><ChevronRightIcon color={theme.textTertiary} size={17} /></View>
          </SpringPressable>
          <SpringPressable accessibilityLabel={connected ? '已连接，管理连接' : '未连接，前往连接'}
            onPress={() => router.push('/connect')} style={styles.connection}>
            <View style={[styles.surface, !dark && ui.shadow, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
              <View style={[styles.halo, { backgroundColor: statusColor }]} />
              <View style={[styles.dot, { backgroundColor: statusColor }]} />
            </View>
          </SpringPressable>
        </View>
        <View style={[ui.between, { gap: 8, paddingRight: 5 }]}>
          <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: theme.textSecondary, fontSize: 14, flexShrink: 1 }}>
            {mode.title} · {mode.level}
          </Text>
          <MotinovaWordmark size={Math.min(98, width * 0.25)} color={theme.textSecondary} />
        </View>
      </View>
      <BikeStudio height={heroHeight} />
      <View style={[ui.row, { gap: 12, justifyContent: 'center', marginTop: 7 }]}>
        <HeadlightButton label color={theme.ink} style={{ ...pill, flex: 0.82 }} />
        <SpringPressable haptic onPress={() => router.push('/assist')} accessibilityLabel={'助力档位 ' + mode.id}
          style={[ui.row, pill, { flex: 1.18 }]}>
          <BoltIcon color={assistBadges[mode.id][1]} size={19} strokeWidth={2.4} />
          <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.digits, { color: theme.ink, flexShrink: 1, fontSize: 15 }]}>
            {mode.id} · {mode.level}
          </Text>
          <SignalBars color={mode.color} level={mode.bars} />
        </SpringPressable>
      </View>
      <Card style={{ gap: cardGap, paddingVertical: cardPadding }}>
        <View style={[ui.between, { gap: 8 }]}>
          <View style={{ gap: 3 }}>
            <View style={[ui.row, { gap: 5 }]}>
              <BatteryIcon color={available && soc < 18 ? accents.TURBO : theme.switchGreen} size={20} />
              <Text style={{ fontSize: 13, color: theme.textSecondary }}>电量</Text>
            </View>
            <Text style={[ui.digits, { fontSize: 35, letterSpacing: -1, color: theme.ink }]}>
              {soc ?? '—'}{available && <Text style={{ fontSize: 21 }}>%</Text>}
            </Text>
          </View>
          <Text adjustsFontSizeToFit numberOfLines={1} style={{ color: theme.textSecondary, flexShrink: 1, fontSize: 13 }}>
            预计续航约 <Text style={[ui.digits, { fontSize: 21, color: theme.ink }]}>
              {available && assistMode !== 'OFF' ? range : '—'}
            </Text> {unit}
          </Text>
        </View>
        <ChargeBar soc={soc ?? 0} />
        <View style={[ui.row, { borderTopColor: theme.line, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: cardGap }]}>
          {metrics.map(([label, value], i) => <SpringPressable key={label}
            onPress={() => i ? router.navigate('/details') : router.push('/assist')}
            style={{ flex: 1, minHeight: 44, alignItems: 'center', gap: 7, borderLeftColor: theme.line, borderLeftWidth: i ? StyleSheet.hairlineWidth : 0 }}>
            <Text style={{ color: theme.textSecondary, fontSize: 12 }}>{label}</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.digits, { color: theme.ink, fontSize: 18 }]}>
              {value}{i > 0 && <Text style={{ color: theme.textSecondary, fontSize: 11, fontWeight: '500' }}> {unit}</Text>}
            </Text>
          </SpringPressable>)}
        </View>
      </Card>
      <Primary label={riding ? '继续骑行' : '开始骑行'} icon={<PlayIcon size={18} color={theme.onPrimary} />}
        onPress={() => { startRide(); router.push('/ride'); }} />
    </ScrollView>
  </Page>;
});

const styles = StyleSheet.create({
  connection: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  surface: { width: 34, height: 34, borderRadius: 17, borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', width: 18, height: 18, borderRadius: 9, opacity: 0.15 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  pill: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 999, minHeight: 50, gap: 7, paddingHorizontal: 8,
    justifyContent: 'center' },
});
