import { router, useLocalSearchParams } from 'expo-router';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { modes, scroll } from '../components/Care';
import { Header, Page, SpringPressable, ui } from '../components/UI';
import OscilloscopeSkia from '../components/OscilloscopeSkia';
import { useEbike } from '../store/EbikeContext';
import LinkPanel from './lab/LinkPanel';
import LimitsPanel from './lab/LimitsPanel';
import { CalibrationPanel, ProbePanel } from './lab/Calibration';
import ParamPanel from './lab/ParamPanel';
import OtaPanel from './lab/OtaPanel';

const tabs = [
  ['link', '链路', LinkPanel], ['scope', '波形', OscilloscopeSkia], ['limits', '档位', LimitsPanel],
  ['cal', '校准', CalibrationPanel], ['probe', '探底', ProbePanel], ['paramid', '辨识', ParamPanel], ['ota', 'OTA', OtaPanel],
] as const;

export default function LabScreen() {
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const [active, , Panel] = tabs.find(([key]) => key === tab) ?? tabs[0];
  const { theme, prefs, connected, api } = useEbike();
  return <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <Page>
      <Header title="开发者选项" right={<SpringPressable onPress={() => router.push('/connect')}
        style={[ui.row, { minHeight: 44, paddingHorizontal: 9, gap: 6 }]}>
        <View style={{ height: 7, width: 7, borderRadius: 4, backgroundColor: connected ? '#16A36E' : '#D98218' }} />
        <Text style={{ color: theme.ink, fontWeight: '600', fontSize: 12 }}>
          {modes[prefs.connectionMode]}{!connected && ' · 离线'}
        </Text>
      </SpringPressable>} />
      <View style={{ marginBottom: 12 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 5, padding: 4, backgroundColor: theme.card, borderRadius: 26, flexGrow: 1 }}>
          {tabs.map(([key, title]) => <SpringPressable haptic accessibilityRole="tab"
            accessibilityState={{ selected: key === active }} key={key}
            style={{ minHeight: 44, minWidth: 60, flexGrow: 1, paddingHorizontal: 13, justifyContent: 'center',
              borderRadius: 22, backgroundColor: key === active ? theme.brand : 'transparent' }}
            onPress={() => router.setParams({ tab: key })}>
            <Text style={{ textAlign: 'center', fontWeight: '700', color: key === active ? 'white' : theme.textSecondary }}>{title}</Text>
          </SpringPressable>)}
        </ScrollView>
      </View>
      <ScrollView key={active + (api?.baseUrl ?? 'demo')} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false} contentContainerStyle={{ ...scroll, gap: 12, paddingTop: 4 }}>
        <Panel />
      </ScrollView>
    </Page>
  </KeyboardAvoidingView>;
}
