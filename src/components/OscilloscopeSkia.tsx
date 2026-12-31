import { Canvas, Group, Line, Path, usePathValue } from '@shopify/react-native-skia';
import { useFocusEffect } from 'expo-router';
import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Modal, ScrollView, Text, View } from 'react-native';
import { useDerivedValue, useFrameCallback, useSharedValue, type FrameInfo, type SharedValue } from 'react-native-reanimated';
import { RING_SIZE, SIGNAL_CATALOG, SLOT_COLORS, VCH_PRESETS, type TelemetryRingBuffer } from '../protocol/ebikeProtocol';
import { simulateScope, tracePoints } from '../protocol/scope';
import { useBikeSettings, useEbike } from '../store/EbikeContext';
import { Action, Choices, Label, useCommand, wrap } from './Care';
import { CheckCircleIcon, ChevronDownIcon } from './Icons';
import { Card, SpringPressable, ui } from './UI';

type Plot = { traces: Float32Array[]; revision: number; advance: number; duration: number };
const height = 252;
function Trace({ plot,slot,dual }: { plot:SharedValue<Plot>; slot:number; dual:boolean }) {
  const mid = dual ? (slot<3 ? height/4 : height*3/4) : height/2;
  const radius = (dual ? height/4 : height/2)-10;
  const path=usePathValue(p=>{
    'worklet';
    const points=plot.value.traces[slot];
    if (!points?.length) return;
    p.moveTo(points[0],mid-points[1]*radius);
    for(let j=2;j<points.length;j+=2) p.lineTo(points[j],mid-points[j+1]*radius);
  });
  return <Path path={path} style="stroke" strokeWidth={1.4} color={SLOT_COLORS[slot]} />;
}

// The EBWS ring belongs to the JS runtime. Never capture a frozen copy of the
// ref in a worklet. Publish one bounded envelope per packet, then scroll on UI
// vsync between packets without scheduling a React render.
const PlotView=memo(function PlotView({ ids,ms,dual,paused,hidden }: {
  ids:number[]; ms:number; dual:boolean; paused:TelemetryRingBuffer | null; hidden:number;
}) {
  const {api,ringRef,reduceMotion} = useBikeSettings();
  const [width,setWidth]=useState(320);
  const plot=useSharedValue<Plot>({traces:[],revision:-1,advance:0,duration:1});
  const epoch=useSharedValue(-1);
  const elapsed=useSharedValue(0);
  const sample=useRef(0);
  useFocusEffect(useCallback(()=>{
    const ring=paused ?? ringRef.current;
    let handle=0, last=performance.now(), revision=-1;
    function pump() {
      const now=performance.now();
      if (!api && !paused && now-last>=20) {
        const count=Math.min(640,Math.floor((now-last)*8));
        simulateScope(ring,ids,sample.current,count);
        sample.current+=count;
      }
      if (revision!==ring.revision) {
        const hz=ring.hz || 8000;
        const span=Math.max(2,Math.round(hz*ms/1000));
        const ahead=paused || reduceMotion || revision<0 ? 0 :
          Math.min(Math.max(0,ring.revision-revision),Math.ceil(hz*0.065));
        const traces=ids.map((_,i)=>hidden & (1<<i) ? new Float32Array(0) : tracePoints(ring,i,span,width,ahead));
        revision=ring.revision;
        plot.set({traces,revision,advance:ahead*width/span,duration:Math.max(1,ahead*1000/hz)});
        last=now;
      }
      if (!paused) handle=requestAnimationFrame(pump);
    }
    pump();
    return ()=>cancelAnimationFrame(handle);
  },[api,hidden,ids,ms,paused,plot,reduceMotion,ringRef,width]));
  const frozen=paused!==null;
  useFrameCallback(useCallback(({timeSincePreviousFrame}:FrameInfo)=>{
    'worklet';
    if (frozen) return;
    const frame=plot.value;
    if (epoch.value!==frame.revision) {
      epoch.set(frame.revision);
      elapsed.set(0);
    } else if (elapsed.value<frame.duration) {
      elapsed.set(Math.min(frame.duration,elapsed.value+(timeSincePreviousFrame ?? 0)));
    }
  },[elapsed,epoch,frozen,plot]));
  const transform=useDerivedValue(()=>[{translateX: -plot.value.advance*Math.min(1,elapsed.value/plot.value.duration)}]);
  return <View style={{backgroundColor:'#09182B',borderRadius:17,overflow:'hidden'}}
    onLayout={e=>setWidth(Math.round(e.nativeEvent.layout.width))}>
    <Canvas style={{height}}>
      {Array.from({length:9},(_,i)=><Line key={i} p1={{x:0,y:i*height/8}} p2={{x:width,y:i*height/8}}
        color={dual && i===4?'#536C84':'#23384E'} strokeWidth={1} />)}
      {Array.from({length:9},(_,i)=><Line key={i} p1={{x:width*(i+1)/10,y:0}} p2={{x:width*(i+1)/10,y:height}}
        color="#23384E" strokeWidth={1} />)}
      <Group transform={transform}>
        {ids.map((_,slot)=>hidden & (1<<slot) ? null : <Trace key={slot} {...{plot,slot,dual}} />)}
      </Group>
    </Canvas>
    {dual && ['CH0 – 2','CH3 – 7'].map((text,i)=><Text key={i} style={{position:'absolute',top:4+i*height/2,
      left:9,color:'#BCCDE1',fontSize:10}}>{text}</Text>)}
  </View>;
});

const presets = ['foc','sensorless','ride','voltage'] as const;
const captions = {foc:'FOC',sensorless:'无感',ride:'骑行',voltage:'电压'};
function Channels({ids,paused,hidden,toggle,pick}:{
  ids:number[]; paused:TelemetryRingBuffer | null; hidden:number; toggle:(i:number)=>void; pick:(i:number)=>void;
}) {
  const {theme,ringRef}=useBikeSettings();
  const [values,setValues]=useState<number[]>([]);
  useEffect(()=>{
    const read=()=>{
      const r=paused ?? ringRef.current;
      setValues(r.size ? r.buffers.map(b=>b[(r.writeIndex-1)&(RING_SIZE-1)]) : []);
    };
    read();
    if (paused) return;
    const timer=setInterval(read,160);
    return ()=>clearInterval(timer);
  },[paused,ringRef]);
  return <View style={wrap}>{ids.map((id,i)=>{
    const signal=SIGNAL_CATALOG[id];
    const off=!!(hidden & (1<<i));
    return <Card key={i} style={{padding:10,flexBasis:'47%',flexGrow:1,borderRadius:14}}>
      <SpringPressable accessibilityRole="switch" accessibilityState={{checked:!off}} onPress={()=>toggle(i)}
        style={[ui.row,{gap:5,minHeight:44,opacity:off?0.45:1}]}>
        <View style={{width:10,height:10,borderRadius:3,backgroundColor:SLOT_COLORS[i]}} />
        <Label subtle>CH{i}</Label>
        <Label style={{...ui.digits,flexShrink:1,fontSize:13}}>{Number.isFinite(values[i])?values[i].toFixed(signal.dec)+' '+signal.unit:'—'}</Label>
      </SpringPressable>
      <SpringPressable style={[ui.between,{minHeight:44,borderTopWidth:1,borderColor:theme.line}]} onPress={()=>pick(i)}>
        <Label subtle style={{flex:1}}>{signal.label}</Label><ChevronDownIcon color={theme.textSecondary} size={15} />
      </SpringPressable>
    </Card>;
  })}</View>;
}

export default function OscilloscopeSkia() {
  const { theme,api,ringRef,controller,vch,status,streaming,markScopeChannelOverride }=useEbike();
  const ids=status?.fmt===2 ? VCH_PRESETS.foc : vch?.channels ?? VCH_PRESETS.foc;
  const [ms,setMs]=useState(200);
  const [dual,setDual]=useState(true);
  const [capture,setCapture]=useState<{channels:string;data:TelemetryRingBuffer}>();
  const [hidden,setHidden]=useState(0);
  const [slot,setSlot]=useState<number>();
  const [reset,setReset]=useState(0);
  const {busy,run}=useCommand();
  function assign(next:number[]) {
    setSlot(undefined);
    void run(async()=>{
      markScopeChannelOverride(true);
      await controller.vchSet(next);
      if (!api) ringRef.current.clear();
      setCapture(undefined);
    });
  }
  const key=ids.join(',');
  const paused=capture?.channels===key ? capture.data : null;
  return <>
    <View style={ui.between}>
      <Label>{api ? streaming ? (status?.ws_hz ?? 0)+' Hz' : '等待采样' : '演示 · 8000 Hz'}</Label>
      <View style={wrap}>
        <Action label={dual?'单窗':'双窗'} onPress={()=>setDual(!dual)} />
        <Action tone="main" label={paused?'继续':'暂停'} onPress={()=>
          setCapture(paused ? undefined : {channels:key,data:ringRef.current.snapshot()})} />
        <Action label="清空" onPress={()=>{
          ringRef.current.clear();
          if (paused) setCapture({channels:key,data:ringRef.current.snapshot()});
          setReset(n=>n+1);
        }} />
      </View>
    </View>
    <PlotView key={key} {...{ids,ms,dual,paused,hidden}} />
    <Choices options={[20,50,200,1000,5000]} value={ms} change={setMs} display={v=>v<1000?v+'ms':v/1000+'s'} />
    <Choices options={presets} disabled={busy} value={presets.find(k=>VCH_PRESETS[k].join(',')===key)}
      display={v=>captions[v]} change={v=>assign(VCH_PRESETS[v])} />
    <Label subtle>各通道独立自动缩放 · 点数值显隐，点信号名分配</Label>
    {(vch?.stage==='error' || vch?.stage==='err') && <Label>{vch.message}</Label>}
    <Channels key={key+':'+reset} {...{ids,paused,hidden}} toggle={i=>setHidden(hidden^(1<<i))} pick={setSlot} />
    <Modal visible={slot!=null} transparent animationType="fade" onRequestClose={()=>setSlot(undefined)}>
      <View style={{flex:1,justifyContent:'flex-end',backgroundColor:'#02132288'}}>
        <View style={{backgroundColor:theme.card,borderRadius:22,maxHeight:'80%',padding:18}}>
          <View style={ui.between}><Label style={ui.heading}>CH{slot} · 分配信号</Label>
            <Action label="取消" tone="link" onPress={()=>setSlot(undefined)} /></View>
          <ScrollView contentContainerStyle={{paddingBottom:32}}>{SIGNAL_CATALOG.map(s=>
            <SpringPressable key={s.id} style={[ui.between,{minHeight:47,borderBottomWidth:1,borderColor:theme.line}]}
              onPress={()=>assign(ids.map((v,i)=>i===slot?s.id:v))}>
              <View style={ui.row}>{slot!=null && ids[slot]===s.id && <CheckCircleIcon color={theme.brand} size={16} />}<Label>{s.label}</Label></View><Label subtle>{s.unit}</Label>
            </SpringPressable>)}</ScrollView>
        </View>
      </View>
    </Modal>
  </>;
}
