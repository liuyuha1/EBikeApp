import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { ActivityIcon, BoltIcon, CheckCircleIcon, FlameIcon, LeafIcon, PowerIcon, WaveIcon } from '../components/Icons';
import { backHome, Header, Page, Primary, ui } from '../components/UI';
import { useBikeSettings } from '../store/EbikeContext';
import { ASSIST_MODES } from '../theme/tokens';

const icons = { OFF: PowerIcon, ECO: LeafIcon, NORM: ActivityIcon, SPORT: BoltIcon, TURBO: FlameIcon, SMART: WaveIcon };

export default function AssistModeScreen() {
  const { prefs, theme, updatePrefs, dark } = useBikeSettings();
  const [selected, select] = useState(prefs.assistMode);
  const blue = dark ? '#99CBFF' : theme.brand;
  return (
    <Page>
      <Header title="助力模式" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 11, paddingVertical: 8 }}>
        {ASSIST_MODES.map(({ id, title, subtitle, level, color }) => {
          const Icon = icons[id];
          const active = id === selected;
          return (
            <Pressable accessibilityRole="radio" accessibilityState={{ checked: active }} key={id}
              onPress={() => { select(id); void Haptics.selectionAsync().catch(() => undefined); }}
              style={[ui.card, ui.row, { paddingVertical: 15, paddingHorizontal: 13, gap: 12,
                borderWidth: 2, borderColor: active ? theme.brand : 'transparent',
                backgroundColor: active ? theme.brandSoft : theme.card }]}>
              <View style={[ui.round, { backgroundColor: color + '1A' }]}><Icon color={color} /></View>
              <View style={{ flex: 1, gap: 5 }}>
                <View style={[ui.row, { gap: 7 }]}>
                  <Text style={[ui.heading, { color: theme.ink }]}>{id}</Text>
                  <Text style={{ color, fontSize: 13, fontWeight: '700' }}>{level}</Text>
                </View>
                <Text style={{ color: theme.textSecondary, fontSize: 12 }}>{title} · {subtitle}</Text>
              </View>
              {active && <View style={{ alignItems: 'center', gap: 6 }}>
                <CheckCircleIcon size={21} color={blue} />
                <Text style={{ backgroundColor: theme.brand, color: 'white', borderRadius: 10, paddingHorizontal: 8,
                  paddingVertical: 3, overflow: 'hidden', fontSize: 10, fontWeight: '600' }}>当前档位</Text>
              </View>}
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={{ paddingVertical: 8 }}>
        <Primary label="确认并返回" onPress={() => { updatePrefs({ assistMode: selected }); backHome(); }} />
      </View>
    </Page>
  );
}
