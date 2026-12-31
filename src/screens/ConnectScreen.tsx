import { router } from 'expo-router';
import { memo, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { BikeIcon, CheckCircleIcon, ChevronRightIcon, CloudDownloadIcon, WifiIcon } from '../components/Icons';
import { Action, Label, scroll, Section } from '../components/Care';
import { backHome, Card, Header, Page, SpringPressable, ui, useToast } from '../components/UI';
import { useBikeSettings, useEbike, type Preferences } from '../store/EbikeContext';
import { EbikeApiClient } from '../protocol/ebikeProtocol';

const modes = {
  lan: ['局域网直连', '同一 Wi-Fi 下低延迟直连', WifiIcon],
  cloud: ['公网云端', '外出远程同步状态', CloudDownloadIcon],
  demo: ['离线体验模式', '无需硬件即可完整体验', BikeIcon],
} as const;
type Mode = Preferences['connectionMode'];

const Radar = memo(function Radar({ mode }: { mode: Mode }) {
  const { theme, reduceMotion } = useBikeSettings();
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(reduceMotion ? 0.2 : withRepeat(withTiming(1, { duration: 2800, easing: Easing.linear }), -1));
    return () => cancelAnimation(progress);
  }, [progress, reduceMotion]);
  function usePulse(i: number) {
    return useAnimatedStyle(() => {
      const p = (progress.value + i / 3) % 1;
      return { opacity: (1 - p) ** 1.5, transform: [{ scale: 0.37 + p * 0.63 }] };
    });
  }
  const rings = [usePulse(0), usePulse(1), usePulse(2)];
  const Icon = modes[mode][2];
  return <View style={{ height: 172, alignItems: 'center', justifyContent: 'center' }}>
    {rings.map((motion, i) => <Animated.View key={i} style={[{
      position: 'absolute', width: 172, height: 172, borderRadius: 86, borderWidth: 1,
      borderColor: theme.brand + '88', backgroundColor: theme.brand + '22',
    }, motion]} />)}
    <View style={[ui.round, { width: 64, height: 64, borderRadius: 32, backgroundColor: theme.card,
      borderWidth: 1, borderColor: theme.cardBorder, boxShadow: '0 5px 15px #3474B626' }]}>
      <Icon color={theme.brand} size={26} />
    </View>
  </View>;
});

export default function ConnectScreen() {
  const { theme, prefs, updatePrefs, api, rideSession, connected } = useEbike();
  const [lan, setLan] = useState(prefs.lanUrl);
  const [cloud, setCloud] = useState(prefs.cloudUrl);
  const [trying, setTrying] = useState<Mode>();
  const [choice, setChoice] = useState<Mode>(prefs.connectionMode);
  const toast = useToast();
  const current = prefs.connectionMode;
  const locked = !!rideSession || !!trying;
  async function connect(id: Mode) {
    if (locked) return;
    if (id === 'demo') {
      updatePrefs({ connectionMode: id });
      return;
    }
    const url = (id === 'lan' ? lan : cloud).trim().replace(/\/+$/, '');
    if (!/^https?:\/\/[^\s/?#@]+$/i.test(url)) return toast('请填写完整的车辆连接地址');
    setTrying(id);
    try {
      const server = await new EbikeApiClient(url).status();
      if (typeof server.esp_connected !== 'boolean') throw new Error();
      updatePrefs({ connectionMode: id, ...(id === 'lan' ? { lanUrl: url } : { cloudUrl: url }) });
      toast(server.esp_connected ? '车辆已连接' : '暂时找不到车辆，请检查车辆电源');
    } catch {
      toast('连接失败，请检查网络和车辆地址');
    } finally {
      setTrying(undefined);
    }
  }

  return <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <Page>
      <Header title="连接与车辆" right={<Action tone="link" label="完成" disabled={!!trying} onPress={backHome} />} />
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={scroll}
        showsVerticalScrollIndicator={false}>
        <Radar mode={trying ?? current} />
        <Label style={{ textAlign: 'center', fontSize: 16 }}>
          {modes[trying ?? current][0]}{trying ? ' · 连接中…' : api ? connected ? ' · 已连接' : ' · 未连接' : ''}
        </Label>
        <Section title={rideSession ? '结束骑行后可切换连接' : '选择连接方式'} />
        {(['lan', 'cloud', 'demo'] as const).map(id => {
          const active = current === id;
          const open = choice === id;
          const url = id === 'lan' ? lan : cloud;
          const [title, subtitle, Icon] = modes[id];
          const linked = active && connected && url.trim() === api?.baseUrl;
          return <Card key={id} style={{ marginBottom: 12, padding: 15, gap: 15,
            borderColor: open ? theme.brand : theme.cardBorder, backgroundColor: open ? theme.brandSoft : theme.card }}>
            <SpringPressable haptic disabled={locked} accessibilityState={{ selected: active, expanded: open }}
              style={[ui.row, { gap: 12, minHeight: 52 }]} onPress={() => {
                setChoice(id);
                if (id === 'demo') void connect(id);
              }}>
              <View style={[ui.round, { borderRadius: 15, backgroundColor: open ? theme.card : theme.chipBg }]}>
                <Icon color={open ? theme.brand : theme.textSecondary} size={21} />
              </View>
              <View style={{ flex: 1, gap: 5 }}>
                <Label style={{ fontSize: 16, fontWeight: '700' }}>{title}</Label>
                <Label subtle>{subtitle}</Label>
              </View>
              {active ? <CheckCircleIcon color={theme.brand} size={20} /> : <ChevronRightIcon size={17} color={theme.textTertiary} />}
            </SpringPressable>
            {open && id !== 'demo' && <View style={[ui.row, { gap: 8 }]}>
              <TextInput accessibilityLabel={title + '地址'} value={url} onChangeText={id === 'lan' ? setLan : setCloud}
                autoCapitalize="none" autoCorrect={false} editable={!locked} keyboardType="url"
                returnKeyType="done" onSubmitEditing={() => connect(id)}
                style={{ flex: 1, color: theme.ink, padding: 10, minHeight: 46, backgroundColor: theme.card, borderRadius: 12 }} />
              <Action tone="main" label={trying === id ? '连接中' : linked ? '已连接' : '连接'}
                disabled={locked || linked} onPress={() => connect(id)} />
            </View>}
          </Card>;
        })}
        <SpringPressable onPress={() => router.push('/lab?tab=link')} style={[ui.between, { minHeight: 48, paddingHorizontal: 8 }]}>
          <Label subtle style={{ fontSize: 14 }}>高级连接设置</Label>
          <ChevronRightIcon color={theme.textTertiary} size={16} />
        </SpringPressable>
      </ScrollView>
    </Page>
  </KeyboardAvoidingView>;
}
