import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming, ZoomIn } from 'react-native-reanimated';
import { Action, Label, scroll, Section, wrap } from '../components/Care';
import { CheckCircleIcon } from '../components/Icons';
import { Card, Header, Page, Primary, ui } from '../components/UI';
import { currentFaults } from '../protocol/engineering';
import { useEbike } from '../store/EbikeContext';
import { accents } from '../theme/tokens';

function Sweep() {
  const x = useSharedValue(-125);
  useEffect(()=>{
    x.value = withRepeat(withTiming(620,{duration:1100,easing:Easing.linear}),-1,false);
    return ()=>cancelAnimation(x);
  },[x]);
  const motion = useAnimatedStyle(()=>({transform:[{translateX:x.value},{skewX:'-14deg'}]}));
  return <Animated.View pointerEvents="none" style={[{position:'absolute',top:0,bottom:0,left:0,width:100,
    backgroundColor:'#66B5FF35',borderRightColor:'#59ACFF',borderRightWidth:2},motion]} />;
}

export default function DiagnosticsScreen() {
  const bike = useEbike();
  const {theme,reduceMotion,connected,api,fw,cal,limits,status,prefs,faultLog,refreshDiagnostics} = bike;
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState('');
  const [revision,setRevision] = useState(0);
  const faults = currentFaults(bike);
  const color = faults.length ? accents.TURBO : connected ? accents.ECO : theme.textTertiary;
  const transport = status ? status.is_local_lan ? 'LAN' : 'CLOUD' : prefs.connectionMode.toUpperCase();
  const grid = [
    ['固件型号',fw?.name || (api ? '待识别':'EBike V3.4 Demo')],
    ['通信接口',fw?.uart || transport],
    ['校准比例',cal?.snap ? cal.snap.scale_q10 + ' / ' + cal.snap.vcal_q12 : '—'],
    ['电流上限',limits?.snap ? limits.snap.imax_a + ' / ' + limits.snap.oc_a + ' A' : '—'],
  ];
  const chips = ['电机参数','电池校准','档位配置','通信链路',faults.length + ' 条故障'];
  const ok = [!!(bike.paramid?.current_motor || bike.diag?.rs_mOhm),!!cal?.snap,!!limits?.snap,connected,!faults.length];
  async function refresh() {
    if (busy) return;
    setBusy(true);
    setNotice('');
    try { await refreshDiagnostics(); setRevision(n=>n+1); setNotice('车辆详细信息已刷新'); }
    catch (error) { setNotice(error instanceof Error ? error.message : String(error)); }
    finally { setBusy(false); }
  }
  useEffect(()=>{
    if (!notice) return;
    const timer=setTimeout(()=>setNotice(''),3500);
    return ()=>clearTimeout(timer);
  },[notice]);
  return <Page>
    <Header title="车辆健康诊断" />
    <ScrollView contentContainerStyle={scroll} showsVerticalScrollIndicator={false}>
      <Section title="实时诊断" />
      <Card style={{gap:12}}>
        <View style={[ui.between,{paddingBottom:13,borderBottomWidth:1,borderColor:theme.line}]}>
          <Label style={ui.heading}>活动故障</Label>
          <Label style={{color,fontSize:17,fontWeight:'800'}}>● {connected || faults.length ? faults.length : '—'}</Label>
        </View>
        <Label style={ui.heading}>{faults.length ? '检测到异常' : connected ? '无故障码' : '车辆未连接'}</Label>
        <Label subtle>{faults.join('\n') || (connected ? '车辆当前未上报活动故障。' : '请先连接车辆。')}</Label>
      </Card>
      <Section title="车辆数据快照" right={<Action tone="link" disabled={busy} label={busy?'读取中…':'重新读取'} onPress={refresh} />} />
      <Card style={{padding:16,overflow:'hidden',gap:13}}>
        <View style={wrap}>{grid.map(([k,v])=>
          <View key={k} style={{flexBasis:'47%',flexGrow:1,padding:11,gap:8,borderRadius:12,backgroundColor:theme.chipBg}}>
            <Label subtle style={{fontWeight:'700',fontSize:11}}>{k}</Label>
            <Label style={{...ui.digits,fontSize:12}}>{v}</Label>
          </View>)}</View>
        <View style={wrap}>{chips.map((label,i)=>{
          const tint = i===4 && faults.length ? accents.TURBO : ok[i] && connected ? accents.ECO : theme.textSecondary;
          return <Animated.View key={revision+label} entering={reduceMotion ? undefined : ZoomIn.delay(65*i).duration(230)}
            style={[ui.row,{gap:4,borderRadius:16,padding:7,backgroundColor:tint+'14'}]}>
            {ok[i] && connected && <CheckCircleIcon color={tint} size={12} />}
            <Text style={{fontSize:11,color:tint,fontWeight:'600'}}>{label}</Text>
          </Animated.View>;
        })}</View>
        {busy && !reduceMotion && <Sweep />}
      </Card>
      <Section title="历史故障" />
      <Card><Label subtle>{faultLog?.join('\n') || '暂无历史故障记录。'}</Label></Card>
      <Label subtle style={{marginTop:15}}>仅记录本次连接期间收到的异常。{!api && '当前为离线演示。'}</Label>
    </ScrollView>
    {!!notice && <Text style={{alignSelf:'center',marginBottom:12,padding:12,color:'white',backgroundColor:'#212C3A',borderRadius:12}}>{notice}</Text>}
    <Primary label={busy?'正在读取…':'读取车辆详细信息'} onPress={refresh} />
  </Page>;
}
