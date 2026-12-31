import { memo, useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { BikeIcon, ChevronRightIcon, CloudDownloadIcon, SlidersIcon, WifiIcon } from '../components/Icons';
import { Action, Label, Menu, scroll, Section } from '../components/Care';
import { OptionCard } from '../components/OptionCard';
import { iosFont } from '../components/Typography';
import { badges } from '../theme/tokens';
import { backHome, Header, Page, ui, useToast } from '../components/UI';
import { useBikeSettings, useEbike, type Preferences } from '../store/EbikeContext';
import { EbikeApiClient } from '../protocol/ebikeProtocol';

const modes = {
  lan: ['局域网直连', '同一 Wi-Fi 下低延迟直连', WifiIcon, badges.blue],
  cloud: ['公网云端', '外出远程同步状态', CloudDownloadIcon, badges.indigo],
  demo: ['离线体验模式', '无需硬件即可完整体验', BikeIcon, badges.mint],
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
  const [, , Icon, colors] = modes[mode];
  const tint = colors[1];
  return <View style={{ height: 172, alignItems: 'center', justifyContent: 'center' }}>
    {rings.map((motion, i) => <Animated.View key={i} style={[{
      position: 'absolute', width: 172, height: 172, borderRadius: 86, borderWidth: 1,
      borderColor: tint + '88', backgroundColor: tint + '22',
    }, motion]} />)}
    <View style={[ui.round, { width: 64, height: 64, borderRadius: 32, backgroundColor: theme.card,
      borderWidth: 1, borderColor: theme.cardBorder, boxShadow: '0 4px 14px rgba(0,0,0,0.07)' }]}>
      <Icon color={tint} size={26} />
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
        <View style={{ gap: 12 }}>
          {(['lan', 'cloud', 'demo'] as const).map(id => {
            const active = current === id;
            const open = choice === id;
            const url = id === 'lan' ? lan : cloud;
            const [title, subtitle, icon, colors] = modes[id];
            const linked = active && connected && url.trim() === api?.baseUrl;
            const editor = open && id !== 'demo' && <>
              <TextInput accessibilityLabel={title + '地址'} value={url} onChangeText={id === 'lan' ? setLan : setCloud}
                autoCapitalize="none" autoCorrect={false} editable={!locked} keyboardType="url"
                returnKeyType="done" onSubmitEditing={() => connect(id)}
                style={{ fontFamily: iosFont, flex: 1, minWidth: 0, color: theme.ink, padding: 10, minHeight: 46,
                  backgroundColor: theme.card, borderRadius: 16 }} />
              <Action tone="main" label={trying === id ? '连接中' : linked ? '已连接' : '连接'}
                disabled={locked || linked} onPress={() => connect(id)} />
            </>;
            return <OptionCard key={id} icon={icon} colors={colors} selected={open} disabled={locked} editor={editor}
              inactive={<ChevronRightIcon size={17} color={theme.textTertiary} />} onPress={() => {
                setChoice(id);
                if (id === 'demo') void connect(id);
              }}>
              <Label style={ui.rowTitle}>{title}</Label>
              <Label subtle style={{ fontSize: 13 }}>{subtitle}{active && !open && ' · 当前'}</Label>
            </OptionCard>;
          })}
          <Menu rows={[{ icon: SlidersIcon, colors: badges.charcoal, title: '高级连接设置', href: '/lab?tab=link' }]} />
        </View>
      </ScrollView>
    </Page>
  </KeyboardAvoidingView>;
}
