import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Label, scroll, Section, wrap } from '../components/Care';
import { Text } from '../components/Typography';
import { AlertTriangleIcon, BoltIcon, CheckCircleIcon, CpuIcon, IconBadge, ShieldCheckIcon, WifiIcon } from '../components/Icons';
import { Card, Header, Page, Primary, ui, useToast } from '../components/UI';
import { currentFaults, riderFault } from '../protocol/engineering';
import { modeForGearLevel, resolveGearCount } from '../protocol/ebikeProtocol';
import { useEbike } from '../store/EbikeContext';
import { accents, badges, modeFor } from '../theme/tokens';

export default function DiagnosticsScreen() {
  const bike = useEbike();
  const { theme, dark, reduceMotion, connected, api, fw, cal, limits, ctrl, prefs, faultLog, refreshDiagnostics } = bike;
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const toast = useToast();
  const faults = currentFaults(bike);
  const positive = dark ? '#62DDB1' : '#077A56';
  const colors = !connected ? badges.graphite : faults.length ? badges.red : badges.green;
  const Icon = !connected ? WifiIcon : faults.length ? AlertTriangleIcon : ShieldCheckIcon;
  const firmware = [fw?.variant, fw?.name].join(' ');
  const drive = !api ? '演示系统' : /sensorless/i.test(firmware) ? '无感静音驱动' :
    /hall/i.test(firmware) ? '霍尔伺服驱动' : '待识别';
  const gear = modeForGearLevel(ctrl?.gear, resolveGearCount(ctrl, limits, !!api));
  const link = { lan: '局域网直连', cloud: '云端互联', demo: '体验模式' }[prefs.connectionMode];
  const grid = [
    ['驱动类型', drive, CpuIcon, badges.indigo],
    ['当前档位', !gear || !connected ? '待同步' : ctrl?.owned_by_display ? '仪表接管 · L' + ctrl.gear :
      'L' + ctrl?.gear + ' · ' + modeFor(gear).title, BoltIcon, badges.orange],
    ['连接状态', connected ? link : '未连接', WifiIcon, badges.blue],
    ['系统保护', connected && limits?.snap && !faults.length ? '正常生效' : '待读取', ShieldCheckIcon, badges.green],
  ] as const;
  const chips = ['动力系统', '电池管理', '助力配置', '无线连接', faults.length + ' 条异常'];
  const ok = [!!ctrl && !faults.length, !!cal?.snap, !!limits?.snap, connected, !faults.length];
  async function refresh() {
    if (busy) return;
    setBusy(true);
    try {
      await refreshDiagnostics();
      setRevision(n => n + 1);
      toast('车辆状态已更新');
    } catch {
      toast('暂时无法完成检查，请稍后重试');
    } finally {
      setBusy(false);
    }
  }
  return <Page>
    <Header title="车辆健康诊断" />
    <ScrollView contentContainerStyle={scroll} showsVerticalScrollIndicator={false}>
      <Card style={{ marginTop: 8, alignItems: 'center', gap: 11, paddingVertical: 24 }}>
        <IconBadge icon={Icon} colors={colors} size={58} />
        <Label style={{ fontWeight: '600', fontSize: 21 }}>
          {!connected ? '车辆未连接' : faults.length ? '检测到异常' : busy ? '正在检查车辆' : '暂未发现异常'}
        </Label>
        <Label subtle style={{ lineHeight: 20, textAlign: 'center' }}>
          {!connected ? '请先连接车辆，再进行健康检查' : faults.length ? faults.map(riderFault).join(' · ') :
            api ? '根据车辆最近上报的状态显示' : '当前为体验模式'}
        </Label>
      </Card>
      <Section title="车辆状态" />
      <View style={wrap}>
        {grid.map(([k, v, icon, gradient]) => <Card key={k} style={{ flexBasis: '47%', flexGrow: 1, padding: 15, gap: 10 }}>
          <View style={[ui.row, { gap: 8 }]}>
            <IconBadge icon={icon} colors={gradient} size={28} />
            <Label subtle style={{ fontSize: 14, flexShrink: 1 }}>{k}</Label>
          </View>
          <Label style={{ ...ui.digits, fontSize: 16, fontWeight: '500' }}>{v}</Label>
        </Card>)}
      </View>
      <View style={[wrap, { marginTop: 15 }]}>
        {chips.map((label, i) => {
          const tint = i === 4 && faults.length ? accents.TURBO : ok[i] && connected ? positive : theme.textSecondary;
          return <Animated.View key={revision + label} entering={reduceMotion ? undefined : FadeInDown.delay(45 * i).duration(210)}
            style={[ui.row, { gap: 4, borderRadius: 16, padding: 8, backgroundColor: tint + '12' }]}>
            {ok[i] && connected && <CheckCircleIcon color={tint} size={13} />}
            <Text style={{ fontSize: 12, color: tint, fontWeight: '600' }}>{label}</Text>
          </Animated.View>;
        })}
      </View>
      <Section title="本次连接异常记录" />
      <Card><Label subtle style={{ lineHeight: 21 }}>{faultLog?.join('\n') || '暂无异常记录'}</Label></Card>
    </ScrollView>
    <Primary label={busy ? '正在检查车辆' : '开始健康检查'} loading={busy} disabled={!connected} onPress={refresh} />
  </Page>;
}
