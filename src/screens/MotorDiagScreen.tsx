import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Action, Label, Metrics, scroll, Section, useCommand, wrap } from '../components/Care';
import { Card, Header, Page, ui } from '../components/UI';
import { currentFaults } from '../protocol/engineering';
import { estimateBatterySoc } from '../protocol/ebikeProtocol';
import { useEbike } from '../store/EbikeContext';
import { distanceIn } from '../store/ride';

function fmt(value:number | undefined | null, unit:string, decimals=1) {
  return value == null || !Number.isFinite(value) ? '—' : value.toFixed(decimals) + ' ' + unit;
}

export default function MotorDiagScreen() {
  const bike = useEbike();
  const {theme,telemetry:t,samples,connected,diag,api,prefs,faultLog,cal} = bike;
  const {confirm,busy} = useCommand();
  const [notice,setNotice] = useState('');
  const demo = !api;
  const v = demo ? t.vbus : samples?.vbus ?? cal?.snap?.vbus_v;
  const soc = v ? estimateBatterySoc(v) : null;
  const ibus = demo ? t.power / t.vbus : samples?.ibus_est;
  const issues = currentFaults(bike);
  const msg = diag?.rs_probing ? '正在测量冷态电阻…' : demo ? '模拟电机参数与运行历史' :
    !connected ? '请连接车辆' : samples ? t.hz.toFixed(0)+' Hz · 实时数据' : '等待实时采样…';
  return <Page>
    <Header title="电机诊断" />
    <ScrollView contentContainerStyle={scroll} showsVerticalScrollIndicator={false}>
      <Card style={{...ui.row,gap:17,paddingVertical:21,marginTop:6}}>
        <View style={{width:104,height:104,alignItems:'center',justifyContent:'center'}}>
          <Svg width={104} height={104} style={{position:'absolute'}}>
            <Circle cx={52} cy={52} r={44} fill="none" stroke={theme.line} strokeWidth={9} />
            <Circle cx={52} cy={52} r={44} fill="none" stroke={theme.brand} strokeWidth={9} strokeLinecap="round"
              strokeDasharray={[88*Math.PI,88*Math.PI]} strokeDashoffset={88*Math.PI*(1-(soc ?? 0)/100)} rotation={-90} origin="52,52" />
          </Svg>
          <Label style={{...ui.digits,fontSize:21}}>{soc == null ? '—' : soc+'%'}</Label>
          <Label subtle style={{fontSize:10}}>估测电量</Label>
        </View>
        <View style={{flex:1,gap:6}}>
          <Label style={ui.heading}>{demo?'离线演示':!connected?'车辆未连接':issues.length?'诊断异常':samples?'电机状态正常':'等待读取'}</Label>
          <Label subtle>{msg}</Label>
        </View>
      </Card>
      <Section title="实时参数" />
      <Metrics rows={[
        ['控制器温度',fmt(demo?t.temp:samples?.temp_c,'°C')],
        ['绕组铜温',fmt(diag?.temp_cu_c,'°C')],
        ['母线电压 Vbus',fmt(v,'V',2)],
        ['Q轴相电流 Iq',fmt(demo?t.iq:samples?.iq,'A',2)],
        ['估测母线电流 Ibus',fmt(ibus,'A',2)],
        ['输出功率',fmt(v != null && ibus != null ? v*ibus : undefined,'W',0)],
        ['电机转速',fmt(demo?t.speed*94:samples?.rpm,'RPM',0)],
        ['踏频',fmt(demo?t.cadence:samples?.cadence,'rpm',0)],
        ['估测坡度',fmt(diag?.grade_valid===false ? undefined : diag?.grade_pct,'%')],
        ['负载扭矩',fmt(diag?.load_nm,'Nm',2)],
        ['定子电阻',fmt(diag?.rs_mOhm ?? diag?.rs_mohm,'mΩ',0)],
      ]} />
      <View style={[wrap,{marginTop:12}]}>
        <Action grow label="测冷态电阻 (rprobe)" disabled={busy || !connected || diag?.rs_probing} onPress={()=>
          confirm('测量冷态电阻',async ()=>{
            if (api) await api.diagRprobe();
            setNotice(api?'测量请求已发送，等待车端回报':'模拟测量 · 127 mΩ');
          })} />
        <Action grow tone="main" label="打开 8kHz 实时示波器" onPress={()=>router.push('/lab?tab=scope')} />
      </View>
      {!!notice && <Label subtle>{notice}</Label>}
      <Label subtle style={{marginTop:10}}>未采样的信号显示为 —，可在波形页分配通道。</Label>
      <Section title="运行历史" />
      <Metrics rows={[
        ['累计里程',fmt(distanceIn(prefs.totalOdoKm,prefs.unit),prefs.unit)],
        ['历史骑行次数',prefs.rideHistory.length+' 次'],['历史故障（本次连接）',(faultLog?.length ?? 0)+' 条'],
      ]} />
    </ScrollView>
  </Page>;
}
