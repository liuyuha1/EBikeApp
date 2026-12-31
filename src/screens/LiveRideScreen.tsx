import { useKeepAwake } from 'expo-keep-awake';
import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, {
  cancelAnimation, Easing, FadeInDown, FadeOutUp, useAnimatedStyle, useFrameCallback,
  useSharedValue, withRepeat, withTiming, type FrameInfo,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SCENES } from '../assets/motinova';
import { confirmAction } from '../components/dialogs';
import { HeadlightButton } from '../components/HeadlightButton';
import {
  ActivityIcon, BatteryIcon, ChevronDownIcon, ChevronLeftIcon, ClockIcon, MapPinIcon,
  MountainIcon, PauseIcon, SignalBars, SquareIcon, ThermometerIcon, WifiIcon, WindIcon,
} from '../components/Icons';
import { RideAirflowSkia } from '../components/RideAirflowSkia';
import { Text } from '../components/Typography';
import { backHome, SpringPressable, ui, useToast } from '../components/UI';
import { resolveGearCount } from '../protocol/ebikeProtocol';
import { useBikeSettings, useEbike } from '../store/EbikeContext';
import { distanceIn, durationText } from '../store/ride';
import { ASSIST_MODES, modeFor, type AssistMode, type SceneTone } from '../theme/tokens';

const colors = {
  day: { ink: '#0D243C', pill: '#0D2744', surface: '#F4FAFFF0', halo: '#E4F5FFCC', sky: '#D8F1FF' },
  warm: { ink: '#2C150B', pill: '#381A0E', surface: '#FFF1DDF0', halo: '#FFEBBED9', sky: '#FAD6A7' },
  night: { ink: '#F8FAFC', pill: '#0C1526D9', surface: '#152237CC', halo: '#03233F99', sky: '#10243E' },
};

function KeepAwakeGuard() {
  // Web may deny a wake lock, leaving no lock to release on unmount.
  useKeepAwake(undefined, { suppressDeactivateWarnings: Platform.OS === 'web' });
  return null;
}

function SceneLayer({ index, base, commit }: { index: number; base: boolean; commit: (index: number) => void }) {
  const alpha = useSharedValue(base ? 1 : 0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const fade = useAnimatedStyle(() => ({ opacity: alpha.value }));
  return <Animated.Image source={SCENES[index]} resizeMode="cover" fadeDuration={0}
    style={[styles.scene, fade]} onLoad={() => {
      if (base) return;
      alpha.set(withTiming(1, { duration: 850, easing: Easing.inOut(Easing.cubic) }));
      timer.current = setTimeout(() => commit(index), 900);
    }} />;
}

const Backdrop = memo(function Backdrop({ index, still, paused }: { index: number; still: boolean; paused: boolean }) {
  const [base, setBase] = useState(index);
  const elapsed = useSharedValue(0);
  useFrameCallback(useCallback(({ timeSincePreviousFrame }: FrameInfo) => {
    'worklet';
    if (!still && !paused) elapsed.set((elapsed.get() + Math.min(50, timeSincePreviousFrame ?? 0)) % 48000);
  }, [elapsed, still, paused]));
  const drift = useAnimatedStyle(() => ({
    transform: [{ scale: still ? 1.01 : 1.01 + 0.0225 * (1 - Math.cos(elapsed.value * Math.PI / 24000)) }],
  }));
  const layers = still || base === index ? [index] : [base, index];
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, drift]}>
    {layers.map((id, i) => <SceneLayer key={id} index={id} base={i === 0} commit={setBase} />)}
  </Animated.View>;
});

const StatusDot = memo(function StatusDot({ paused, color }: { paused: boolean; color: string }) {
  const { reduceMotion } = useBikeSettings();
  const pulse = useSharedValue(0);
  useEffect(() => {
    pulse.set(paused || reduceMotion ? 0 : withRepeat(withTiming(1, { duration: 1150 }), -1, true));
    return () => cancelAnimation(pulse);
  }, [paused, reduceMotion, pulse]);
  const motion = useAnimatedStyle(() => ({ opacity: 0.28 - 0.22 * pulse.value, transform: [{ scale: 1.4 + pulse.value }] }));
  return <View style={[styles.dot, { backgroundColor: color }]}>
    <Animated.View style={[styles.dot, { backgroundColor: color }, motion]} />
  </View>;
});

const GearSwitcher = memo(function GearSwitcher({ count, tone }: { count: 3 | 5; tone: SceneTone }) {
  const { prefs, applyAssistMode, reduceMotion } = useBikeSettings();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const mode = modeFor(prefs.assistMode);
  const { pill, surface, ink } = colors[tone];
  async function switchGear(id: AssistMode) {
    setBusy(true);
    const result = await applyAssistMode(id);
    setBusy(false);
    setOpen(false);
    toast(result.ownedByDisplay ? '实体仪表接管档位' : result.message);
  }
  return <View style={{ alignItems: 'center', gap: 9 }}>
    <SpringPressable haptic accessibilityLabel={'切换助力档位，' + mode.id} accessibilityState={{ expanded: open, busy }}
      disabled={busy} onPress={() => setOpen(!open)}
      style={[ui.row, styles.glass, { backgroundColor: pill, minHeight: 46, borderRadius: 24, paddingHorizontal: 18, gap: 10 }]}>
      <SignalBars color={tone === 'night' && mode.id === 'OFF' ? '#DAE9FF' : mode.color} level={mode.bars} />
      <Text style={[ui.digits, { fontSize: 16, color: '#FFFFFF', letterSpacing: 0.7 }]}>{mode.id}</Text>
      <Text style={[ui.digits, { color: '#FFFFFFCC' }]}>{mode.level}</Text>
      {busy ? <ActivityIndicator size="small" color="white" /> :
        <View style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}><ChevronDownIcon size={18} color="white" /></View>}
    </SpringPressable>
    {open && <Animated.View entering={reduceMotion ? undefined : FadeInDown.duration(200)}
      exiting={reduceMotion ? undefined : FadeOutUp.duration(150)}
      style={[styles.glass, { maxWidth: '100%', padding: 4, borderRadius: 20, backgroundColor: surface }]}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ alignItems: 'center' }}>
        {ASSIST_MODES.slice(0, count + 1).map(({ id }) => {
          const active = id === mode.id;
          return <SpringPressable key={id} haptic disabled={busy} accessibilityState={{ selected: active }}
            onPress={() => switchGear(id)} style={[styles.gear, active && { backgroundColor: tone === 'night' ? '#F3F8FF' : pill }]}>
            <Text maxFontSizeMultiplier={1.15} style={{ fontSize: 11, fontWeight: '800',
              color: active ? tone === 'night' ? '#142038' : 'white' : ink }}>{id}</Text>
          </SpringPressable>;
        })}
        <SpringPressable disabled={busy} style={styles.gear} onPress={() => { setOpen(false); router.push('/assist'); }}>
          <Text style={{ fontWeight: '700', fontSize: 12, color: ink }}>全部</Text>
        </SpringPressable>
      </ScrollView>
    </Animated.View>}
  </View>;
});

export default function LiveRideScreen() {
  const { prefs, updatePrefs, liveSpeedShared, telemetry: t, rideSession: ride, reduceMotion, samples,
    togglePause, endRide, streaming, ready, connected, api, ctrl, limits, gpsStatus } = useEbike();
  const { height, width } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const focused = useIsFocused();
  const [finished, setFinished] = useState(false);
  const compact = height - top - bottom < 708;
  const toast = useToast();
  if (!ready || finished) return null;
  if (!ride) return <Redirect href="/home" />;
  const { airflowEnabled, sceneryEnabled, unit } = prefs;
  const mode = modeFor(prefs.assistMode);
  const scene = sceneryEnabled ? mode : modeFor('NORM');
  const { ink, surface, halo, sky } = colors[scene.tone];
  const night = scene.tone === 'night';
  const paused = ride.paused;
  const wind = airflowEnabled && !reduceMotion;
  const speed = connected || streaming || t.usingGps ? distanceIn(paused ? 0 : t.speed, unit).toFixed(1) : '—';
  const stats = [
    [MapPinIcon, '距离', distanceIn(ride.distance, unit).toFixed(2), unit],
    [ClockIcon, '时长', durationText(ride.duration), ''],
    [BatteryIcon, '续航', t.vbus && mode.id !== 'OFF' ? Math.round(distanceIn(t.range, unit)) : '—', unit],
    [ActivityIcon, '踏频', api && samples?.cadence == null ? '—' : Math.round(t.cadence), 'rpm'],
  ] as const;
  const action = { ...styles.action, backgroundColor: surface };
  function finish() {
    confirmAction('结束本次骑行？', '骑行记录将保存到骑行详情。', {
      text: '结束骑行', onPress: () => { setFinished(true); endRide(); router.replace('/details'); },
    }, '继续骑行');
  }
  return <Animated.View entering={Platform.OS === 'web' && !reduceMotion ? FadeInDown.duration(210) : undefined}
    style={{ flex: 1, backgroundColor: sky, overflow: 'hidden' }}>
    {focused && <StatusBar style={night ? 'light' : 'dark'} />}
    {prefs.keepAwake && <KeepAwakeGuard />}
    <Backdrop key={String(reduceMotion)} index={scene.sceneIndex} paused={paused || !focused} still={reduceMotion} />
    {wind && <RideAirflowSkia speed={liveSpeedShared} paused={paused || !focused} tone={scene.tone} />}
    <LinearGradient pointerEvents="none" style={StyleSheet.absoluteFill}
      colors={['#07132500', '#07132500', '#061323B8', '#040D1DEF']} locations={[0, 0.48, 0.72, 1]} />
    <ScrollView showsVerticalScrollIndicator={false} bounces={false} contentContainerStyle={{
      flexGrow: 1, paddingHorizontal: width < 360 ? 12 : 18, paddingTop: top + 6, paddingBottom: Math.max(bottom, 14),
      width: '100%', maxWidth: 600, alignSelf: 'center',
    }}>
      <View style={[ui.row, { gap: width < 360 ? 5 : 9, minHeight: 46 }]}>
        <SpringPressable onPress={backHome} nudge={-3} accessibilityLabel="返回首页并保留骑行" style={[ui.round, { marginLeft: -8 }]}>
          <ChevronLeftIcon color={ink} size={26} />
        </SpringPressable>
        <StatusDot paused={paused} color={paused ? ink : night ? '#73F0CA' : '#007653'} />
        <Text numberOfLines={1} adjustsFontSizeToFit style={{ flex: 1, fontSize: 16, color: ink, fontWeight: '700' }}>
          {paused ? '已暂停' : '骑行中'}
        </Text>
        {gpsStatus === 'locked' && !paused && <View accessibilityLabel="GPS 已定位"
          style={{ backgroundColor: surface, paddingHorizontal: 7, paddingVertical: 4, borderRadius: 12 }}>
          <Text style={{ color: night ? '#73F0CA' : '#007653', fontSize: 10, fontWeight: '800' }}>GPS</Text>
        </View>}
        {(width >= 360 || gpsStatus !== 'locked') && <View style={[ui.row, { gap: 3 }]}>
          <ThermometerIcon color={ink} size={17} />
          <Text maxFontSizeMultiplier={1.15} style={[ui.digits, { color: ink, fontSize: 13 }]}>{t.temp == null ? '—' : t.temp.toFixed(0)}°C</Text>
        </View>}
        <View accessible accessibilityLabel={connected ? '已连接' : '未连接'} style={{ opacity: connected ? 1 : 0.38 }}>
          <WifiIcon size={19} color={ink} />
        </View>
        <View style={[ui.row, { gap: 4 }]}>
          <BatteryIcon color={ink} size={22} />
          <Text maxFontSizeMultiplier={1.15} style={[ui.digits, { color: ink, fontSize: 13 }]}>{t.vbus ? t.soc + '%' : '—'}</Text>
        </View>
      </View>
      <SpringPressable haptic accessibilityLabel={speed + ' ' + unit + '/h，' + (paused ? '继续骑行' : '暂停骑行')}
        onPress={togglePause} style={{ alignItems: 'center', paddingTop: compact ? 0 : 14, gap: 1 }}>
        <Text adjustsFontSizeToFit numberOfLines={1} maxFontSizeMultiplier={1} style={[ui.digits, {
          fontSize: 112, lineHeight: 125, fontWeight: '800', letterSpacing: -5, paddingRight: 6, color: ink,
          textShadowColor: halo, textShadowRadius: 14, includeFontPadding: false,
        }]}>{speed}</Text>
        <View style={[ui.row, { gap: 10, height: 34 }]}>
          <Text style={{ color: ink, fontSize: 18, fontWeight: '600', letterSpacing: 1 }}>{unit}/h</Text>
          {!paused && (ride.elevationGainM ?? 0) >= 1 && <View style={[ui.row, { gap: 4, borderRadius: 15,
            backgroundColor: surface, paddingHorizontal: 10, paddingVertical: 5 }]}>
            <MountainIcon color={ink} size={15} />
            <Text style={[ui.digits, { color: ink, fontSize: 12 }]}>+{Math.round(ride.elevationGainM ?? 0)} m</Text>
          </View>}
          {paused && <View style={[ui.row, styles.glass, { gap: 4, backgroundColor: surface, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 17 }]}>
            <PauseIcon color={ink} size={13} /><Text style={{ color: ink, fontSize: 12, fontWeight: '600' }}>已暂停 · 轻触继续</Text>
          </View>}
        </View>
      </SpringPressable>
      <View style={{ marginTop: compact ? 7 : 16, minHeight: 111 }}>
        <GearSwitcher count={resolveGearCount(ctrl, limits, !!api)} tone={scene.tone} />
      </View>
      <View style={{ flex: 1, minHeight: compact ? 4 : 16 }} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: compact ? 10 : 19 }}>
        {stats.map(([Icon, label, value, suffix], i) => <View key={label} style={{
          width: '50%', alignItems: 'center', gap: 4, paddingVertical: compact ? 8 : 14, paddingHorizontal: 4,
          borderColor: '#FFFFFF47', borderRightWidth: i % 2 ? 0 : StyleSheet.hairlineWidth,
          borderBottomWidth: i < 2 ? StyleSheet.hairlineWidth : 0,
        }}>
          <View style={[ui.row, { gap: 6 }]}>
            <Icon color="#F1F6FF" size={15} /><Text style={{ fontSize: 13, fontWeight: '500', color: '#F1F6FF' }}>{label}</Text>
          </View>
          <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.digits, { color: 'white', fontSize: compact ? 28 : 30, letterSpacing: -0.6 }]}>
            {value}{!!suffix && <Text style={{ fontSize: 13, fontWeight: '500', letterSpacing: 0 }}> {suffix}</Text>}
          </Text>
        </View>)}
      </View>
      <View style={[ui.row, { gap: 12 }]}>
        <SpringPressable haptic style={[ui.row, action, { flex: 1, gap: 9 }]} onPress={finish}>
          <SquareIcon color={night ? '#FF867B' : '#C6373B'} size={19} />
          <Text style={[ui.heading, { color: ink }]}>结束骑行</Text>
        </SpringPressable>
        <HeadlightButton style={action} color={ink} />
        <SpringPressable haptic accessibilityRole="switch" accessibilityLabel="风阻流线" accessibilityState={{ checked: wind }}
          onPress={() => reduceMotion ? toast('减弱动效已开启') : updatePrefs({ airflowEnabled: !airflowEnabled })}
          style={[action, wind && { backgroundColor: night ? '#D7EDFF' : '#D7ECFF' }]}>
          <WindIcon color={wind ? '#1654AA' : ink} />
        </SpringPressable>
      </View>
    </ScrollView>
  </Animated.View>;
}

const styles = StyleSheet.create({
  scene: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  dot: { width: 7, height: 7, borderRadius: 4 },
  glass: { borderWidth: 1, borderColor: '#FFFFFF42' },
  gear: { minWidth: 44, minHeight: 44, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', borderRadius: 16 },
  action: { width: 56, minHeight: 56, borderRadius: 18, borderWidth: 1, borderColor: '#FFFFFF47',
    justifyContent: 'center', alignItems: 'center' },
});
