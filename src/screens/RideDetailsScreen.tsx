import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Text } from '../components/Typography';
import { ActivityIcon, BoltIcon, IconBadge, SlidersIcon } from '../components/Icons';
import { ElevationProfileCard, RideSplitsCard, RideTrackCard } from '../components/RideCharts';
import { Card, Header, Page, SpringPressable, ui } from '../components/UI';
import { useBikeSettings } from '../store/EbikeContext';
import { distanceIn, durationText, type RideSession } from '../store/ride';
import { sample } from '../store/sampleRide';
import { ASSIST_MODES, badges } from '../theme/tokens';

export { RideTrackCard, ElevationProfileCard, RideSplitsCard };

function primaryMode(ride: RideSession) {
  return ASSIST_MODES.reduce((a, b) => ride.assistSeconds[a.id] >= ride.assistSeconds[b.id] ? a : b);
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
        <View style={[ui.row, { gap: 8 }]}>
          <IconBadge icon={SlidersIcon} colors={badges.indigo} size={30} />
          <Text style={[ui.heading, { color: theme.ink }]}>助力模式分布</Text>
        </View>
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
          <IconBadge icon={ActivityIcon} colors={badges.pink} size={30} />
          <Text style={{ color: theme.textSecondary, fontSize: 12 }}>平均踏频</Text>
          <Text style={[ui.heading, ui.digits, { color: theme.ink }]}>{Math.round(ride.avgCadence)} rpm</Text>
        </View>
        <View style={{ flex: 1, gap: 7, borderLeftColor: theme.line, borderLeftWidth: StyleSheet.hairlineWidth, paddingLeft: 20 }}>
          <IconBadge icon={BoltIcon} colors={badges.gold} size={30} />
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
  const history = [...rideHistory, sample];
  const current = history.find(r => r.startedAt === selected?.id && selected.latest === history[0].startedAt) ?? history[0];
  return (
    <Page tab>
      <Header title="骑行" back={false} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 16, paddingBottom: 20 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {history.map(ride => {
            const date = new Date(ride.startedAt);
            const label = ride.startedAt ? date.toLocaleDateString() + ' ' + date.toTimeString().slice(0, 5) : '示例骑行';
            return (
              <SpringPressable haptic key={ride.startedAt} accessibilityState={{ selected: current === ride }} onPress={() => select({ id: ride.startedAt, latest: history[0].startedAt })}
                style={{ backgroundColor: current === ride ? theme.primary : theme.card, borderRadius: 22, minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 9 }}>
                <Text style={{ color: current === ride ? theme.onPrimary : theme.textSecondary, fontSize: 14, fontWeight: '500' }}>
                  {label}{ride.simulated && ride.startedAt > 0 ? ' · 体验' : ''}
                </Text>
              </SpringPressable>
            );
          })}
        </ScrollView>
        <RideTrackCard ride={current} />
        <ElevationProfileCard ride={current} />
        <RideSplitsCard key={current.startedAt} ride={current} />
        <AssistModeBreakdownCard ride={current} />
      </ScrollView>
    </Page>
  );
}
