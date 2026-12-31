import { useState } from 'react';
import { View } from 'react-native';
import { Action, Choices, Field, form, Label, Metrics, Toggle, useCommand, wrap } from '../../components/Care';
import { Card, ui, useToast } from '../../components/UI';
import { CONSUMER_RIDE_CHANNELS, type StreamRate } from '../../protocol/ebikeProtocol';
import { currentFaults } from '../../protocol/engineering';
import { useEbike } from '../../store/EbikeContext';

const rates: StreamRate[] = [100, 200, 500, 1000, 2000, 4000, 8000];
const number = (n?: number | null, digits = 2) => n == null || !Number.isFinite(n) ? '—' : n.toFixed(digits);
const flag = (v?: boolean | null) => v == null ? '—' : v ? '1' : '0';

function WheelSettings() {
  const { prefs, updatePrefs } = useEbike();
  const [wheel, setWheel] = useState(String(prefs.wheelCircMm));
  const [ratio, setRatio] = useState(String(prefs.motorGearRatio));
  const toast = useToast();
  function save() {
    if (!/^\d+$/.test(wheel) || !Number.isSafeInteger(+wheel) || +wheel <= 0 ||
        !/^\d+(\.\d+)?$/.test(ratio) || +ratio < 1 || !Number.isFinite(+ratio))
      return toast('请输入正整数轮周长，减速比至少为 1');
    updatePrefs({ wheelCircMm: +wheel, motorGearRatio: +ratio });
    toast('轮速估算参数已保存');
  }
  return <Card style={form}>
    <Label style={ui.heading}>轮径与减速比</Label>
    <Label subtle>轮速和 stat 均不可用时，按电机转速估算。请输入车轮滚动一圈的距离。</Label>
    <View style={[ui.row, { gap: 12 }]}>
      <Field label="轮周长 (mm)" value={wheel} change={setWheel} />
      <Field label="减速比" value={ratio} change={setRatio} />
    </View>
    <Action label="保存估算参数" onPress={save} />
  </Card>;
}

export default function LinkPanel() {
  const bike = useEbike();
  const { theme, api, controller, refreshController, markScopeChannelOverride, status, telemetry: t, samples,
    connected, ctrl, fw, diag, vch, probe, ringRef } = bike;
  const { busy, run, confirm } = useCommand();
  const toast = useToast();
  const blocked = busy || !connected || !!probe?.blockers?.length;
  const faults = currentFaults(bike);
  const values = [
    ['Vbus (V)', number(t.vbus || undefined)],
    ['Iq (A)', number(api ? samples?.iq : t.iq)],
    ['Ibus (A)', number(api ? samples?.ibus_est ?? ctrl?.ibus_a : t.power / t.vbus)],
    ['RPM', number(api ? samples?.rpm : t.speed * 94, 0)],
    ['帧率 (Hz)', number(t.hz || status?.ws_hz, 0)],
    ['定子电阻 (mΩ)', number(diag?.rs_mOhm ?? diag?.rs_mohm, 1)],
  ];
  return <>
    <Card style={{ ...form, gap: 14 }}>
      <Label style={ui.heading}>实时链路</Label>
      <View style={wrap}>{values.map(([label, value]) =>
        <View key={label} style={{ flexBasis: '30%', flexGrow: 1, borderRadius: 13, gap: 6, padding: 10, backgroundColor: theme.chipBg }}>
          <Label subtle>{label}</Label>
          <Label style={{ ...ui.digits, fontSize: 17 }}>{value}</Label>
        </View>)}</View>
      <Label>{fw?.name || '未识别固件'} · UART {fw?.uart || '—'}</Label>
      <Label subtle>通道 {vch?.channels.join(' / ') ?? '—'}</Label>
      <Action label="一键识别固件" disabled={blocked || !api} onPress={() => api && void run(api.fwDetect)} />
      <Action label="切换至骑行通道" disabled={blocked || !vch?.supported} onPress={() => void run(async () => {
        await controller.vchSet(CONSUMER_RIDE_CHANNELS);
        markScopeChannelOverride(false);
        if (!api) ringRef.current.clear();
        toast('骑行通道已请求');
      })} />
    </Card>
    <View style={ui.between}>
      <Label style={ui.heading}>控制器 stat</Label>
      <Action tone="link" label="刷新 stat" disabled={blocked} onPress={() => void run(async () => {
        await refreshController();
        toast('控制器状态已刷新');
      })} />
    </View>
    <Metrics rows={[
      ['boot / li2 / moe', [ctrl?.boot ?? '—', flag(ctrl?.owned_by_display), flag(ctrl?.moe)].join(' / ')],
      ['drive / gear / light', [ctrl?.drive ?? '—', ctrl?.gear ?? '—', flag(ctrl?.light)].join(' / ')],
      ['车速 (km/h)', number(api ? ctrl?.kmh : t.speed, 1)],
      ['fault', ctrl?.fault_hex ?? '—'],
      ['响应', ctrl?.message || ctrl?.stage || '—'],
    ]} />
    {!!faults.length && <Card><Label>{faults.join('\n')}</Label></Card>}
    <Card style={form}>
      <Label style={ui.heading}>服务器</Label>
      {api && status ? <>
        <Toggle label="车端接入开关" value={status.esp_accept_enabled} change={v => void run(() => api.serverAccept(v))} />
        <Label>流速率 · {status.ws_hz} Hz</Label>
        <Choices options={rates} value={status.target_hz as StreamRate} disabled={busy}
          change={hz => void run(() => api.streamRate(hz))} display={hz => hz + ' Hz'} />
        <Label subtle>{status.esp_addr ?? '车端离线'} · {status.web_clients} 个客户端 · 已接收 {status.total_frames} 帧</Label>
      </> : <Label subtle>{api ? '等待服务器连接' : '演示模式下车端接入开关与流速率不可用'}</Label>}
    </Card>
    <Action label={diag?.rs_probing ? '测量中…' : '测冷态电阻 (rprobe)'} disabled={blocked || diag?.rs_probing}
      onPress={() => confirm('测量冷态电阻', async () => {
        if (api) await api.diagRprobe();
        toast(api ? '已发送测量请求' : '模拟测量 · 127 mΩ');
      })} />
    <WheelSettings />
  </>;
}
