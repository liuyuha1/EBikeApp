import { useState } from 'react';
import { View } from 'react-native';
import { Action, Choices, Field, form, Label, Progress, useCommand, wrap } from '../../components/Care';
import { Card, ui } from '../../components/UI';
import type { EbikeApiClient, Tasks } from '../../protocol/ebikeProtocol';
import { useEbike } from '../../store/EbikeContext';
import { useOutput } from './useOutput';

function WebDrive({api}:{api:EbikeApiClient}) {
  const {webtest,connected}=useEbike();
  const {run,confirm,busy}=useCommand();
  const output=useOutput(webtest?.mode==='off');
  const [mode,setMode]=useState<'pct'|'iq'>('pct');
  const [input,setInput]=useState('0');
  const iq=mode==='iq';
  const valid=iq ? /^\d+(\.\d)?$/.test(input) && +input<=25 : /^\d+$/.test(input) && +input<=100;
  const val=Math.round(+input*(iq?10:1));
  const drive=()=> {
    if (!webtest || !valid) return;
    const command=()=>api.webtestCmd(mode,val,webtest.epoch);
    if (!val) return void run(async()=>{await command();output.clear();},true);
    confirm('启动控转 · '+input+(iq?' A':'%'),()=>output.start(command,api.webtestStop));
  };
  return <Card style={form}>
    <Label style={ui.heading}>WebTest 控转</Label>
    <Label subtle>当前输出 · {webtest?.mode==='iq' ? webtest.val/10+' A' : (webtest?.val ?? 0)+' %'}</Label>
    <Choices options={['pct','iq'] as const} value={mode} display={m=>m==='iq'?'webiq':'webdrv'}
      change={m=>{setMode(m);setInput('0');}} />
    <Field label={iq?'Q轴电流 · 0–25 A（步长 0.1）':'驱动百分比 · 0–100%'} value={input} change={setInput} />
    <Action tone="main" label="应用控转" disabled={busy || !valid || !connected || !webtest} onPress={drive} />
    <Action tone="danger" label="紧急停机" onPress={()=>void run(async()=>{await api.webtestStop();output.clear();},true)} />
  </Card>;
}

type Motor=Tasks['paramid']['motor'];
function MotorTable({current,measured,factory}:{current:Motor;measured:Motor;factory:Motor}) {
  const rows: [string,keyof NonNullable<Motor>][] = [
    ['Rs · mΩ','rs_mOhm'],['Ld · μH','ld_uH'],['Lq · μH','lq_uH'],['ψf · mWb','psif_0p01mwb'],['vleg · mV','vleg_mv'],
  ];
  return <>
    <View style={ui.row}>{['参数','出厂','当前','辨识'].map((v,i)=>
      <Label key={v} subtle style={{flex:i?1:1.5,textAlign:i?'right':'left'}}>{v}</Label>)}</View>
    {rows.map(([label,key])=><View key={key} style={ui.row}>
      <Label style={{flex:1.5,fontSize:13}}>{label}</Label>
      {[factory,current,measured].map((m,i)=>{
        const value=m?.[key];
        return <Label key={i} style={{flex:1,textAlign:'right',fontSize:13}}>
          {value==null?'—':key==='psif_0p01mwb'?(value/100).toFixed(2):value}
        </Label>;
      })}
    </View>)}
  </>;
}

export default function ParamPanel() {
  const {api,controller,fw,paramid:p,connected}=useEbike();
  const {run,confirm,busy}=useCommand();
  const output=useOutput(!!p && ['confirm','saved','ready','idle','error'].includes(p.stage));
  const music=useOutput();
  const [song,setSong]=useState(0);
  const locked=!connected || busy || ['starting','running','reading','saving','stopping'].includes(p?.stage ?? '');
  return <>
    {fw?.variant==='webtest' && api && <WebDrive api={api} />}
    <Card style={form}>
      <View style={ui.between}><Label style={ui.heading}>电机参数辨识</Label>
        <Action label="读取" disabled={locked} onPress={()=>void run(controller.paramidRead)} /></View>
      <MotorTable factory={p?.default_motor ?? null} current={p?.current_motor ?? p?.motor ?? null} measured={p?.measured_motor ?? null} />
      <Progress value={p?.progress} />
      <Label subtle>{p?.message || '等待连接'}</Label>
      <View style={wrap}>
        <Action grow tone="main" label="开始辨识" disabled={locked || p?.pending_save}
          onPress={()=>confirm('开始辨识，电机会转动',()=>output.start(controller.paramidStart,controller.paramidStop))} />
        <Action grow tone="danger" label="急停" onPress={()=>void run(async()=>{await controller.paramidStop();output.clear();},true)} />
      </View>
      <View style={wrap}>
        <Action grow label="保存到 Flash" disabled={locked || !p?.pending_save}
          onPress={()=>confirm('保存辨识结果',controller.paramidSave)} />
        <Action grow label="放弃" disabled={busy || !p?.pending_save} onPress={()=>void run(controller.paramidDiscard)} />
        <Action grow label="恢复出厂" disabled={locked} onPress={()=>confirm('恢复出厂电机参数',controller.paramidReset)} />
      </View>
    </Card>
    <Card style={form}>
      <Label style={ui.heading}>电机播歌</Label>
      <Label subtle>{api?'车端内置曲目':'模拟控制 · 无硬件输出'}{song?' · 已选曲目 '+song:''}</Label>
      <View style={wrap}>{([1,2,3] as const).map(n=>
        <Action grow key={n} label={'sing '+n} tone={song===n?'main':'soft'} disabled={locked}
          onPress={()=>confirm('播放曲目 '+n,async()=>{
            if (api) await music.start(()=>api.singStart(n),api.singStop);
            setSong(n);
          })} />)}</View>
      <Action label="停止播放" onPress={()=>void run(async()=>{
        if(api) await api.singStop();
        music.clear();setSong(0);
      },true)} />
    </Card>
  </>;
}
