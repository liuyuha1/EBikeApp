import { memo, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import {
  AppearanceIcon, BikeIcon, ChevronRightIcon, IslandIcon, MotionIcon, MountainIcon, MotinovaBadgeM,
  NavigationIcon, PlayIcon, RulerIcon, ShieldCheckIcon, SunIcon, WindIcon,
} from '../components/Icons';
import { iosFont, Text } from '../components/Typography';
import { badges } from '../theme/tokens';
import { DynamicIslandPreview } from '../components/DynamicIslandPreview';
import { Menu, scroll } from '../components/Care';
import { Card, Header, Page, SpringPressable, ui } from '../components/UI';
import { useBikeSettings, useEbike, type Preferences } from '../store/EbikeContext';

const ConnectionCard = memo(function ConnectionCard({ status }: { status: string }) {
  return <Menu rows={[{ icon: BikeIcon, colors: badges.blue, title: '连接与车辆', value: status, href: '/connect' }]} />;
});

function VehicleConnection() {
  const { connected, prefs } = useEbike();
  return <ConnectionCard status={prefs.connectionMode === 'demo' ? '体验模式' : connected ? '已连接' : '未连接'} />;
}

const themes = ['system', 'light', 'dark'] as const;
export default function ProfileScreen() {
  const { theme, prefs, updatePrefs } = useBikeSettings();
  const [name, setName] = useState<string>();
  const [preview, setPreview] = useState(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const idx = themes.indexOf(prefs.themeMode);
  const toggle = (key: keyof Pick<Preferences, 'airflowEnabled' | 'sceneryEnabled' | 'reducedMotion' | 'keepAwake' | 'gpsEnabled' | 'liveActivityEnabled'>) =>
    ({ toggle: prefs[key], change: (v: boolean) => updatePrefs({ [key]: v }) });
  return <Page tab>
    <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
      contentContainerStyle={scroll}>
      <Header title="我的" back={false} />
      <View style={{ gap: 17 }}>
        <Card style={[ui.row, { gap: 14, padding: 16, paddingRight: 4 }]}>
          <LinearGradient colors={badges.charcoal} style={[ui.round, { width: 60, height: 60, borderRadius: 30 }]}>
            <MotinovaBadgeM color="white" size={29} />
          </LinearGradient>
          <View style={{ flex: 1, paddingBottom: 5 }}>
            <TextInput ref={input} value={name ?? prefs.vehicleName} onChangeText={setName} maxLength={32} selectTextOnFocus
              accessibilityLabel="车辆名称" returnKeyType="done" onBlur={() => {
                const vehicleName = name?.trim();
                setName(undefined);
                if (vehicleName && vehicleName !== prefs.vehicleName) updatePrefs({ vehicleName });
              }} style={{ fontFamily: iosFont, color: theme.ink, padding: 0, minHeight: 38, fontSize: 21, fontWeight: '600' }} />
            <Text style={{ color: theme.textSecondary, fontSize: 13 }}>轻触名称即可编辑</Text>
          </View>
          <SpringPressable accessibilityLabel="编辑车辆名称" onPress={() => input.current?.focus()} style={ui.round}>
            <ChevronRightIcon color={theme.textTertiary} size={18} strokeWidth={2.6} />
          </SpringPressable>
        </Card>
        <VehicleConnection />
        <Menu rows={[
          { icon: ShieldCheckIcon, colors: badges.green, title: '车辆健康诊断', href: '/diagnostics' },
          { icon: RulerIcon, colors: badges.graphite, title: '里程单位', value: prefs.unit === 'km' ? '公制 km' : '英制 mi',
            tap: () => updatePrefs({ unit: prefs.unit === 'km' ? 'mi' : 'km' }) },
          { icon: SunIcon, colors: badges.gold, title: '骑行时屏幕常亮', ...toggle('keepAwake') },
          { icon: NavigationIcon, colors: badges.teal, title: 'GPS 轨迹与海拔记录', ...toggle('gpsEnabled') },
          { icon: IslandIcon, colors: badges.indigo, title: '灵动岛与锁屏实时活动', subtitle: '预览效果',
            tap: () => { input.current?.blur(); setPreview(true); }, ...toggle('liveActivityEnabled') },
        ]} />
        <Menu rows={[
          { icon: AppearanceIcon, colors: badges.gold, title: '外观主题', value: ['跟随系统', '浅色', '深色'][idx],
            tap: () => updatePrefs({ themeMode: themes[(idx + 1) % 3] }) },
          { icon: WindIcon, colors: badges.sky, title: '风阻流线', ...toggle('airflowEnabled') },
          { icon: MountainIcon, colors: badges.mint, title: '山景随档位切换', ...toggle('sceneryEnabled') },
          { icon: MotionIcon, colors: badges.graphite, title: '减弱动效', ...toggle('reducedMotion') },
          { icon: PlayIcon, colors: badges.pink, title: '重播启动动画', href: '/' },
        ]} />
      </View>
      <Text style={{ color: theme.textSecondary, textAlign: 'center', paddingVertical: 24, fontSize: 12 }}>
        Motinova Companion · v1.1
      </Text>
    </ScrollView>
    {preview && <DynamicIslandPreview close={() => setPreview(false)} />}
  </Page>;
}
