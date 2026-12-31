import { useEffect, useState } from 'react';
import { Pressable, ScrollView, TextInput, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { BluetoothIcon, WifiIcon } from '../components/Icons';
import { Action, Choices, form, Label, scroll, Section, Toggle, useCommand, wrap } from '../components/Care';
import { backHome, Card, Header, Page, ui } from '../components/UI';
import { useEbike, type Preferences } from '../store/EbikeContext';
import { EbikeApiClient, type StreamRate } from '../protocol/ebikeProtocol';

const rates: StreamRate[] = [100,200,500,1000,2000,4000,8000];
const modes = {lan:'局域网直连',cloud:'公网云端',demo:'离线演示'};
type Mode = Preferences['connectionMode'];

function Radar({ demo }: {demo:boolean}) {
  const {theme,reduceMotion} = useEbike();
  const progress = useSharedValue(0);
  useEffect(()=>{
    progress.value=reduceMotion ? 0.3 : withRepeat(withTiming(1,{duration:2600,easing:Easing.linear}),-1);
    return ()=>cancelAnimation(progress);
  },[progress,reduceMotion]);
  function usePulse(i:number) {
    return useAnimatedStyle(()=>{
      const p = (progress.value+i/3)%1;
      return {opacity:1-p*0.92,transform:[{scale:0.42+p*0.58}]};
    });
  }
  const rings = [usePulse(0),usePulse(1),usePulse(2)];
  const Icon = demo ? BluetoothIcon : WifiIcon;
  return <View style={{height:164,alignItems:'center',justifyContent:'center'}}>
    {rings.map((motion,i)=><Animated.View key={i} style={[{position:'absolute',width:150,height:150,borderRadius:75,
      borderWidth:1,borderColor:'#639DD752',backgroundColor:'#679CD51C'},motion]} />)}
    <View style={[ui.round,{width:62,height:62,borderRadius:31,backgroundColor:theme.brandSoft,borderWidth:1,
      borderColor:'#FFFFFFBD',boxShadow:'0 5px 15px #3474B626'}]}><Icon color={theme.brand} size={22} /></View>
  </View>;
}

export default function ConnectScreen() {
  const {theme,prefs,updatePrefs,api,status,rideSession,fw,connected} = useEbike();
  const [lan,setLan] = useState(prefs.lanUrl);
  const [cloud,setCloud] = useState(prefs.cloudUrl);
  const [trying,setTrying] = useState<Mode>();
  const {run,busy} = useCommand();
  const current = prefs.connectionMode;
  const locked = !!rideSession || busy;
  function connect(mode:Mode) {
    if (mode==='demo') { updatePrefs({connectionMode:mode}); return; }
    void run(async()=>{
      const url = (mode==='lan'?lan:cloud).trim().replace(/\/+$/,'');
      if (!/^https?:\/\/[^\s/?#@]+$/i.test(url)) throw new Error('请输入完整的 HTTP 或 HTTPS 服务器地址');
      setTrying(mode);
      try {
        const server = await new EbikeApiClient(url).status();
        if (typeof server.esp_connected !== 'boolean') throw new Error('服务器未返回车辆状态');
        updatePrefs({connectionMode:mode,...(mode==='lan'?{lanUrl:url}:{cloudUrl:url})});
      } finally { setTrying(undefined); }
    });
  }
  return <Page>
    <Header title="连接与车辆" right={<Action tone="link" label="完成" disabled={!!trying} onPress={backHome} />} />
    <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={scroll} showsVerticalScrollIndicator={false}>
      <Label style={{textAlign:'center',color:theme.brand,marginTop:6}}>{modes[trying ?? current]}
        {trying?' · 连接中…':api && !status?' · 等待服务器':!connected?' · 车端离线':''}</Label>
      <Radar demo={!api} />
      <Section title={rideSession?'结束骑行后可切换连接':'选择连接方式'} />
      {(['lan','cloud','demo'] as const).map((id,i)=>{
        const active = current === id;
        const url = id==='lan'?lan:cloud;
        const linked = active && (id==='demo' || (!!status && url.trim()===api?.baseUrl));
        return <Card key={id} style={{...form,marginBottom:10,borderWidth:1,borderColor:active?theme.brand:theme.card,
          backgroundColor:active?theme.brandSoft:theme.card}}>
          <View style={[ui.between,{gap:6}]}>
            <View style={{flex:1,gap:5}}>
              <Label style={ui.heading}>{modes[id]}{id==='demo'?'模式':''}</Label>
              <View style={[ui.row,{gap:3}]}>
                {[4,7,10,13].map(h=><View key={h} style={{height:h,width:3,borderRadius:2,alignSelf:'flex-end',backgroundColor:linked?'#16AD77':theme.textTertiary}} />)}
                <Label subtle> {['8 kHz 高速','100 Hz 远程','Demo · 无需硬件'][i]}</Label>
              </View>
            </View>
            <Action tone="main" label={trying===id?'连接中':linked?'已连接':'连接'} disabled={locked || linked} onPress={()=>connect(id)} />
          </View>
          {id!=='demo' && <TextInput accessibilityLabel={modes[id]+'地址'} value={url}
            onChangeText={id==='lan'?setLan:setCloud} autoCapitalize="none" autoCorrect={false}
            editable={!locked} keyboardType="url" returnKeyType="done" onSubmitEditing={()=>connect(id)}
            style={{color:theme.ink,padding:10,minHeight:41,backgroundColor:theme.chipBg,borderRadius:10}} />}
          {id==='lan' && <View style={wrap}>{['192.168.0.135:18082','192.168.0.100:18082'].map(ip=>
            <Pressable disabled={locked} key={ip} onPress={()=>setLan('http://'+ip)}
              style={{borderRadius:10,padding:7,backgroundColor:theme.chipBg}}><Label subtle>{ip}</Label></Pressable>)}</View>}
        </Card>;
      })}
      {api && status && <>
        <Section title="实时服务器控制" />
        <Card style={form}>
          <Toggle label="车端接入开关" value={status.esp_accept_enabled} change={v=>void run(()=>api.serverAccept(v))} />
          <Label>流速率切换 · {status.ws_hz} Hz</Label>
          <Choices options={rates} value={status.target_hz as StreamRate} disabled={busy}
            change={hz=>void run(()=>api.streamRate(hz))} display={hz=>hz+' Hz'} />
          <Label subtle>{fw?.name || '未识别固件'} · {connected?'车端在线':'等待车辆接入'}</Label>
          <Action label="一键识别固件" disabled={!connected || busy} onPress={()=>void run(api.fwDetect)} />
          <Action label="切换至骑行采样通道" disabled={!connected || busy}
            onPress={()=>void run(()=>api.vchSet([4,5,16,19,22,23,7,6]))} />
        </Card>
      </>}
    </ScrollView>
  </Page>;
}
