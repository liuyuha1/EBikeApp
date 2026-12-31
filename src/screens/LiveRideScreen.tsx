import { LinearGradient } from 'expo-linear-gradient';
import { Redirect, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { memo, useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SCENES } from '../assets/motinova';
import { BatteryIcon, ChevronLeftIcon, ChevronRightIcon, SquareIcon, ThermometerIcon, WifiIcon, WindIcon } from '../components/Icons';
import { RideAirflowSkia } from '../components/RideAirflowSkia';
import { backHome, ui } from '../components/UI';
import { useEbike } from '../store/EbikeContext';
import { distanceIn, durationText } from '../store/ride';
import { modeFor } from '../theme/tokens';

function FadeIn({ index, still }: { index: number; still: boolean }) {
  const alpha = useSharedValue(still ? 1 : 0);
  const style = useAnimatedStyle(() => ({ opacity: alpha.value }));
  return <Animated.Image source={SCENES[index]} style={[StyleSheet.absoluteFill, styles.scene, style]}
    onLoad={() => alpha.set(withTiming(1, { duration: still ? 0 : 900 }))} />;
}

const Backdrop = memo(function Backdrop({ index, still }: { index: number; still: boolean }) {
  const [previous, setPrevious] = useState(index);
  useEffect(() => {
    const timer = setTimeout(() => setPrevious(index), still ? 0 : 1050);
    return () => clearTimeout(timer);
  }, [index, still]);
  return (
    <View style={StyleSheet.absoluteFill}>
      <Image style={[StyleSheet.absoluteFill, styles.scene]} source={SCENES[previous]} />
      {index !== previous && <FadeIn key={index} index={index} still={still} />}
    </View>
  );
});

export default function LiveRideScreen() {
  const { prefs, updatePrefs, liveSpeedShared, telemetry: t, rideSession: ride, reduceMotion,
    togglePause, endRide, streaming, ready } = useEbike();
  const { height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const [finished, setFinished] = useState(false);
  const compact = height - top - bottom < 710;
  if (!ready || finished) return null;
  if (!ride) return <Redirect href="/home" />;
  const { airflowEnabled, sceneryEnabled, unit } = prefs;
  const mode = modeFor(prefs.assistMode);
  const paused = ride.paused;
  const status = t.source === 'demo' ? '演示' : !streaming ? '等待数据' : !t.hasWheel ? '未选轮速通道' : '';
  const wind = airflowEnabled && !reduceMotion;
  const stats = [
    ['距离', distanceIn(ride.distance, unit).toFixed(2), unit],
    ['时长', durationText(ride.duration), ''],
    ['续航', t.vbus && mode.id !== 'OFF' ? Math.round(distanceIn(t.range, unit)) : '—', unit],
    ['踏频', t.cadence || (t.source === 'demo' ? 0 : '—'), 'rpm'],
  ];
  return (
    <View style={{ flex: 1, backgroundColor: '#18314D' }}>
      <StatusBar style="light" />
      {sceneryEnabled && <Backdrop index={mode.sceneIndex} still={reduceMotion} />}
      <LinearGradient style={StyleSheet.absoluteFill} colors={['#061325B8', '#08182C4D', '#09152612', '#06101FCC', '#040E1BF5']}
        locations={[0, 0.27, 0.52, 0.76, 1]} />
      {wind && <RideAirflowSkia speed={liveSpeedShared} paused={paused} tone={mode.tone} />}
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{
        flexGrow: 1, paddingHorizontal: 20, paddingTop: top + 8, paddingBottom: bottom + 14,
        width: '100%', maxWidth: 620, alignSelf: 'center', gap: compact ? 8 : 16,
      }}>
        <View style={ui.between}>
          <Pressable onPress={backHome} accessibilityLabel="返回首页并保留骑行" style={[ui.round, styles.glass]}>
            <ChevronLeftIcon color="white" />
          </Pressable>
          <View style={{ flex: 1, marginLeft: 12, gap: 2 }}>
            <Text style={[styles.white, ui.heading]}>{paused ? '已暂停' : '骑行中'}</Text>
            {!!status && <Text style={{ color: '#FFDA98', fontSize: 11 }}>{status}</Text>}
          </View>
          <View style={[ui.row, { gap: 6 }]}>
            <ThermometerIcon color="white" size={17} />
            <Text style={styles.white}>{t.temp == null ? '—' : t.temp.toFixed(0)}°</Text>
            <WifiIcon size={18} color={streaming ? '#72FAC0' : '#FFDA98'} />
            <BatteryIcon color="white" size={22} />
            <Text style={[styles.white, ui.digits]}>{t.vbus ? t.soc + '%' : '—'}</Text>
          </View>
        </View>
        <View style={{ alignItems: 'center', paddingTop: compact ? 0 : 14 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={paused ? '继续骑行' : '暂停骑行'} onPress={togglePause}
            style={{ alignItems: 'center', paddingHorizontal: 10 }}>
            <Text adjustsFontSizeToFit numberOfLines={1} maxFontSizeMultiplier={1.1}
              style={[styles.white, ui.digits, { fontSize: compact ? 104 : 112, lineHeight: compact ? 116 : 128,
                letterSpacing: -5, textShadowColor: '#14203945', textShadowRadius: 12 }]}>
              {t.hasWheel ? distanceIn(paused ? 0 : t.speed, unit).toFixed(1) : '—'}
            </Text>
            <Text style={{ color: 'white', fontSize: 18, letterSpacing: 2, fontWeight: '600' }}>{unit}/h</Text>
            <Text style={{ color: '#FFFFFFEB', fontSize: 11, marginTop: 6 }}>轻触{paused ? '继续' : '暂停'}</Text>
          </Pressable>
          <Pressable onPress={() => router.push('/assist')} style={[ui.row, styles.glass,
            { marginTop: compact ? 12 : 20, borderRadius: 28, gap: 10, paddingVertical: 12, paddingHorizontal: 18 }]}>
            <View style={{ backgroundColor: mode.color, width: 10, height: 10, borderRadius: 5 }} />
            <Text style={{ color: 'white', fontWeight: '800', letterSpacing: 1.2 }}>{mode.id}  {mode.level}</Text>
            <ChevronRightIcon color="white" size={17} />
          </Pressable>
        </View>
        <View style={{ flex: 1, minHeight: 14 }} />
        <View style={[styles.glass, { borderRadius: 17, paddingHorizontal: 10, paddingVertical: 12 }]}>
          <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.white, { textAlign: 'center', fontSize: 13, fontVariant: ['tabular-nums'] }]}>
            Vbus  {t.vbus ? t.vbus.toFixed(1) : '—'} V   ·   Iq  {t.iq.toFixed(1)} A   ·   Power  {Math.round(t.power)} W
          </Text>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 4 }}>
          {stats.map(([label, value, suffix], i) => (
            <View key={label} style={{ width: '50%', alignItems: 'center', gap: 4, paddingVertical: compact ? 7 : 13,
              borderColor: '#ffffff30', borderRightWidth: i % 2 ? 0 : 1, borderBottomWidth: i < 2 ? 1 : 0 }}>
              <Text style={{ fontSize: 13, color: '#D7E0EB' }}>{label}</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.white, ui.digits, { fontSize: 26 }]}>
                {value}<Text style={{ fontSize: 13, fontWeight: '500' }}> {suffix}</Text>
              </Text>
            </View>
          ))}
        </View>
        <View style={[ui.row, { gap: 12 }]}>
          <Pressable style={[ui.row, { flex: 1, backgroundColor: '#fff', height: 55, borderRadius: 18, gap: 10, justifyContent: 'center' }]}
            onPress={() => { setFinished(true); endRide(); router.replace('/details'); }}>
            <SquareIcon color="#D63A3A" size={20} />
            <Text style={[ui.heading, { color: '#1C2430' }]}>结束骑行</Text>
          </Pressable>
          <Pressable accessibilityRole="switch" accessibilityLabel="气流动画" disabled={reduceMotion}
            accessibilityState={{ checked: wind, disabled: reduceMotion }} onPress={() => updatePrefs({ airflowEnabled: !airflowEnabled })}
            style={[ui.round, styles.glass, { width: 55, height: 55, borderRadius: 18, backgroundColor: wind ? '#3071B9' : '#ffffff20' }]}>
            <WindIcon color={wind ? 'white' : '#91A0B5'} />
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { width: '100%', height: '100%' },
  white: { color: '#fff' },
  glass: { backgroundColor: 'rgba(9,19,34,0.72)', borderWidth: 1, borderColor: '#ffffff36' },
});
