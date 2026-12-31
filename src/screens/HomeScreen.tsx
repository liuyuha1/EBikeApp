import { router } from 'expo-router';
import { memo, useEffect } from 'react';
import { Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { BIKE_HERO } from '../assets/motinova';
import { BatteryIcon, ChevronRightIcon, GearIcon, MotinovaWordmark, PlayIcon, PlusIcon } from '../components/Icons';
import { Card, Page, Primary, ui } from '../components/UI';
import { useBikeSettings, useEbike } from '../store/EbikeContext';
import { distanceIn } from '../store/ride';
import { accents } from '../theme/tokens';

const Hero = memo(function Hero() {
  const { reduceMotion } = useBikeSettings();
  const y = useSharedValue(0);
  useEffect(() => {
    y.value = reduceMotion ? 0 : withRepeat(withTiming(-7, { duration: 3000, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(y);
  }, [reduceMotion, y]);
  const float = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const shadow = useAnimatedStyle(() => ({ opacity: 0.12 + y.value * 0.007, transform: [{ scaleX: 1 + y.value / 85 }] }));
  return (
    <View style={{ flex: 1, minHeight: 146, maxHeight: 280, marginVertical: 8 }}>
      <Animated.View style={[{ position: 'absolute', bottom: 1, width: '78%', alignSelf: 'center', height: 9,
        borderRadius: '50%', backgroundColor: '#142943', boxShadow: '0 0 8px 4px #142943' }, shadow]} />
      <Animated.Image source={BIKE_HERO} resizeMode="contain" style={[{ width: '100%', height: '100%' }, float]} />
    </View>
  );
});

export default function HomeScreen() {
  const { theme, prefs, dark, telemetry: t, fw, connected, rideSession, startRide } = useEbike();
  const { unit, connectionMode, vehicleName, assistMode, rideHistory } = prefs;
  const compact = useWindowDimensions().height < 780;
  const status = { lan: '局域网', cloud: '云端', demo: '演示' }[connectionMode];
  const ok = connected && connectionMode !== 'demo';
  const tint = ok ? accents.ECO : '#D98218';
  const available = t.vbus > 0;
  const trip = rideSession?.distance ?? rideHistory[0]?.distance ?? 0;
  const metrics = [
    ['Assist Mode', assistMode], ['Trip ' + unit, distanceIn(trip, unit).toFixed(2)],
    ['Total ODO ' + unit, distanceIn(prefs.totalOdoKm, unit).toFixed(0)],
  ];
  return (
    <Page tab>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, gap: compact ? 12 : 18, paddingVertical: 12 }}>
        <View style={ui.between}>
          <MotinovaWordmark color={dark ? '#94C7FF' : theme.brand} size={154} />
          <Pressable accessibilityLabel="设置" onPress={() => router.navigate('/profile')} style={[ui.round, { backgroundColor: theme.card }]}>
            <GearIcon color={theme.ink} size={21} />
          </Pressable>
        </View>
        <View style={ui.between}>
          <View style={{ flex: 1, gap: 7 }}>
            <Text numberOfLines={1} style={{ color: theme.ink, fontSize: 27, fontWeight: '800', letterSpacing: -0.6 }}>{vehicleName}</Text>
            <View style={[ui.row, { gap: 6, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 5,
              borderRadius: 20, backgroundColor: tint + '18' }]}>
              <View style={{ backgroundColor: tint, width: 7, height: 7, borderRadius: 4 }} />
              <Text style={{ color: dark ? (ok ? '#60D9AC' : '#FFBA6F') : (ok ? '#08764E' : '#995507'), fontWeight: '600', fontSize: 12 }}>
                {connected ? '已连接' : '未连接'} · {status}
              </Text>
            </View>
          </View>
          <Pressable accessibilityLabel="连接车辆" onPress={() => router.push('/connect')} style={[ui.round, { backgroundColor: theme.brand }]}>
            <PlusIcon color="white" size={24} />
          </Pressable>
        </View>
        <Card style={{ flexGrow: 1, gap: compact ? 11 : 16 }}>
          <Hero />
          <View style={ui.between}>
            <View style={[ui.row, { gap: 7 }]}>
              <BatteryIcon size={25} color={accents.ECO} />
              <Text style={[ui.digits, { fontSize: 24, color: theme.ink }]}>{available ? t.soc + '%' : '—'}</Text>
            </View>
            <Text style={{ color: theme.textSecondary, fontSize: 13 }}>预计续航  <Text style={[ui.digits, { color: theme.ink, fontSize: 17 }]}>
              {available && assistMode !== 'OFF' ? Math.round(distanceIn(t.range, unit)) : '—'} {unit}</Text></Text>
          </View>
          <View style={{ borderRadius: 4, backgroundColor: theme.line, height: 7 }}>
            <View style={{ borderRadius: 4, backgroundColor: t.soc < 18 ? accents.TURBO : accents.ECO, width: `${t.soc}%`, height: 7 }} />
          </View>
          <View style={[ui.row, { borderTopColor: theme.line, borderTopWidth: 1, paddingTop: 16 }]}>
            {metrics.map(([label, value], i) => (
              <Pressable key={label} onPress={() => i ? router.navigate('/details') : router.push('/assist')}
                style={{ flex: 1, alignItems: 'center', gap: 6, borderLeftColor: theme.line, borderLeftWidth: i ? 1 : 0 }}>
                <Text adjustsFontSizeToFit numberOfLines={1} style={{ color: theme.textSecondary, fontSize: 12 }}>{label}</Text>
                <View style={ui.row}>
                  <Text adjustsFontSizeToFit numberOfLines={1} style={[ui.digits, { color: i ? theme.ink : accents[assistMode], fontSize: 18 }]}>{value}</Text>
                  {!i && <ChevronRightIcon size={14} color={theme.textTertiary} />}
                </View>
              </Pressable>
            ))}
          </View>
        </Card>
        <Primary label={rideSession ? '继续骑行' : '开始骑行'} icon={<PlayIcon size={19} color="white" />}
          onPress={() => { startRide(); router.push('/ride'); }} />
        <Text numberOfLines={1} adjustsFontSizeToFit style={{ textAlign: 'center', color: theme.textSecondary, fontSize: 12 }}>
          Vbus {available ? t.vbus.toFixed(1) : '—'} V   ·   {Math.round(t.hz)} Hz   ·   {fw?.name ?? (connectionMode === 'demo' ? 'V3.4 演示' : '等待固件')}
        </Text>
      </ScrollView>
    </Page>
  );
}
