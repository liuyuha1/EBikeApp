import { useEffect, useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import Animated, { useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { ActivityIcon, BoltIcon, MapPinIcon } from '../components/Icons';
import { Card, Header, Page, SpringPressable, ui } from '../components/UI';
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

const grid = Array.from({ length: 23 }, (_, i) => 'M' + (i * 16) + ' 0v160 M0 ' + (i * 16) + 'h360').join(' ');

function primaryMode(ride: RideSession) {
  return ASSIST_MODES.reduce((a, b) => ride.assistSeconds[a.id] >= ride.assistSeconds[b.id] ? a : b);
}

function dateText(time: number) {
  if (!time) return '示例骑行';
  const date = new Date(time);
  return (date.getMonth() + 1) + '月' + date.getDate() + '日';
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
    ['距离 ' + unit, distanceIn(ride.distance, unit).toFixed(2)], ['时长 min', (ride.duration / 60).toFixed(1)],
    ['均速 ' + unit + '/h', distanceIn(ride.avgSpeed, unit).toFixed(1)],
    ['最高 ' + unit + '/h', distanceIn(ride.maxSpeed, unit).toFixed(1)],
  ];
  return <View>
    <View style={{ backgroundColor: theme.brandSoft, borderWidth: 1, borderColor: theme.cardBorder,
      borderRadius: 23, overflow: 'hidden', paddingBottom: 31 }}>
      <View style={[ui.between, { paddingHorizontal: 16, paddingTop: 15 }]}>
        <View style={[ui.row, { gap: 6 }]}>
          <MapPinIcon color={theme.brand} size={18} />
          <Text style={[ui.heading, { color: theme.ink }]}>骑行轨迹</Text>
        </View>
        <Text style={{ color: theme.textSecondary, fontSize: 12 }}>示意轨迹</Text>
      </View>
      <View style={{ justifyContent: 'center', height: 160 }}>
        <Svg width="100%" height={150} viewBox="0 0 320 136">
          <Path d={grid} stroke={theme.brand} strokeWidth={0.6} fill="none" opacity={0.11} />
          {length > 0 && <>
            <Path d={d} fill="none" stroke={theme.card} strokeWidth={8} strokeLinejoin="round" />
            <AnimatedPath d={d} fill="none" stroke={theme.brand} strokeWidth={3.8} strokeLinejoin="round"
              strokeLinecap="round" strokeDasharray={[length, length]} animatedProps={animatedProps} />
            {[points[0], points[points.length - 1]].map(({ x, y }, i) =>
              <Circle key={i} cx={x} cy={y} r={6} stroke="#fff" strokeWidth={2.5} fill={i ? '#E94850' : '#0CA775'} />)}
          </>}
        </Svg>
        {!length && <Text style={{ position: 'absolute', alignSelf: 'center', color: theme.textSecondary }}>
          骑行距离不足，暂无轨迹
        </Text>}
      </View>
      <View style={{ alignSelf: 'center', backgroundColor: theme.card, borderRadius: 20, paddingHorizontal: 16,
        paddingVertical: 9, marginBottom: 7, boxShadow: '0 3px 10px #16366414' }}>
        <Text style={[ui.digits, { color: theme.ink, fontSize: 12 }]}>
          {dateText(ride.startedAt)}  ·  {ride.duration ? primaryMode(ride).id : '—'}  ·  {durationText(ride.duration)}
        </Text>
      </View>
    </View>
    <Card style={{ ...ui.row, marginTop: -18, paddingHorizontal: 6 }}>
      {summary.map(([label, value], i) =>
        <View key={label} style={{ flex: 1, alignItems: 'center', borderColor: theme.line, borderLeftWidth: i ? 1 : 0, gap: 7 }}>
          <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.digits, { color: theme.ink, fontSize: 19 }]}>{value}</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: theme.textSecondary, fontSize: 11 }}>{label}</Text>
        </View>)}
    </Card>
  </View>;
}

export function AssistModeBreakdownCard({ ride }: { ride: RideSession }) {
  const { theme, prefs: { unit } } = useBikeSettings();
  const segments = ASSIST_MODES.filter(m => ride.assistSeconds[m.id] > 0 || !ride.duration).map(mode => ({
    ...mode, seconds: ride.assistSeconds[mode.id], fraction: ride.duration ? ride.assistSeconds[mode.id] / ride.duration : 0,
  }));
  const primary = primaryMode(ride);
  const seconds = ride.assistSeconds[primary.id];
  const circumference = 2 * Math.PI * 47;
  return (
    <>
      <Card style={{ gap: 16 }}>
        <Text style={[ui.heading, { color: theme.ink }]}>助力模式分布</Text>
        <View style={[ui.row, { gap: 18 }]}>
          <View style={{ width: '42%', maxWidth: 145, aspectRatio: 1, justifyContent: 'center', alignItems: 'center' }}>
            <Svg width="100%" height="100%" viewBox="0 0 116 116">
              <Circle cx={58} cy={58} r={47} fill="none" stroke={theme.line} strokeWidth={11} />
              {segments.map(({ id, fraction, color }, i) => {
                const offset = segments.slice(0, i).reduce((sum, s) => sum + s.fraction, 0);
                return fraction > 0 && <Circle key={id} cx={58} cy={58} r={47} strokeWidth={11} fill="none"
                  stroke={color} strokeDasharray={[Math.max(0.1, fraction * circumference - (fraction < 1 ? 3 : 0)), circumference]}
                  transform={`rotate(${offset * 360 - 90} 58 58)`} />;
              })}
            </Svg>
            <View style={{ position: 'absolute', alignItems: 'center' }}>
              <Text style={{ color: theme.textSecondary, fontSize: 11, fontWeight: '700' }}>{ride.duration ? primary.id : '主模式'}</Text>
              <Text style={[ui.digits, { fontSize: 21, color: theme.ink }]}>{ride.duration ? Math.round(seconds / ride.duration * 100) + '%' : '—'}</Text>
              <Text style={[ui.digits, { color: theme.textSecondary, fontSize: 10 }]}>{durationText(seconds)}</Text>
            </View>
          </View>
          <View style={{ flex: 1, gap: 9 }}>
            {segments.map(({ id, color, fraction, seconds }) => (
              <View key={id} style={[ui.row, { gap: 6 }]}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
                <Text style={{ color: theme.ink, fontWeight: '600', fontSize: 12, flex: 1 }}>{id}</Text>
                <Text style={{ color: theme.textSecondary, fontSize: 11 }}>{seconds < 60 ? Math.floor(seconds) + '秒' : Math.round(seconds / 60) + '分'}</Text>
                <Text style={[ui.digits, { color: theme.ink, fontSize: 12, textAlign: 'right', minWidth: 34 }]}>{Math.round(fraction * 100)}%</Text>
              </View>
            ))}
          </View>
        </View>
        <View style={[ui.row, { height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: theme.line }]}>
          {segments.map(s => <View key={s.id} style={{ width: `${s.fraction * 100}%`, height: 8, backgroundColor: s.color }} />)}
        </View>
      </Card>
      <Card style={{ flexDirection: 'row' }}>
        <View style={{ flex: 1, gap: 7 }}>
          <ActivityIcon color={theme.brand} size={21} />
          <Text style={{ color: theme.textSecondary, fontSize: 12 }}>平均踏频</Text>
          <Text style={[ui.heading, ui.digits, { color: theme.ink }]}>{Math.round(ride.avgCadence)} rpm</Text>
        </View>
        <View style={{ flex: 1, gap: 7, borderLeftColor: theme.line, borderLeftWidth: 1, paddingLeft: 20 }}>
          <BoltIcon color={primary.color} size={21} />
          <Text style={{ color: theme.textSecondary, fontSize: 12 }}>峰值速度</Text>
          <Text style={[ui.heading, ui.digits, { color: theme.ink }]}>{distanceIn(ride.maxSpeed, unit).toFixed(1)} {unit}/h</Text>
        </View>
      </Card>
    </>
  );
}

export default function RideDetailsScreen() {
  const { prefs: { rideHistory }, theme } = useBikeSettings();
  const [selected, select] = useState<{ id: number; latest: number }>();
  const history = rideHistory.length ? rideHistory : [sample];
  const current = history.find(r => r.startedAt === selected?.id && selected.latest === history[0].startedAt) ?? history[0];
  return (
    <Page tab>
      <Header title="骑行详情" back={false} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingBottom: 20 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {history.map(ride => {
            const date = new Date(ride.startedAt);
            const label = ride.startedAt ? date.toLocaleDateString() + ' ' + date.toTimeString().slice(0, 5) : '示例骑行';
            return (
              <SpringPressable haptic key={ride.startedAt} accessibilityState={{ selected: current === ride }} onPress={() => select({ id: ride.startedAt, latest: history[0].startedAt })}
                style={{ backgroundColor: current === ride ? theme.brand : theme.card, borderRadius: 22, minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 9 }}>
                <Text style={{ color: current === ride ? 'white' : theme.textSecondary, fontSize: 13 }}>
                  {label}{ride.simulated && ride.startedAt > 0 ? ' · 体验' : ''}
                </Text>
              </SpringPressable>
            );
          })}
        </ScrollView>
        <RideTrackCard ride={current} />
        <AssistModeBreakdownCard ride={current} />
      </ScrollView>
    </Page>
  );
}
