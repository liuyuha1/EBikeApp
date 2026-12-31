import { useState } from 'react';
import { View } from 'react-native';
import { Action, Choices, Field, form, Label, Toggle, useCommand, wrap } from '../../components/Care';
import { Card, ui } from '../../components/UI';
import { draftOf, factoryLimits, gearDraft, validateLimits, type LimitDraft, type LimitKey } from '../../protocol/engineering';
import { useEbike } from '../../store/EbikeContext';

export default function LimitsPanel() {
  const {controller,limits,connected}=useEbike();
  const {run,confirm,busy}=useCommand();
  const [edits,setEdits]=useState<LimitDraft>();
  const draft=edits ?? draftOf(limits?.snap ?? limits?.defaults ?? factoryLimits);
  const {values,errors,warn}=validateLimits(draft);
  const locked=busy || !connected || limits?.stage==='busy';
  function change(k:LimitKey,v:string) {setEdits({...draft,[k]:v});}
  function field(k:LimitKey,label:string) {
    return <Field key={k} label={label} value={draft[k]} change={v=>change(k,v)} />;
  }
  async function send(job:()=>Promise<unknown>) {
    await job();
    setEdits(undefined);
  }
  return <>
    <Card style={form}>
      <View style={ui.between}>
        <Label style={ui.heading}>相电流与动力</Label>
        <Action label="读取参数" disabled={locked} onPress={()=>void run(()=>send(controller.limitsRead))} />
      </View>
      <Label subtle>{limits?.message ?? '未连接控制器'}</Label>
      <View style={wrap}>{field('imax_a','I_max · 5–25 A')}{field('oc_a','SW_OC · 10–30 A')}</View>
      {warn && <Label style={{color:'#D98218'}}>高电流设置超过 21 A 或过流保护超过 25 A，请核对硬件余量。</Label>}
      <Choices options={[3,5] as const} value={values.gears} display={g=>g+' 档'}
        change={n=>{ if(n!==values.gears) setEdits(gearDraft(draft,n,limits?.defaults)); }} />
      <Label subtle>切换档数会载入对应分档默认值。轮速 0 表示不限速。</Label>
      {Array.from({length:values.gears},(_,idx)=>{
        const i=idx+1;
        return <View key={i} style={wrap}>
          {field(('g'+i) as LimitKey,'g'+i+' 比例 %')}
          {field(('v'+i) as LimitKey,'v'+i+' km/h')}
          {field(('a'+i) as LimitKey,'a'+i+' 加速 %')}
        </View>;
      })}
      {field('taper_kmh','渐降区间 taper_kmh · 0.5–5.0 km/h')}
    </Card>
    <Card style={form}>
      <Label style={ui.heading}>保护参数</Label>
      <View style={wrap}>{field('uvp_v','UVP · V')}{field('uvpr_v','UVP恢复 · V')}{field('ovp_v','OVP · V')}</View>
      <View style={wrap}>{field('td_c','td 降额 · °C')}{field('tc_c','tc 停机 · °C')}</View>
      <Toggle label="堵转保护 · stall" value={!!values.stall} change={v=>change('stall',v?'1':'0')} />
      <Toggle label="油门跟随档位限制 · tgl" value={!!values.tgl} change={v=>change('tgl',v?'1':'0')} />
      {!!errors.length && <Label style={{color:'#DA4444'}}>{errors.join('\n')}</Label>}
      <Action label="保存到 Flash" tone="main" disabled={locked || !!errors.length}
        onPress={()=>confirm('写入档位与保护参数',()=>send(()=>controller.limitsSave(values)))} />
      <Action label="恢复出厂" disabled={locked} onPress={()=>confirm('恢复出厂档位并写入 Flash',()=>send(controller.limitsReset))} />
    </Card>
  </>;
}
