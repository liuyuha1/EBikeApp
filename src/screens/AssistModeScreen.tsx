import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { ActivityIcon, BoltIcon, FlameIcon, LeafIcon, PowerIcon, SignalBars, SparklesIcon } from '../components/Icons';
import { OptionCard } from '../components/OptionCard';
import { Text } from '../components/Typography';
import { backHome, Header, Page, Primary, ui, useToast } from '../components/UI';
import { resolveGearCount } from '../protocol/ebikeProtocol';
import { useEbike } from '../store/EbikeContext';
import { assistBadges, ASSIST_MODES, type AssistMode } from '../theme/tokens';

const icons = { OFF: PowerIcon, ECO: LeafIcon, NORM: ActivityIcon, SPORT: BoltIcon, TURBO: FlameIcon, SMART: SparklesIcon };

export default function AssistModeScreen() {
  const { prefs, theme, api, limits, ctrl, dark, applyAssistMode } = useEbike();
  const [selection, select] = useState<AssistMode>();
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const focused = useRef(false);
  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => { focused.current = false; };
  }, []));
  const count = resolveGearCount(ctrl, limits, !!api);
  const options = ASSIST_MODES.slice(0, count + 1);
  const choice = selection ?? prefs.assistMode;
  const selected = options.some(m => m.id === choice) ? choice : 'SPORT';
  async function apply() {
    setBusy(true);
    const result = await applyAssistMode(selected);
    setBusy(false);
    if (!focused.current) return;
    toast(result.message);
    if (result.ok) backHome();
    else select(undefined);
  }
  return <Page>
    <Header title="助力档位" />
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 11, paddingVertical: 10 }}>
      <Text style={{ color: theme.textSecondary, fontSize: 14, lineHeight: 22, paddingHorizontal: 3, marginBottom: 6 }}>
        当前为 {count} 档配置（0–{count} 档）
        {ctrl?.display_online && !ctrl.owned_by_display && '\n与实体码表共存：最后一次操作生效'}
      </Text>
      {ctrl?.owned_by_display && <View style={{ padding: 15, backgroundColor: dark ? '#3A2B19' : '#FFF3D9', borderRadius: 16 }}>
        <Text style={{ fontSize: 14, lineHeight: 22, color: dark ? '#FFCF80' : '#844308' }}>
          检测到实体仪表在线，当前档位由仪表控制{ctrl.gear != null && '（实车 L' + ctrl.gear + '）'}。断开仪表后可由 App 直接切换。
        </Text>
      </View>}
      {options.map(({ id, title, subtitle, level, color, bars }) =>
        <OptionCard key={id} radio selected={id === selected} disabled={busy} onPress={() => select(id)}
          icon={icons[id]} colors={assistBadges[id]} inactive={<SignalBars level={bars} color={color} />}>
          <View style={[ui.row, { gap: 7, flexWrap: 'wrap' }]}>
            <Text style={[ui.rowTitle, { fontWeight: '500', color: theme.ink }]}>{id}</Text>
            <Text style={{ color: theme.textSecondary, fontSize: 13 }}>{title} · {level}</Text>
          </View>
          <Text style={{ color: theme.textSecondary, fontSize: 13 }}>{subtitle}</Text>
        </OptionCard>
      )}
    </ScrollView>
    <View style={{ paddingVertical: 8 }}>
      <Primary label="确认并应用档位" loading={busy} onPress={apply} />
    </View>
  </Page>;
}
