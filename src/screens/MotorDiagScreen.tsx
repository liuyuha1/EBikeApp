import { ScrollView, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import {
  ActivityIcon, AlertTriangleIcon, BikeIcon, BoltIcon, CpuIcon, GearIcon, IconBadge,
  MountainIcon, RulerIcon, ThermometerIcon,
} from '../components/Icons';
import { badges } from '../theme/tokens';
import { Label, Metrics, scroll, Section } from '../components/Care';
import { Card, Header, Page, ui } from '../components/UI';
import { currentFaults } from '../protocol/engineering';
import { useEbike } from '../store/EbikeContext';
import { distanceIn } from '../store/ride';

function fmt(value: number | undefined | null, unit: string, decimals = 1) {
  return value == null || !Number.isFinite(value) ? '—' : value.toFixed(decimals) + ' ' + unit;
}

export default function MotorDiagScreen() {
  const bike = useEbike();
  const { theme, telemetry: t, samples, connected, diag, api, prefs, faultLog, ctrl } = bike;
  const soc = connected && t.vbus ? t.soc : null;
  const issues = currentFaults(bike);
  const synced = !api || !!samples || ctrl?.gear != null;
  const power = !api || (t.vbus && (samples?.ibus_est ?? ctrl?.ibus_a) != null) ? t.power : null;
  return <Page>
    <Header title="电机状态" />
    <ScrollView contentContainerStyle={scroll} showsVerticalScrollIndicator={false}>
      <Card style={{ ...ui.row, gap: 19, paddingVertical: 22, marginTop: 6 }}>
        <View style={{ width: 110, height: 110, alignItems: 'center', justifyContent: 'center' }}>
          <Svg width={110} height={110} style={{ position: 'absolute' }}>
            <Circle cx={55} cy={55} r={48} fill="none" stroke={theme.line} strokeWidth={8} />
            {!!soc && <Circle cx={55} cy={55} r={48} fill="none" stroke={theme.switchGreen} strokeWidth={8} strokeLinecap="round"
              strokeDasharray={[96 * Math.PI, 96 * Math.PI]} strokeDashoffset={96 * Math.PI * (1 - soc / 100)}
              transform="rotate(-90 55 55)" />}
          </Svg>
          <Label style={{ ...ui.digits, fontSize: 24 }}>{soc == null ? '—' : soc + '%'}</Label>
          <Label subtle style={{ fontSize: 11 }}>估测电量</Label>
        </View>
        <View style={{ flex: 1, gap: 7 }}>
          <IconBadge icon={BoltIcon} colors={badges.orange} />
          <Label style={ui.heading}>
            {!connected ? '车辆未连接' : issues.length ? '检测到异常' : synced ? '电机状态良好' : '等待车辆响应'}
          </Label>
          <Label subtle>{!connected ? '连接车辆后查看状态' : !api ? '体验模式' : synced ? '实时状态已同步' : '正在同步'}</Label>
        </View>
      </Card>
      <Section title="实时状态" />
      <Metrics rows={[
        ['控制器温度', fmt(t.temp, '°C'), CpuIcon, badges.indigo],
        ['电机绕组温度', fmt(connected ? diag?.temp_cu_c : null, '°C'), ThermometerIcon, badges.red],
        ['实时输出功率', fmt(connected ? power : null, 'W', 0), BoltIcon, badges.orange],
        ['骑行踏频', fmt(!api ? t.cadence : samples?.cadence, 'rpm', 0), ActivityIcon, badges.pink],
        ['估测坡度', fmt(!connected || diag?.grade_valid === false ? null : diag?.grade_pct, '%'), MountainIcon, badges.mint],
        ['负载扭矩', fmt(connected ? diag?.load_nm : null, 'Nm', 2), GearIcon, badges.graphite],
      ]} />
      <Section title="运行历史" />
      <Metrics rows={[
        ['累计里程', fmt(distanceIn(prefs.totalOdoKm, prefs.unit), prefs.unit), RulerIcon, badges.teal],
        ['历史骑行次数', prefs.rideHistory.length + ' 次', BikeIcon, badges.blue],
        ['本次连接异常', (faultLog?.length ?? 0) + ' 条', AlertTriangleIcon, badges.gold],
      ]} />
    </ScrollView>
  </Page>;
}
