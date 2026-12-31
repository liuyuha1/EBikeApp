import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { memo, useCallback, useEffect } from 'react';
import { ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import { BIKE_HERO } from '../assets/motinova';
import { HeadlightButton } from '../components/HeadlightButton';
import { BatteryIcon, ChevronRightIcon, GearIcon, MotinovaWordmark, PlayIcon, SignalBars } from '../components/Icons';
import { Card, Page, Primary, SpringPressable, ui } from '../components/UI';
import { useBikeSettings, useEbike } from '../store/EbikeContext';
import { distanceIn } from '../store/ride';
import { accents, modeFor } from '../theme/tokens';

const BikeStudio = memo(function BikeStudio({ height }: { height: number }) {
  const { dark, reduceMotion } = useBikeSettings();
  const y = useSharedValue(0);
  useFocusEffect(useCallback(() => {
    y.set(reduceMotion ? 0 : withRepeat(withTiming(-5, { duration: 2900, easing: Easing.inOut(Easing.sin) }), -1, true));
    return () => { cancelAnimation(y); y.set(0); };
  }, [reduceMotion, y]));
  const float = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const shadow = useAnimatedStyle(() => ({ opacity: 0.95 + y.value * 0.044, transform: [{ scaleX: 1 + y.value / 88 }] }));
  return <View style={{ height, flexGrow: 1, justifyContent: 'center' }}>
    <View pointerEvents="none" style={{ position: 'absolute', alignSelf: 'center', width: '105%', aspectRatio: 1 }}>
      <Svg width="100%" height="100%" viewBox="0 0 360 360">
        <Defs>
          <RadialGradient id="studio" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor={dark ? '#4B6D9F' : '#FFFFFF'} stopOpacity={dark ? 0.7 : 1} />
            <Stop offset="0.51" stopColor={dark ? '#2C4A78' : '#FFFFFF'} stopOpacity={0.75} />
            <Stop offset="0.8" stopColor={dark ? '#203B5F' : '#DAE9FC'} stopOpacity={0.35} />
            <Stop offset="1" stopColor="#B0D4FF" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Ellipse cx={180} cy={180} rx={180} ry={180} fill="url(#studio)" />
      </Svg>
    </View>
    <View style={{ width: '100%', height, alignSelf: 'center' }}>
      <Animated.View style={[{ position: 'absolute', bottom: -16, height: 29, width: '100%' }, shadow]}>
        <Svg width="100%" height="100%" viewBox="0 0 340 30" preserveAspectRatio="none">
          <Defs><RadialGradient id="ground" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop offset="0" stopColor="#041835" stopOpacity={dark ? 0.8 : 0.21} />
            <Stop offset="0.65" stopColor="#041835" stopOpacity={dark ? 0.29 : 0.09} />
            <Stop offset="1" stopColor="#041835" stopOpacity={0} />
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
  const { unit, connectionMode, vehicleName, assistMode } = prefs;
  const { width, height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const usable = height - top - Math.max(6, bottom) - 61;
  const compact = usable < 695;
  const heroHeight = Math.max(145, Math.min((Math.min(width, 620) - 36) / 1.69, usable - (compact ? 465 : 520)));
  const demo = connectionMode === 'demo';
  const mode = modeFor(assistMode);
  const available = soc != null;
  const metrics = [
    ['助力模式', mode.title.replace('模式', '')],
    ['本次里程', trip],
    ['总里程', distanceIn(prefs.totalOdoKm, unit).toFixed(0)],
  ];
  const pill = { ...styles.pill, backgroundColor: theme.card, borderColor: theme.cardBorder };
  return <Page tab>
    <ScrollView showsVerticalScrollIndicator={false}
      contentContainerStyle={{ flexGrow: 1, gap: compact ? 12 : 18, paddingTop: 6, paddingBottom: 18 }}>
      <View style={ui.between}>
        <MotinovaWordmark size={Math.min(148, width * 0.395)} color={dark ? '#A1C7FF' : theme.brandDeep} />
        <View style={[ui.row, { gap: 4 }]}>
          <SpringPressable onPress={() => router.push('/connect')} style={{ justifyContent: 'center', minHeight: 44 }}>
            <View style={[ui.row, { gap: 7, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18, backgroundColor: theme.card }]}>
              <View style={[styles.dot, { backgroundColor: demo ? theme.brand : connected ? accents.ECO : theme.textTertiary }]} />
              <Text style={{ color: theme.textSecondary, fontSize: 12, fontWeight: '600' }}>
                {demo ? '体验模式' : connected ? '已连接' : '未连接'}
              </Text>
            </View>
          </SpringPressable>
          <SpringPressable accessibilityLabel="设置" onPress={() => router.navigate('/profile')} style={ui.round}>
            <GearIcon color={theme.ink} size={22} />
          </SpringPressable>
        </View>
      </View>
      <SpringPressable accessibilityLabel={'编辑车辆名称，' + vehicleName} onPress={() => router.navigate('/profile')}
        style={{ gap: 5, paddingHorizontal: 3, alignSelf: 'flex-start', maxWidth: '100%' }}>
        <View style={[ui.row, { gap: 7 }]}>
          <Text numberOfLines={1} style={{ color: theme.ink, flexShrink: 1, fontSize: 28, fontWeight: '800', letterSpacing: -0.7 }}>{vehicleName}</Text>
          <ChevronRightIcon color={theme.textTertiary} size={18} />
        </View>
        <Text style={{ color: theme.textSecondary, fontSize: 14 }}>{mode.title} · {mode.level}</Text>
      </SpringPressable>
      <BikeStudio height={heroHeight} />
      <View style={[ui.row, { gap: 12, justifyContent: 'center', marginTop: 7 }]}>
        <HeadlightButton label color={theme.ink} style={{ ...pill, flex: 0.82 }} />
        <SpringPressable haptic onPress={() => router.push('/assist')} accessibilityLabel={'助力档位 ' + mode.id}
          style={[ui.row, pill, { flex: 1.18 }]}>
          <View style={[styles.dot, { backgroundColor: mode.color }]} />
          <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.digits, { color: theme.ink, flexShrink: 1, fontSize: 15 }]}>
            {mode.id} · {mode.level}
          </Text>
          <SignalBars color={mode.color} level={mode.bars} />
        </SpringPressable>
      </View>
      <Card style={{ gap: compact ? 12 : 16, paddingVertical: compact ? 14 : 19 }}>
        <View style={[ui.between, { gap: 8 }]}>
          <View style={{ gap: 3 }}>
            <View style={[ui.row, { gap: 5 }]}>
              <BatteryIcon color={theme.textSecondary} size={18} />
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
        <View style={[ui.row, { borderTopColor: theme.line, borderTopWidth: 1, paddingTop: compact ? 12 : 16 }]}>
          {metrics.map(([label, value], i) => <SpringPressable key={label}
            onPress={() => i ? router.navigate('/details') : router.push('/assist')}
            style={{ flex: 1, minHeight: 44, alignItems: 'center', gap: 7, borderLeftColor: theme.line, borderLeftWidth: i ? 1 : 0 }}>
            <Text style={{ color: theme.textSecondary, fontSize: 12 }}>{label}</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.digits, { color: theme.ink, fontSize: 18 }]}>
              {value}{i > 0 && <Text style={{ color: theme.textSecondary, fontSize: 11, fontWeight: '500' }}> {unit}</Text>}
            </Text>
          </SpringPressable>)}
        </View>
      </Card>
      <Primary label={riding ? '继续骑行' : '开始骑行'} icon={<PlayIcon size={18} color="white" />}
        onPress={() => { startRide(); router.push('/ride'); }} />
    </ScrollView>
  </Page>;
});

const styles = StyleSheet.create({
  dot: { width: 7, height: 7, borderRadius: 4 },
  pill: { borderWidth: 1, borderRadius: 26, minHeight: 50, gap: 9, paddingHorizontal: 10,
    justifyContent: 'center', boxShadow: '0 4px 12px #17385F0C' },
});
