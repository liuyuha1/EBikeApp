import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { ActivityIcon, BoltIcon, CheckCircleIcon, FlameIcon, LeafIcon, PowerIcon, SignalBars, WaveIcon } from '../components/Icons';
import { backHome, Header, Page, Primary, SpringPressable, ui, useToast } from '../components/UI';
import { useEbike } from '../store/EbikeContext';
import { ASSIST_MODES, type AssistMode } from '../theme/tokens';

const icons = { OFF: PowerIcon, ECO: LeafIcon, NORM: ActivityIcon, SPORT: BoltIcon, TURBO: FlameIcon, SMART: WaveIcon };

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
  const count = api && limits?.snap?.gears === 3 ? 3 : 5;
  const options = ASSIST_MODES.slice(0, count + 1);
  const choice = selection ?? prefs.assistMode;
  const selected = options.some(m => m.id === choice) ? choice : 'SPORT';
  const blue = dark ? '#99CBFF' : theme.brand;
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
        根据路况选择助力档位，确认后即时同步至车辆控制器。{count === 3 && '当前为 3 档配置。'}
      </Text>
      {ctrl?.owned_by_display && <View style={{ padding: 15, backgroundColor: dark ? '#3A2B19' : '#FFF3D9', borderRadius: 16 }}>
        <Text style={{ fontSize: 14, lineHeight: 22, color: dark ? '#FFCF80' : '#844308' }}>
          检测到实体仪表在线，当前档位由仪表控制{ctrl.gear != null && '（实车 L' + ctrl.gear + '）'}。断开仪表后可由 App 直接切换。
        </Text>
      </View>}
      {options.map(({ id, title, subtitle, level, color, bars }) => {
        const Icon = icons[id];
        const active = id === selected;
        return <SpringPressable key={id} haptic disabled={busy} accessibilityRole="radio" accessibilityState={{ checked: active }}
          onPress={() => select(id)} style={[ui.card, ui.row, {
            minHeight: 80, paddingVertical: 14, paddingHorizontal: 13, gap: 12, borderWidth: 1.5,
            borderColor: active ? theme.brand : theme.cardBorder, backgroundColor: active ? theme.brandSoft : theme.card,
          }]}>
          <View style={[ui.round, { backgroundColor: color + '1C' }]}><Icon color={color} size={22} /></View>
          <View style={{ flex: 1, gap: 6 }}>
            <View style={[ui.row, { gap: 7, flexWrap: 'wrap' }]}>
              <Text style={[ui.heading, { color: theme.ink }]}>{id}</Text>
              <Text style={{ color: theme.textSecondary, fontSize: 13, fontWeight: '600' }}>{title} · {level}</Text>
            </View>
            <Text style={{ color: theme.textSecondary, fontSize: 13 }}>{subtitle}</Text>
          </View>
          <View style={{ width: 24, alignItems: 'center' }}>
            {active ? <CheckCircleIcon size={22} color={blue} /> : <SignalBars level={bars} color={color} />}
          </View>
        </SpringPressable>;
      })}
    </ScrollView>
    <View style={{ paddingVertical: 8 }}>
      <Primary label="确认并应用档位" loading={busy} onPress={apply} />
    </View>
  </Page>;
}
