import { useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useEbike } from '../store/EbikeContext';
import { buildLiveActivityPayload } from '../store/liveActivity';
import { ASSIST_MODES, badges, type AssistMode } from '../theme/tokens';
import { Text } from './Typography';
import { BoltIcon, IconBadge, IslandIcon, MountainIcon, PauseIcon, PlayIcon } from './Icons';
import { SpringPressable, ui } from './UI';

const example = { distance: 12.68, duration: 1765, elevationGainM: 142, paused: false };
const speeds = { OFF: 15.2, ECO: 19.6, NORM: 23.5, SPORT: 28.4, TURBO: 32.7, SMART: 25.8 };

export function DynamicIslandPreview({ close }: { close: () => void }) {
  const { theme, prefs, telemetry, rideSession, reduceMotion, liveActivityActive } = useEbike();
  const [mode, setMode] = useState<AssistMode>();
  const [paused, setPaused] = useState<boolean>();
  const insets = useSafeAreaInsets();
  const caption = [styles.caption, { color: theme.textSecondary }];
  const ride = rideSession ?? example;
  const assistMode = mode ?? prefs.assistMode;
  const p = buildLiveActivityPayload({ ...prefs, assistMode }, { ...ride, paused: paused ?? ride.paused },
    rideSession ? telemetry : { speed: speeds[assistMode], soc: 82 });
  const accent = p.accentHex;
  const badge = p.paused ? '已暂停' : p.assistMode + ' · ' + p.assistLevel;
  const metrics = [['距离', p.distanceText + ' ' + p.distanceUnit], ['时长', p.durationText],
    ['爬升', '+' + p.elevationGainM + ' m'], ['电量', p.batterySoc + '%']];
  const dot = <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: accent }} />;
  const speed = (size: number) => <View style={[ui.row, { alignItems: 'baseline', gap: size > 20 ? 5 : 2 }]}>
    <Text style={[styles.white, ui.digits, { fontSize: size, letterSpacing: -0.03 * size }]}>{p.speedText}</Text>
    <Text style={[styles.label, { fontSize: size > 20 ? 13 : 9 }]}>{p.unit}</Text>
  </View>;
  return <Modal transparent visible animationType={reduceMotion ? 'none' : 'fade'} onRequestClose={close}>
    <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', alignItems: 'center',
      paddingTop: Math.max(10, insets.top), paddingBottom: Math.max(10, insets.bottom), paddingHorizontal: 10 }}>
      <View style={[ui.card, { backgroundColor: theme.card, borderColor: theme.cardBorder,
        padding: 0, width: '100%', maxWidth: 420, maxHeight: '100%', overflow: 'hidden' }]}>
        <ScrollView bounces={false} showsVerticalScrollIndicator={false} contentContainerStyle={{ padding: 17, gap: 12 }}>
          <View style={[ui.row, { gap: 10 }]}>
            <IconBadge icon={IslandIcon} colors={badges.indigo} size={36} />
            <View style={{ gap: 5, flex: 1 }}>
              <Text accessibilityRole="header" style={{ color: theme.ink, fontSize: 21, fontWeight: '600' }}>实时活动预览</Text>
              <Text style={{ color: theme.textSecondary, fontSize: 12 }}>{rideSession ? liveActivityActive ? '骑行中 · 实时活动已开启' : '本次骑行' : '示例骑行'} · 预览不会改变车辆设置</Text>
            </View>
            <SpringPressable onPress={close} style={ui.round}>
              <Text style={{ fontSize: 16, color: theme.brand, fontWeight: '500' }}>完成</Text>
            </SpringPressable>
          </View>

          <Text style={caption}>灵动岛 · 紧凑</Text>
          <View style={[ui.between, styles.island, { alignSelf: 'center', width: '88%', height: 40, paddingHorizontal: 13 }]}>
            <View style={[ui.row, { gap: 4 }]}>{dot}<Text style={[styles.white, { fontSize: 11 }]}>{p.paused ? '暂停' : p.assistMode}</Text></View>
            {speed(15)}
          </View>

          <Text style={caption}>灵动岛 · 展开</Text>
          <View style={[styles.island, { padding: 19, gap: 13 }]}>
            <View style={ui.between}>
              <View style={{ gap: 4, flex: 1, paddingRight: 10 }}>
                <View style={[ui.row, { gap: 6 }]}>{dot}<Text style={styles.white}>{badge}</Text></View>
                <Text numberOfLines={1} style={styles.label}>{p.vehicleName}</Text>
              </View>
              <View style={{ gap: 4, alignItems: 'flex-end' }}>
                <View style={[ui.row, { gap: 5 }]}><BoltIcon color="#FFF" size={13} /><Text style={styles.white}>{metrics[3][1]}</Text></View>
                <View style={[ui.row, { gap: 5 }]}><MountainIcon color="#FFF" size={13} /><Text style={styles.white}>{metrics[2][1]}</Text></View>
              </View>
            </View>
            <View style={ui.between}>
              {speed(36)}
              <View style={{ gap: 3, alignItems: 'flex-end' }}>
                <Text style={[styles.white, ui.digits, { fontSize: 15 }]}>{metrics[0][1]}</Text>
                <Text style={[styles.label, ui.digits]}>{p.durationText}</Text>
              </View>
            </View>
          </View>

          <Text style={caption}>锁屏 · 横幅</Text>
          <View style={[ui.row, { backgroundColor: '#2C2C2E', borderRadius: 26, padding: 15, gap: 12 }]}>
            <View style={{ backgroundColor: accent, width: 4, borderRadius: 2, alignSelf: 'stretch' }} />
            <View style={{ flex: 1, gap: 5 }}>
              <View style={[ui.between, { gap: 6 }]}>
                <Text style={[styles.white, { flex: 1, fontSize: 14 }]} numberOfLines={1}>{p.vehicleName}</Text>
                <Text style={[styles.white, { fontSize: 12, paddingHorizontal: 10, paddingVertical: 5,
                  borderRadius: 14, overflow: 'hidden', backgroundColor: accent + '49' }]}>{badge}</Text>
              </View>
              {speed(39)}
              <View style={[ui.between, { gap: 5 }]}>
                {metrics.map(([name, value]) => <View key={name} style={{ gap: 3, flexShrink: 1 }}>
                  <Text style={[styles.label, { fontSize: 11 }]}>{name}</Text>
                  <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.white, ui.digits]}>{value}</Text>
                </View>)}
              </View>
            </View>
          </View>
          <View style={[ui.row, { gap: 6, marginTop: 8 }]}>
            {ASSIST_MODES.map(({ id, color, level }) => <SpringPressable key={id} onPress={() => setMode(id)}
              accessibilityLabel={'预览 ' + id} accessibilityState={{ selected: assistMode === id }}
              style={[ui.round, { flex: 1, borderRadius: 16, backgroundColor: assistMode === id ? theme.primary : theme.chipBg,
                borderBottomWidth: 3, borderBottomColor: color }]}>
              <Text style={[styles.white, { color: assistMode === id ? theme.onPrimary : theme.ink }]}>{id === 'OFF' ? id : level}</Text>
            </SpringPressable>)}
          </View>
          <SpringPressable onPress={() => setPaused(!p.paused)}
            style={[ui.row, { minHeight: 44, justifyContent: 'center', gap: 7 }]}>
            {p.paused ? <PlayIcon color={theme.ink} size={14} /> : <PauseIcon color={theme.ink} size={14} />}
            <Text style={{ color: theme.ink, fontWeight: '500', fontSize: 15 }}>{p.paused ? '预览骑行状态' : '预览暂停状态'}</Text>
          </SpringPressable>
        </ScrollView>
      </View>
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  white: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  label: { color: '#C7C7CC', fontSize: 12, fontWeight: '500' },
  caption: { fontSize: 13, fontWeight: '500', marginTop: 5 },
  island: { backgroundColor: '#000000', borderRadius: 32 },
});
