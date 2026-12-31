import assert from 'node:assert/strict';
import test from 'node:test';
import { EbikeApiClient, RING_SIZE, TelemetryRingBuffer, VCH_PRESETS, type Tasks } from '../src/protocol/ebikeProtocol';
import { calibrationSuggestions, currentFaults, draftOf, factoryLimits, gearDraft, probeEstimate, validateLimits, type LimitDraft } from '../src/protocol/engineering';
import { simulateScope, tracePoints } from '../src/protocol/scope';
import { DemoConsole } from '../src/store/demoConsole';

const base = draftOf(factoryLimits);
test('Limit validation matches active gears, inactive padding and the half-km/h taper', () => {
  assert.deepEqual(validateLimits(base).values,factoryLimits);
  const five=gearDraft(base,5);
  assert.deepEqual(validateLimits(five).errors,[]);
  assert.equal(validateLimits({...base,g4:'99'}).values.g4,0);
  assert.ok(validateLimits({...five,g2:'56'}).errors.length);
  assert.deepEqual(validateLimits({...five,g2:'57'}).errors,[]);
  assert.deepEqual(validateLimits({...base,g2:'64',taper_kmh:'0.5'}).errors,[]);
  const invalid:Partial<LimitDraft>[]=[
    {imax_a:'4.99'},{imax_a:'25.1',oc_a:'30'},{oc_a:'31'},{oc_a:'13'},{gears:'4'},
    {g2:'63'},{a3:'29'},{v2:'4'},{v1:'61'},{a4:'2'},{v5:'2'},{g3:'100.0'},
    {a1:''},{stall:'2'},{tgl:'-1'},{td_c:'107'},{tc_c:'99.9'},{uvpr_v:'31.99'},
    {uvp_v:'17'},{ovp_v:'39',uvpr_v:'38'},{taper_kmh:'2.1'},{taper_kmh:'5.5'},
    {imax_a:'1e1'},{imax_a:' 14'},{imax_a:'0000000000000000000000014'},
  ];
  for(const bad of invalid) assert.ok(validateLimits({...base,...bad}).errors.length, JSON.stringify(bad));
});
test('High-current advice does not block otherwise valid input',()=>{
  const result=validateLimits({...base,imax_a:'25',oc_a:'25',td_c:'110',tc_c:'114',uvpr_v:'32'});
  assert.equal(result.warn,true);
  assert.deepEqual(result.errors,[]);
  assert.equal(validateLimits({...base,imax_a:'21',oc_a:'25'}).warn,false);
  assert.equal(validateLimits({...base,oc_a:'25.1'}).warn,true);
});
test('Calibration stays neutral without both reference and controller readings',()=>{
  const s={...new DemoConsole().data.cal.snap!,ia_a:-4,ib_a:2,ic_a:2,vbus_v:40};
  for (const invalid of ['', '0', '-5','1e2','4.0V','NaN','Infinity']) {
    assert.deepEqual(calibrationSuggestions(s,invalid,invalid),{q12:null,q10:null,peak:4});
  }
  assert.equal(calibrationSuggestions(undefined,'40','4').q12,null);
  assert.equal(calibrationSuggestions({...s,vbus_v:0},'40','4').q12,null);
  assert.deepEqual(calibrationSuggestions(s,'40.00','4.00'),{q12:4252,q10:1479,peak:4});
  assert.deepEqual(calibrationSuggestions(s,'42','3.5'),{q12:4465,q10:1294,peak:4});
  assert.deepEqual(calibrationSuggestions(s,'100','0.5'),{q12:6144,q10:256,peak:4});
});
test('Probe estimates ADC rail using measured centiamps and rejects saturation',()=>{
  const p=new DemoConsole().data.probe;
  const step=(amp:number,rc:number)=>({icmd:amp,imeas:amp,ia:0,ib:0,ic:amp,ra:2048,rb:2048,rc,
    kcl:0,rmin:2047,rmax:rc+1,vd:0,vbus:4000});
  p.steps=[step(500,2548),step(1000,3048),step(2000,3980),step(2500,3982)];
  const result=probeEstimate(p);
  assert.deepEqual(result,{clipped:[false,false,true,true],linear:1000,rail:1932});
  p.steps=[step(1000,3400),step(1200,3405)];
  assert.deepEqual(probeEstimate(p).clipped,[false,true]);
  p.steps=[];
  assert.equal(probeEstimate(p).linear,undefined);
});
test('Protection trips are faults, deliberate stops are not',()=>{
  const {cal,fw,probe}=new DemoConsole().data;
  const done={...probe,stage:'done',summary:{reason:2} as NonNullable<Tasks['probe']['summary']>};
  assert.equal(currentFaults({probe:done,cal:{...cal,stage:'error'},fw:{...fw,fault:'offline'}}).length,3);
  done.summary.reason=6;
  assert.deepEqual(currentFaults({probe:done,cal,fw}),[]);
});
test('Five seconds at 8 kHz fit in the ring, narrow excursions survive wrap and reduction',()=>{
  assert.ok(RING_SIZE>=40000);
  const ring=new TelemetryRingBuffer();
  const row=Array(8).fill(0);
  for(let i=0;i<RING_SIZE+4;i++) {
    row[0]=i===RING_SIZE-1?8:i===RING_SIZE?-4:0;
    ring.push(row);
  }
  const points=tracePoints(ring,0,40000,320,0);
  const y=points.filter((_,i)=>i%2===1);
  assert.equal(Math.max(...y),1);
  assert.equal(Math.min(...y),-0.5);
  assert.ok(points.length<=1280);
  ring.clear();
  simulateScope(ring,VCH_PRESETS.voltage,0,500);
  assert.equal(ring.hz,8000);
  assert.ok(ring.buffers[3][0]>35);
  assert.equal(ring.buffers[7][0],36);
  const frozen=ring.snapshot();
  ring.clear();
  simulateScope(ring,VCH_PRESETS.foc,0,100);
  assert.equal(frozen.buffers[7][0],36);
  assert.equal(frozen.size,500);
  assert.equal(ring.size,100);
});
test('Demo controls advance and stop without a server',async()=>{
  const d=new DemoConsole();
  await d.calDc(120,40);
  assert.equal(d.data.cal.snap?.ib_a,4);
  d.tick(Date.now()+11000);
  assert.equal(d.data.cal.snap?.dc_on,0);
  await d.probeStart(240,10,5);
  d.tick(Date.now()+1000);
  await d.probeStop();
  d.tick(Date.now()+2000);
  assert.equal(d.data.probe.steps.length,1);
  await d.paramidStart();
  await d.otaSelect('hall');
  await d.otaStart();
  for(let i=0;i<50;i++) d.tick(Date.now());
  assert.equal(d.data.ota.progress,100);
  assert.equal(d.data.paramid.pending_save,true);
  await d.paramidSave();
  assert.equal(d.data.paramid.current_motor?.rs_mOhm,130);
});
test('Bridge commands transmit exact phase, decimal current, server and epoch parameters',async t=>{
  const calls:string[]=[];
  t.mock.method(globalThis,'fetch',async(url:string,init:RequestInit)=>{
    calls.push(init.method+' '+url.replace('http://bridge/api/',''));
    return Response.json({ok:true});
  });
  const api=new EbikeApiClient('http://bridge/');
  await api.serverAccept(false);
  await api.streamRate(8000);
  await api.fwDetect();
  await api.calDc(240,60);
  await api.calSave({vbus_q12:4252,scale_q10:1479,pgnd:1});
  await api.probeStart(120,40,2);
  await api.probeStop();
  await api.probeClearBlocker('cal');
  await api.webtestCmd('iq',250,42);
  await api.webtestStop();
  await api.otaPresets();
  await api.otaSelect('sensorless');
  assert.deepEqual(calls,[
    'POST server/accept?enabled=0','POST stream/rate?hz=8000','POST fw/detect',
    'POST cal/dc?ang=240&deci_a=60','POST cal/save?vbus_q12=4252&scale_q10=1479&pgnd=1',
    'POST probe/start?ang=120&max_a=40&step_a=2','POST probe/stop',
    'POST probe/clear_blocker?id=cal&force=0','POST webtest/cmd?mode=iq&val=250&epoch=42',
    'POST webtest/stop','GET stm32_ota/presets','POST stm32_ota/select?preset=sensorless',
  ]);
  assert.throws(()=>api.vchSet([24,1,2,3,4,5,6,7]),RangeError);
});
