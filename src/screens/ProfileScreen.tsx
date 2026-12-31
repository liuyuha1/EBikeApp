import { useRef, useState, type ComponentRef } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { ActivityIcon, BikeIcon, GearIcon, MapPinIcon, MountainIcon, PencilIcon, PlayIcon, ShieldCheckIcon, SlidersIcon, SunIcon, WifiIcon, WindIcon } from '../components/Icons';
import { DynamicIslandPreview } from '../components/DynamicIslandPreview';
import { Menu, scroll, Section } from '../components/Care';
import { Card, Header, Page, SpringPressable, ui } from '../components/UI';
import { useBikeSettings, type Preferences } from '../store/EbikeContext';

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
      <Card style={[ui.row, { gap: 14, paddingVertical: 16, paddingRight: 10 }]}>
        <View style={[ui.round, { width: 56, height: 56, borderRadius: 18, backgroundColor: theme.brandSoft }]}>
          <BikeIcon color={theme.brand} size={29} />
        </View>
        <View style={{ flex: 1, paddingBottom: 5 }}>
          <TextInput ref={input} value={name ?? prefs.vehicleName} onChangeText={setName} maxLength={32} selectTextOnFocus
            accessibilityLabel="车辆名称" returnKeyType="done" onBlur={() => {
              const vehicleName = name?.trim();
              setName(undefined);
              if (vehicleName && vehicleName !== prefs.vehicleName) updatePrefs({ vehicleName });
            }} style={{ color: theme.ink, padding: 0, minHeight: 44, fontSize: 20, fontWeight: '800' }} />
          <Text style={{ color: theme.textSecondary, fontSize: 12 }}>轻触名称即可编辑</Text>
        </View>
        <SpringPressable accessibilityLabel="编辑车辆名称" onPress={() => input.current?.focus()} style={ui.round}>
          <PencilIcon color={theme.textSecondary} size={18} />
        </SpringPressable>
      </Card>
      <Section title="车辆与显示" />
      <Menu rows={[
        { icon: WifiIcon, title: '连接与车辆', href: '/connect' },
        { icon: ShieldCheckIcon, title: '车辆健康诊断', href: '/diagnostics' },
        { icon: SlidersIcon, title: '里程单位', value: prefs.unit === 'km' ? '公制 km' : '英制 mi',
          tap: () => updatePrefs({ unit: prefs.unit === 'km' ? 'mi' : 'km' }) },
        { icon: SunIcon, title: '骑行时屏幕常亮', ...toggle('keepAwake') },
        { icon: MapPinIcon, title: 'GPS 轨迹与海拔记录', subtitle: '实车骑行时使用定位', ...toggle('gpsEnabled') },
        { icon: ActivityIcon, title: '灵动岛与锁屏实时活动', subtitle: '预览效果', tap: () => { input.current?.blur(); setPreview(true); },
          ...toggle('liveActivityEnabled') },
      ]} />
      <Section title="外观与动效" />
      <Menu rows={[
        { icon: GearIcon, title: '外观主题', value: ['跟随系统', '浅色', '深色'][idx],
          tap: () => updatePrefs({ themeMode: themes[(idx + 1) % 3] }) },
        { icon: WindIcon, title: '风阻流线', ...toggle('airflowEnabled') },
        { icon: MountainIcon, title: '山景随档位切换', ...toggle('sceneryEnabled') },
        { icon: ActivityIcon, title: '减弱动效', ...toggle('reducedMotion') },
        { icon: PlayIcon, title: '重播启动动画', href: '/' },
      ]} />
      <Text style={{ color: theme.textSecondary, textAlign: 'center', paddingVertical: 24, fontSize: 12 }}>
        Motinova Companion · v1.1
      </Text>
    </ScrollView>
    {preview && <DynamicIslandPreview close={() => setPreview(false)} />}
  </Page>;
}
