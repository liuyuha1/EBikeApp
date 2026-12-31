import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Action, Choices, Field, form, Label, Toggle, useCommand, wrap } from '../../components/Care';
import { Card, ui } from '../../components/UI';
import { calibrationSuggestions, probeEstimate } from '../../protocol/engineering';
import { useEbike } from '../../store/EbikeContext';
import { useOutput } from './useOutput';

function Phases({value,change}:{value:number; change:(v:number)=>void}) {
  return <Choices options={[0,120,240]} value={value} change={change} display={a=>['蓝U 0°','绿V 120°','黄W 240°'][a/120]} />;
}
function Suggestion({value,apply}:{value:number|null; apply:(v:number)=>void}) {
  const {theme}=useEbike();
  return <View style={ui.between}>
    <Label subtle style={{backgroundColor:theme.chipBg,padding:8,borderRadius:12}}>
      {value==null?'待输实测':'建议 '+value}
    </Label>
    <Action label="套用建议值" disabled={value==null} onPress={()=>{ if(value!=null) apply(value); }} />
  </View>;
}

export function CalibrationPanel() {
  const {cal,controller,connected}=useEbike();
  const s=cal?.snap;
  const [voltage,setVoltage]=useState('');
  const [clamp,setClamp]=useState('');
  const [vTarget,setVTarget]=useState<string>();
  const [iTarget,setITarget]=useState<string>();
  const [comp,setComp]=useState<boolean>();
  const [ang,setAng]=useState(0);
  const [amps,setAmps]=useState(2);
  const {busy,run,confirm}=useCommand();
  const output=useOutput(!!cal && ['ready','saved','error'].includes(cal.stage));
  const voltageDraft=vTarget ?? String(s?.vcal_q12 ?? '');
  const scaleDraft=iTarget ?? String(s?.scale_q10 ?? '');
  const pgnd=comp ?? !!s?.pgnd;
  const {q12,q10,peak}=calibrationSuggestions(s,voltage,clamp);
  const valid=/^\d+$/.test(voltageDraft) && +voltageDraft>=2048 && +voltageDraft<=6144 &&
    /^\d+$/.test(scaleDraft) && +scaleDraft>=256 && +scaleDraft<=4095;
  const locked=busy || !connected || cal?.stage==='busy' || cal?.stage==='dc';
  function resetDraft() {
    setVTarget(undefined); setITarget(undefined); setComp(undefined);
    setVoltage(''); setClamp('');
  }
  const stop=()=>controller.calDc(0,0);
  return <>
    <View style={ui.between}>
      <Label style={ui.heading}>硬件校准</Label>
      <Action label="读取校准" disabled={locked} onPress={()=>void run(async()=>{await controller.calRead(); resetDraft();})} />
    </View>
    <Label subtle>{cal?.message || '请先连接并读取校准参数'}</Label>
    <Card style={form}>
      <Label style={ui.heading}>① 母线电压校准</Label>
      <Label subtle>主控 {s?.vbus_v.toFixed(2) ?? '—'} V · raw {s?.vraw ?? '—'} · Q12 {s?.vcal_q12 ?? '—'}</Label>
      <Field label="万用表实测电压 · V" value={voltage} change={setVoltage} placeholder="如 40.00" />
      <Suggestion value={q12} apply={v=>setVTarget(String(v))} />
      <Field label="目标 vcal_q12 · 2048–6144" value={voltageDraft} change={setVTarget} />
    </Card>
    <Card style={form}>
      <Label style={ui.heading}>② 三相零偏体检</Label>
      {s ? <>
        {([s.za,s.zb,s.zc]).map((z,i)=><View key={i} style={ui.between}>
          <Label>{'ABC'[i]} 相 · {z} ({z>=2048?'+':''}{z-2048})</Label>
          <Label subtle>raw {[s.ra,s.rb,s.rc][i]}</Label>
        </View>)}
        <Label subtle>基准 2048 · 极差 {Math.max(s.za,s.zb,s.zc)-Math.min(s.za,s.zb,s.zc)}</Label>
      </> : <Label subtle>等待读取三相采样</Label>}
    </Card>
    <Card style={form}>
      <Label style={ui.heading}>③ 直流打流</Label>
      <Phases value={ang} change={setAng} />
      <Choices options={[2,4,6]} value={amps} change={setAmps} display={a=>a+' A'} />
      <View style={wrap}>
        <Action grow label="开始打流" tone="main" disabled={locked}
          onPress={()=>confirm(ang+'° · '+amps+' A 打流',()=>output.start(()=>controller.calDc(ang,amps*10),stop))} />
        <Action grow label="⏹ 停止打流" tone="danger" onPress={()=>void run(async()=>{await stop();output.clear();},true)} />
      </View>
      <Label subtle>{cal?.message}</Label>
      <Label>Ia / Ib / Ic · {s?[s.ia_a,s.ib_a,s.ic_a].map(v=>v.toFixed(2)).join(' / ')+' A':'—'}</Label>
      <Label subtle>KCL {s?(s.ia_a+s.ib_a+s.ic_a).toFixed(2):'—'} A · 主相幅值 {s?peak.toFixed(2):'—'} A</Label>
      <Field label="钳表实测电流 · A" value={clamp} change={setClamp} placeholder="如 4.00" />
      <Suggestion value={q10} apply={v=>setITarget(String(v))} />
      <Field label="目标 scale_q10 · 256–4095" value={scaleDraft} change={setITarget} />
      <Toggle label="PGND 补偿" value={pgnd} change={setComp} />
      <Action label="写入 Flash" tone="main" disabled={!s || locked || !valid}
        onPress={()=>confirm('写入校准 '+voltageDraft+' / '+scaleDraft,async()=>{
          await controller.calSave({vbus_q12:+voltageDraft,scale_q10:+scaleDraft,pgnd:pgnd?1:0});resetDraft();
        })} />
      <Action label="恢复出厂" disabled={locked} onPress={()=>confirm('恢复出厂校准并写入 Flash',async()=>{
        await controller.calReset();resetDraft();
      })} />
    </Card>
  </>;
}

const units=(v?:number)=>v==null?'—':(v/100).toFixed(2);
export function ProbePanel() {
  const {api,probe,controller,connected,theme}=useEbike();
  const [ang,setAng]=useState(0);
  const [max,setMax]=useState(10);
  const [step,setStep]=useState(1);
  const {run,confirm,busy}=useCommand();
  const output=useOutput(!!probe && ['done','stopped','error'].includes(probe.stage));
  const result=probe && probeEstimate(probe);
  const blockers=probe?.blockers.filter(b=>b.id!=='probe') ?? [];
  const running=probe?.stage==='running'||probe?.stage==='starting';
  return <>
    <Card style={form}>
      <Label style={ui.heading}>40 A 硬件探底</Label>
      <Phases value={ang} change={setAng} />
      <Label subtle>目标上限 · A</Label>
      <Choices options={[10,15,20,25,30,35,40]} value={max} change={setMax} />
      <Label subtle>电流步长</Label>
      <Choices options={[1,2,5]} value={step} change={setStep} display={a=>a+' A'} />
      <Action tone="main" label="开始探底" disabled={!probe || !connected || busy || running || !!blockers.length}
        onPress={()=>confirm('开始探底 · '+ang+'° / '+max+' A / 步长 '+step+' A',
          ()=>output.start(()=>controller.probeStart(ang,max,step),controller.probeStop),
          '请核对台架和电源额定值，确认车辆已切至 0 档并固定。高电流可能损坏硬件。')} />
      <Action tone="danger" label="⏹ 紧急停止" onPress={()=>void run(async()=>{await controller.probeStop(); output.clear();},true)} />
      <Label subtle>{probe?.message ?? '等待连接'}</Label>
    </Card>
    {!!blockers.length && <Card style={form}>
      <Label>当前阻塞</Label>
      {blockers.map(b=><View key={b.id} style={{gap:5}}>
        <Label subtle>{b.label} · {b.detail || b.stage}</Label>
        {api && b.can_close && !b.danger && <Action label="一键清除" disabled={busy}
          onPress={()=>confirm('中断'+b.label,()=>api.probeClearBlocker(b.id),'确认关闭该任务并解除占用？')} />}
        {b.danger && <Label subtle>写入中，请等待任务完成。</Label>}
      </View>)}
    </Card>}
    <Card style={form}>
      <Label style={ui.heading}>探底记录 · {probe?.steps.length ?? 0} 步</Label>
      <Label>实测线性上限 {units(result?.linear)} A</Label>
      <Label subtle>估算削顶电流 {units(result?.rail)} A · 红色表示削顶</Label>
      <ScrollView horizontal>
        <View>
          <View style={ui.row}>{['目标A','实测A','raw A','raw B','raw C','KCL A','Vbus V'].map(k=>
            <Label subtle key={k} style={{width:63,paddingVertical:7}}>{k}</Label>)}</View>
          {probe?.steps.map((s,i)=><View key={i} style={[ui.row,{borderTopWidth:1,borderColor:theme.line}]}>
            {[units(s.icmd),units(s.imeas),s.ra,s.rb,s.rc,units(s.kcl),units(s.vbus)].map((v,j)=>
              <Label key={j} style={{width:63,fontSize:12,paddingVertical:9,color:result?.clipped[i]?'#D63A3A':theme.ink}}>{v}</Label>)}
          </View>)}
        </View>
      </ScrollView>
    </Card>
  </>;
}
