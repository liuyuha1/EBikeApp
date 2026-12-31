import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { ActivityIcon, BoltIcon, MapPinIcon } from '../components/Icons';
import { Card, Header, Page, ui } from '../components/UI';
import { useBikeSettings } from '../store/EbikeContext';
import { distanceIn, durationText, newRide, type RideSession, type TrackPoint } from '../store/ride';
import { ASSIST_MODES } from '../theme/tokens';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const sample: RideSession = {
  ...newRide(true), startedAt: 0, duration: 2320, distance: 15.48, avgSpeed: 24.02, maxSpeed: 36.5, avgCadence: 72,
  assistSeconds: { OFF: 0, ECO: 420, NORM: 640, SPORT: 1000, TURBO: 260, SMART: 0 },
  track: Array.from({ length: 115 }, (_, i) => ({
    x: i + 8 * Math.sin(i / 5), y: Math.sin(i / 12) + Math.sin(i / 3) * 0.29 - i / 105,
  })),
};

function routeGeometry(track: TrackPoint[]) {
  const xs = track.map(p => p.x);
  const ys = track.map(p => p.y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  const width = Math.max(...xs) - left || 1;
  const height = Math.max(...ys) - top || 1;
  const points = track.map(({ x, y }) => ({ x: 18 + (x - left) * 284 / width, y: 20 + (y - top) * 96 / height }));
  let length = 0;
  const d = points.map(({ x, y }, i) => {
    if (i) length += Math.hypot(x - points[i - 1].x, y - points[i - 1].y);
    return (i ? 'L' : 'M') + x.toFixed(2) + ' ' + y.toFixed(2);
  }).join(' ');
  return { points, d, length };
}

export function RideTrackCard({ ride }: { ride: RideSession }) {
  const { theme, prefs: { unit }, reduceMotion } = useBikeSettings();
  const { d, length, points } = useMemo(() => routeGeometry(ride.track), [ride.track]);
  const progress = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    progress.value = 0;
    progress.value = reduceMotion ? 1 : withTiming(1, { duration: 1450 });
  }, [progress, ride.startedAt, reduceMotion]);
  const animatedProps = useAnimatedProps(() => ({ strokeDashoffset: (1 - progress.value) * length }));
  const summary = [
    [unit, distanceIn(ride.distance, unit).toFixed(2)], ['min', (ride.duration / 60).toFixed(1)],
    ['平均 ' + unit + '/h', distanceIn(ride.avgSpeed, unit).toFixed(1)],
    ['最高 ' + unit + '/h', distanceIn(ride.maxSpeed, unit).toFixed(1)],
  ];
  return (
    <Card style={{ gap: 16, padding: 14 }}>
      <View style={ui.between}>
        <View style={[ui.row, { gap: 6 }]}>
          <MapPinIcon color={theme.brand} size={19} />
          <Text style={[ui.heading, { color: theme.ink }]}>骑行轨迹</Text>
        </View>
        <Text style={{ color: theme.textSecondary, fontSize: 12 }}>模拟轨迹  ·  {durationText(ride.duration)}</Text>
      </View>
      <View style={{ overflow: 'hidden', borderRadius: 15, backgroundColor: theme.brandSoft }}>
        {length > 0 ? (
          <Svg width="100%" height={146} viewBox="0 0 320 136">
            <Path d="M-40 70L95 110L200 60L400 114M-20 24L90 61L159 13L380 46M50 -20L76 117L92 150M215 -20L193 113L240 163M301 -10L262 150"
              stroke={theme.card} strokeWidth={6} fill="none" opacity={0.7} />
            <Path d={d} fill="none" stroke={theme.card} strokeWidth={8} strokeLinejoin="round" />
            <AnimatedPath d={d} fill="none" stroke={theme.brand} strokeWidth={4} strokeLinejoin="round"
              strokeLinecap="round" strokeDasharray={[length, length]} animatedProps={animatedProps} />
            {[points[0], points[points.length - 1]].map(({ x, y }, i) => (
              <Circle key={i} cx={x} cy={y} r={6} stroke="#fff" strokeWidth={2.5} fill={i ? '#D63A3A' : '#16A36E'} />
            ))}
          </Svg>
        ) : <Text style={{ color: theme.textSecondary, textAlign: 'center', padding: 38 }}>骑行距离不足，暂无轨迹</Text>}
      </View>
      <View style={ui.row}>
        {summary.map(([label, value], i) => (
          <View key={label} style={{ flex: 1, alignItems: 'center', borderColor: theme.line, borderLeftWidth: i ? 1 : 0, gap: 5 }}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.digits, { color: theme.ink, fontSize: 18 }]}>{value}</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: theme.textSecondary, fontSize: 11 }}>{label}</Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

export function AssistModeBreakdownCard({ ride }: { ride: RideSession }) {
  const { theme } = useBikeSettings();
  const segments = ASSIST_MODES.filter(m => m.level || ride.assistSeconds[m.id] > 0).map(mode => ({
    ...mode, seconds: ride.assistSeconds[mode.id], fraction: ride.duration ? ride.assistSeconds[mode.id] / ride.duration : 0,
  }));
  const primary = segments.reduce((a, b) => a.seconds >= b.seconds ? a : b);
  const circumference = 2 * Math.PI * 47;
  return (
    <>
      <Card style={{ gap: 16 }}>
        <Text style={[ui.heading, { color: theme.ink }]}>助力模式分布</Text>
        <View style={[ui.row, { gap: 18 }]}>
          <View style={{ width: '42%', maxWidth: 145, aspectRatio: 1, justifyContent: 'center', alignItems: 'center' }}>
            <Svg width="100%" height="100%" viewBox="0 0 116 116">
              <Circle cx={58} cy={58} r={47} fill="none" stroke={theme.line} strokeWidth={15} />
              {segments.map(({ id, fraction, color }, i) => {
                const offset = segments.slice(0, i).reduce((sum, s) => sum + s.fraction, 0);
                return fraction > 0 && <Circle key={id} cx={58} cy={58} r={47} strokeWidth={15} fill="none"
                  stroke={color} strokeDasharray={[Math.max(0.1, fraction * circumference - 1), circumference]}
                  transform={`rotate(${offset * 360 - 90} 58 58)`} />;
              })}
            </Svg>
            <View style={{ position: 'absolute', alignItems: 'center' }}>
              <Text style={[ui.digits, { fontSize: 20, color: theme.ink }]}>{Math.round(ride.duration / 60)}</Text>
              <Text style={{ color: theme.textSecondary, fontSize: 11 }}>min</Text>
            </View>
          </View>
          <View style={{ flex: 1, gap: 9 }}>
            {segments.map(({ id, color, fraction, seconds }) => (
              <View key={id} style={[ui.row, { gap: 6 }]}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
                <Text style={{ color: theme.ink, fontWeight: '600', fontSize: 12, flex: 1 }}>{id}</Text>
                <Text style={{ color: theme.textSecondary, fontSize: 11 }}>{Math.round(seconds / 60)}m</Text>
                <Text style={[ui.digits, { color: theme.ink, fontSize: 12, textAlign: 'right', minWidth: 34 }]}>{Math.round(fraction * 100)}%</Text>
              </View>
            ))}
          </View>
        </View>
        <View style={[ui.row, { height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: theme.line }]}>
          {segments.map(s => <View key={s.id} style={{ flex: s.fraction, height: 8, backgroundColor: s.color }} />)}
        </View>
      </Card>
      <Card style={{ flexDirection: 'row' }}>
        <View style={{ flex: 1, gap: 7 }}>
          <ActivityIcon color={theme.brand} size={21} />
          <Text style={{ color: theme.textSecondary, fontSize: 12 }}>平均踏频</Text>
          <Text style={[ui.heading, { color: theme.ink }]}>{Math.round(ride.avgCadence)} rpm</Text>
        </View>
        <View style={{ flex: 1, gap: 7, borderLeftColor: theme.line, borderLeftWidth: 1, paddingLeft: 20 }}>
          <BoltIcon color={primary.color} size={21} />
          <Text style={{ color: theme.textSecondary, fontSize: 12 }}>主要助力模式</Text>
          <Text style={[ui.heading, { color: primary.color }]}>{ride.duration ? primary.id : '—'}</Text>
        </View>
      </Card>
    </>
  );
}

export default function RideDetailsScreen() {
  const { prefs: { rideHistory }, theme } = useBikeSettings();
  const [selected, select] = useState<number>();
  const history = rideHistory.length ? rideHistory : [sample];
  const current = history.find(r => r.startedAt === selected) ?? history[0];
  return (
    <Page tab>
      <Header title="骑行详情" back={false} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingBottom: 20 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {history.map(ride => {
            const date = new Date(ride.startedAt);
            const label = ride.startedAt ? date.toLocaleDateString() + ' ' + date.toTimeString().slice(0, 5) : '示例骑行';
            return (
              <Pressable key={ride.startedAt} onPress={() => select(ride.startedAt)}
                style={{ backgroundColor: current === ride ? theme.brand : theme.card, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 9 }}>
                <Text style={{ color: current === ride ? 'white' : theme.textSecondary, fontSize: 13 }}>
                  {label}{ride.simulated && ride.startedAt > 0 ? ' · 演示' : ''}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <RideTrackCard ride={current} />
        <AssistModeBreakdownCard ride={current} />
      </ScrollView>
    </Page>
  );
}
