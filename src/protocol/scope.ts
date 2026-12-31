import { RING_SIZE, type TelemetryRingBuffer } from './ebikeProtocol';

// Keep extrema in chronological order, including spikes narrower than one pixel.
export function tracePoints(ring: TelemetryRingBuffer, slot: number, span: number, width: number, ahead: number) {
  const count = Math.min(ring.size, span + ahead);
  const stride = Math.max(1, Math.ceil(span / width));
  const out = new Float32Array(Math.ceil(count / stride) * 4);
  const data = ring.buffers[slot];
  const start = ring.writeIndex - count;
  let peak = 0.001, cursor = 0;
  for (let i=0; i<count; i+=stride) {
    let min=Infinity, max=-Infinity, lo=i, hi=i;
    const end = Math.min(count,i+stride);
    for (let j=i; j<end; j++) {
      const v = data[(start+j) & (RING_SIZE-1)];
      if (!Number.isFinite(v)) continue;
      if (v < min) { min=v; lo=j; }
      if (v > max) { max=v; hi=j; }
    }
    if (min > max) continue;
    peak = Math.max(peak,Math.abs(min),Math.abs(max));
    out[cursor++] = (span + ahead - count + Math.min(lo,hi)) * width / span;
    out[cursor++] = lo <= hi ? min : max;
    if (hi !== lo) {
      out[cursor++] = (span + ahead - count + Math.max(lo,hi)) * width / span;
      out[cursor++] = lo <= hi ? max : min;
    }
  }
  for (let i=1; i<cursor; i+=2) out[i] /= peak;
  return out.slice(0,cursor);
}

export function simulateScope(ring:TelemetryRingBuffer, ids:number[], start:number, count:number) {
  ring.hz = 8000;
  const row = new Array<number>(8), v = new Array<number>(24);
  for (let n=start; n<start+count; n++) {
    const t=n/8000, theta=t*2*Math.PI*40, amp=5+Math.sin(3*t);
    v[0]=amp*Math.sin(theta); v[1]=amp*Math.sin(theta-2*Math.PI/3); v[2]=-v[0]-v[1];
    v[3]=0.15*Math.cos(theta*6); v[4]=amp+v[3]; v[5]=amp; v[6]=39.8+0.2*Math.sin(theta);
    v[7]=2400+60*Math.sin(t); v[8]=(t*14400)%360; v[10]=2*Math.sin(theta);
    v[9]=(v[8]-v[10]+360)%360; v[11]=13+0.1*Math.cos(theta); v[12]=2;
    v[13]=0.7*Math.sin(theta); v[14]=12+Math.sin(theta); v[15]=55+v[13];
    v[16]=v[7]/94; v[17]=92+Math.sin(t); v[18]=14; v[19]=amp*0.7;
    v[20]=52+Math.cos(t); v[21]=68+Math.sin(t); v[22]=75+Math.cos(t); v[23]=36+Math.sin(t);
    for (let j=0;j<8;j++) row[j]=v[ids[j]];
    ring.push(row);
  }
}
