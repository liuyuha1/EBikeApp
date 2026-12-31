import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { useBikeSettings } from '../store/EbikeContext';
import { computeSplits, distanceIn, durationText, type RideSession } from '../store/ride';
import { altitudeGeometry, routeGeometry, type RouteSegment } from '../store/routeGeometry';
import { accents, ASSIST_MODES, badges } from '../theme/tokens';
import { ClockIcon, IconBadge, MountainIcon, NavigationIcon } from './Icons';
import { Text } from './Typography';
import { Card, SpringPressable, ui } from './UI';

type Props = { ride: RideSession };
const grid = Array.from({ length: 20 }, (_, i) => 'M' + i * 18 + ' 0v156M0 ' + i * 18 + 'h320').join('');
const AnimatedPath = Animated.createAnimatedComponent(Path);

function RouteStroke({ segment, progress, total, fallback }: {
  segment: RouteSegment; progress: SharedValue<number>; total: number; fallback: string;
}) {
  const { start, length, mode, d } = segment;
  const animatedProps = useAnimatedProps(() => {
    const visible = Math.max(0, Math.min(length, progress.value * total - start));
    return { strokeDashoffset: length - visible, opacity: visible > 0 ? 1 : 0 };
  });
  return <AnimatedPath d={d} stroke={mode ? accents[mode] : fallback} strokeWidth={4}
    strokeLinecap="round" strokeLinejoin="round" fill="none"
    strokeDasharray={[length, length + 1]} animatedProps={animatedProps} />;
}

export function RideTrackCard({ ride }: Props) {
  const { theme, prefs: { unit }, reduceMotion } = useBikeSettings();
  const { points, segments, length } = useMemo(() => routeGeometry(ride.track), [ride.track]);
  const progress = useSharedValue(reduceMotion ? 1 : 0);
  useEffect(() => {
    progress.set(0);
    progress.set(reduceMotion ? 1 : withTiming(1, { duration: 1450, easing: Easing.inOut(Easing.quad) }));
  }, [progress, ride.startedAt, reduceMotion]);
  const modes = ASSIST_MODES.filter(mode => segments.some(s => s.mode === mode.id));
  const badge = ride.hasGps ? 'GPS 实测轨迹' : ride.simulated ? '体验轨迹' : '示意轨迹';
  const summary = [
    ['距离', distanceIn(ride.distance, unit).toFixed(2), unit],
    ['均速', distanceIn(ride.avgSpeed, unit).toFixed(1), unit + '/h'],
    ['爬升', ride.minAltitudeM != null ? '+' + Math.round(ride.elevationGainM ?? 0) : '—', 'm'],
  ];
  return <Card style={{ padding: 0, overflow: 'hidden' }}>
    <View style={{ paddingTop: 16 }}>
      <View style={[ui.between, { paddingHorizontal: 16 }]}>
        <View style={[ui.row, { gap: 6 }]}>
          <IconBadge icon={NavigationIcon} colors={badges.teal} size={30} />
          <Text style={[ui.heading, { color: theme.ink }]}>骑行轨迹</Text>
        </View>
        <View style={[ui.row, { gap: 5, borderRadius: 13, backgroundColor: theme.chipBg, paddingHorizontal: 9, paddingVertical: 5 }]}>
          {ride.hasGps && <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: accents.ECO }} />}
          <Text style={{ fontSize: 11, color: theme.textSecondary, fontWeight: '600' }}>{badge}</Text>
        </View>
      </View>
      <View style={{ margin: 14, borderRadius: 16, overflow: 'hidden', backgroundColor: theme.chipBg,
        aspectRatio: 320 / 156, justifyContent: 'center' }}>
        <Svg width="100%" height="100%" viewBox="0 0 320 156">
          <Path d={grid} stroke={theme.line} strokeWidth={0.7} opacity={0.7} fill="none" />
          {length > 0 && <>
            <Path d={segments.map(s => s.d).join('')} stroke={theme.ink} strokeWidth={9}
              strokeLinecap="round" strokeLinejoin="round" opacity={0.07} fill="none" />
            <Path d={segments.map(s => s.d).join('')} stroke={theme.card} strokeWidth={7}
              strokeLinecap="round" strokeLinejoin="round" fill="none" />
            {segments.map((s, i) => <RouteStroke key={i} segment={s} progress={progress} total={length} fallback={badges.teal[1]} />)}
            <Circle cx={points[0].x} cy={points[0].y} r={6.4} stroke="#FFF" strokeWidth={2.5} fill={accents.ECO} />
            <Circle cx={points[points.length - 1].x} cy={points[points.length - 1].y} r={5} stroke="#FFF" strokeWidth={2} fill={accents.TURBO} />
          </>}
        </Svg>
        {!length && <Text style={{ position: 'absolute', alignSelf: 'center', color: theme.textSecondary }}>骑行距离不足，暂无轨迹</Text>}
      </View>
      <View style={[ui.between, { paddingHorizontal: 16, paddingBottom: 14, gap: 10, flexWrap: 'wrap' }]}>
        <View style={[ui.row, { gap: 11, flexWrap: 'wrap' }]}>
          {modes.map(({ id, color }) => <View key={id} style={[ui.row, { gap: 4 }]}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
            <Text style={{ color: theme.textSecondary, fontWeight: '500', fontSize: 11 }}>{id}</Text>
          </View>)}
        </View>
        <Text style={[ui.digits, { color: theme.textSecondary, fontSize: 12 }]}>{durationText(ride.duration)}</Text>
      </View>
    </View>
    <View style={[ui.row, { paddingVertical: 17, borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.line }]}>
      {summary.map(([label, value, suffix], i) =>
        <View key={label} style={{ flex: 1, alignItems: 'center', borderColor: theme.line, borderLeftWidth: i ? StyleSheet.hairlineWidth : 0, gap: 5 }}>
          <Text style={{ color: theme.textSecondary, fontSize: 12 }}>{label} · {suffix}</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.digits, { color: theme.ink, fontSize: 23, letterSpacing: -0.6 }]}>{value}</Text>
        </View>)}
    </View>
  </Card>;
}

export function ElevationProfileCard({ ride }: Props) {
  const { theme, prefs: { unit } } = useBikeSettings();
  const { minAltitudeM: min, maxAltitudeM: max, track } = ride;
  const { line, area, bars } = useMemo(() => altitudeGeometry(track, min ?? 0, max ?? 0), [track, min, max]);
  if (min == null || max == null || !line.includes('L')) return null;
  const distance = distanceIn(ride.distance, unit);
  return <Card style={{ gap: 13 }}>
    <View style={[ui.row, { gap: 7 }]}>
      <IconBadge icon={MountainIcon} colors={badges.mint} size={30} />
      <Text style={[ui.heading, { color: theme.ink }]}>海拔剖面</Text>
    </View>
    <View style={ui.between}>
      <Text style={{ color: theme.textSecondary, fontSize: 12 }}>最高 <Text style={[ui.digits, { color: theme.ink }]}>{Math.round(max)} m</Text></Text>
      <Text style={{ color: theme.textSecondary, fontSize: 12 }}>最低 <Text style={[ui.digits, { color: theme.ink }]}>{Math.round(min)} m</Text></Text>
    </View>
    <View style={{ gap: 6 }}>
      <Svg width="100%" height={118} viewBox="0 0 300 110" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="altitudeFill" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0" stopColor={accents.ECO} stopOpacity={0.36} />
            <Stop offset="1" stopColor={accents.ECO} stopOpacity={0.035} />
          </LinearGradient>
        </Defs>
        <Path d="M0 8H300 M0 50H300 M0 92H300" stroke={theme.line} strokeDasharray="3 3" fill="none" />
        <Path d={area} fill="url(#altitudeFill)" />
        <Path d={line} fill="none" stroke={accents.ECO} strokeWidth={2.2} strokeLinejoin="round" />
        {bars.map(({ x, end, mode }, i) => <Rect key={i} x={x} y={104} height={5} width={end - x} fill={accents[mode]} />)}
      </Svg>
      <View style={ui.between}>
        {[0, 0.5, 1].map(f => <Text key={f} style={{ color: theme.textSecondary, fontSize: 11 }}>
          {f === 0 ? '0' : (distance * f).toFixed(2)} {unit}
        </Text>)}
      </View>
    </View>
    <View style={[ui.between, { borderTopWidth: StyleSheet.hairlineWidth, borderColor: theme.line, paddingTop: 13, flexWrap: 'wrap', gap: 8 }]}>
      {['累计爬升', '累计下降'].map((label, i) =>
        <Text key={label} style={{ color: theme.textSecondary, fontSize: 12 }}>{label}  <Text style={[ui.digits, { color: theme.ink, fontSize: 16 }]}>
          {i ? '-' + Math.round(ride.elevationLossM ?? 0) : '+' + Math.round(ride.elevationGainM ?? 0)} m
        </Text></Text>)}
    </View>
  </Card>;
}

function splitTime(seconds: number) {
  const s = Math.round(seconds);
  return Math.floor(s / 60) + "'" + String(s % 60).padStart(2, '0') + '"';
}

export function RideSplitsCard({ ride }: Props) {
  const { theme, prefs: { unit } } = useBikeSettings();
  const [all, setAll] = useState(false);
  const splits = useMemo(() => unit === 'km' && ride.splits?.length ? ride.splits : computeSplits(ride.track, unit), [ride, unit]);
  if (!splits.length) return null;
  const fastest = Math.max(1, ...splits.map(s => s.avgSpeedKmh));
  const count = 6;
  const label = { color: theme.textSecondary, fontSize: 11 };
  const digit = { color: theme.ink, fontSize: 12, textAlign: 'right' } as const;
  return <Card style={{ paddingBottom: 10 }}>
    <View style={[ui.row, { gap: 7, marginBottom: 16 }]}>
      <IconBadge icon={ClockIcon} colors={badges.orange} size={30} />
      <Text style={[ui.heading, { color: theme.ink }]}>区间配速</Text>
    </View>
    <View style={[ui.row, { paddingBottom: 8, gap: 6 }]}>
      <Text style={[label, { width: 47 }]}>分段</Text>
      <Text style={[label, { flex: 1, textAlign: 'right' }]}>均速 · {unit}/h</Text>
      <Text style={[label, { width: 47, textAlign: 'right' }]}>用时</Text>
      <Text style={[label, { width: 55, textAlign: 'right' }]}>海拔差</Text>
    </View>
    {(all ? splits : splits.slice(0, count)).map(split => {
      const distance = distanceIn(split.distanceKm, unit);
      const delta = Math.round(split.elevDeltaM);
      const speed = distanceIn(split.avgSpeedKmh, unit).toFixed(1);
      const name = (distance < 0.99999 ? distance.toFixed(2) : split.index) + ' ' + unit;
      return <View key={split.index} style={[ui.row, { gap: 6, borderTopColor: theme.line, borderTopWidth: StyleSheet.hairlineWidth, minHeight: 39 }]}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[ui.digits, { color: theme.ink, fontSize: 12, width: 47 }]}>{name}</Text>
        <View accessible accessibilityLabel={split.primaryMode} style={{ height: 8, flex: 1, borderRadius: 4, backgroundColor: theme.chipBg }}>
          <View style={{ width: `${100 * split.avgSpeedKmh / fastest}%`, height: 8, borderRadius: 4, backgroundColor: accents[split.primaryMode] }} />
        </View>
        <Text style={[ui.digits, digit, { width: 31 }]}>{speed}</Text>
        <Text style={[ui.digits, digit, { width: 47 }]}>{splitTime(split.durationSec)}</Text>
        <Text style={[ui.digits, digit, { width: 55, color: theme.textSecondary }]}>
          {ride.minAltitudeM == null ? '—' : (delta > 0 ? '+' : '') + delta + ' m'}
        </Text>
      </View>;
    })}
    {splits.length > count && <SpringPressable accessibilityState={{ expanded: all }} onPress={() => setAll(!all)}
      style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: 13, color: theme.brand, fontWeight: '700' }}>{all ? '收起分段' : '查看全部 ' + splits.length + ' 个分段'}</Text>
    </SpringPressable>}
  </Card>;
}
