/// <reference types="node" />
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  decodeEbwsPacket, EbikeApiClient, estimateBatterySoc, RING_SIZE, SIGNAL_CATALOG,
  TelemetryRingBuffer, VCH_PRESETS,
} from '../src/protocol/ebikeProtocol';
import { advanceRide, idle, newRide, Simulator } from '../src/store/ride';

function packet(fmt: number, rows: number[][]) {
  const bytes = fmt === 1 ? 2 : 4;
  const buf = new ArrayBuffer(16 + rows.length * rows[0].length * bytes);
  const v = new DataView(buf);
  v.setUint32(0, 0x45425753);
  v.setUint8(4, fmt);
  v.setUint8(5, rows[0].length);
  v.setUint16(6, rows.length, true);
  v.setFloat32(8, 8000, true);
  rows.flat().forEach((x, i) => {
    if (fmt === 1) v.setUint16(16 + bytes * i, x, true);
    else v.setFloat32(16 + bytes * i, x, true);
  });
  return buf;
}

test('All compact signals use the selected signedness and scale', () => {
  const ring = new TelemetryRingBuffer();
  for (let i = 0; i < 24; i += 8) {
    const ids = SIGNAL_CATALOG.slice(i, i + 8).map(s => s.id);
    const decoded = decodeEbwsPacket(packet(1, [ids.map(() => -2)]), ids, ring);
    assert.ok(decoded);
    assert.equal(decoded.slCode, i === 8 ? 2 : 0);
    ids.forEach((id, slot) => {
      const s = SIGNAL_CATALOG[id];
      assert.equal(decoded.latest[slot], s.scale * (s.signed ? -2 : 65534));
    });
  }
  assert.equal(ring.size, 3);
});

test('VOFA maps four-channel Iq and preserves full float rows', () => {
  const ring = new TelemetryRingBuffer();
  const data = decodeEbwsPacket(packet(2, [[1, 2, 3, -0.5], [4, 5, 6, 7]]), [], ring);
  assert.equal(data?.hz, 8000);
  assert.deepEqual(data?.latest, [4, 5, 6, 0, 7, 0, 0, 0]);
  assert.equal(ring.buffers[4][0], -0.5);
  const full = [0, 1, 2, 3, 4, 5, 6, 7];
  assert.deepEqual(decodeEbwsPacket(packet(2, [full]), [], ring)?.latest, full);
});

test('Invalid packets do not partially write the ring and wraparound is bounded', () => {
  const ring = new TelemetryRingBuffer();
  const buf = packet(1, [VCH_PRESETS.foc, VCH_PRESETS.ride]);
  assert.equal(decodeEbwsPacket(buf.slice(0, -1), VCH_PRESETS.foc, ring), null);
  assert.equal(decodeEbwsPacket(buf, [99], ring), null);
  new DataView(buf).setUint8(0, 0);
  assert.equal(decodeEbwsPacket(buf, VCH_PRESETS.foc, ring), null);
  assert.equal(ring.size, 0);
  for (let i = 0; i < RING_SIZE; i++) ring.push(VCH_PRESETS.foc);
  ring.push(VCH_PRESETS.ride);
  assert.equal(ring.size, RING_SIZE);
  assert.equal(ring.writeIndex, 1);
  assert.equal(ring.buffers[0][0], 4);
});

test('Battery estimate is monotonic with clamped voltage endpoints', () => {
  assert.deepEqual([0, 31, 42, 52].map(estimateBatterySoc), [0, 0, 100, 100]);
  for (let v = 31; v < 42; v += 0.1) assert.ok(estimateBatterySoc(v) <= estimateBatterySoc(v + 0.1));
});

test('Pause and dropout exclude elapsed time, distance and assist totals', () => {
  const ride = newRide(true);
  const demo = new Simulator();
  const s = demo.sample('SPORT', 2, true);
  assert.ok(s.speed > 0 && s.iq > 0 && s.cadence > 0);
  advanceRide(ride, { ...s, speed: 18 }, 'ECO', 10);
  ride.paused = true;
  advanceRide(ride, s, 'SPORT', 10);
  ride.paused = false;
  advanceRide(ride, idle, 'TURBO', 5);
  advanceRide(ride, { ...s, speed: 36 }, 'NORM', 10);
  assert.equal(ride.duration, 20);
  assert.equal(ride.maxSpeed, 36);
  assert.ok(Math.abs(ride.avgSpeed - 27) < 1e-8);
  assert.ok(Math.abs(ride.distance - 0.15) < 1e-8);
  assert.equal(ride.assistSeconds.ECO, 10);
  assert.equal(ride.assistSeconds.SPORT, 0);
  assert.equal(ride.track.length, 3);
});

test('HTTP methods, exact limits keys, binary upload and staged OTA header', async t => {
  const calls: { url: URL; init: RequestInit }[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    calls.push({ url: new URL(url), init });
    return Response.json({ ok: true });
  });
  const api = new EbikeApiClient('http://localhost/');
  await api.status();
  await api.limitsSave({ imax_a: 14, gears: 3, g1: 60, g2: 70, g3: 100, g4: 0, g5: 0,
    v1: 20, v2: 25, v3: 0, v4: 0, v5: 0, a1: 65, a2: 100, a3: 135, a4: 0, a5: 0,
    taper_kmh: 2, oc_a: 21, uvp_v: 31, uvpr_v: 35, ovp_v: 47, td_c: 100, tc_c: 110, stall: 1, tgl: 1 });
  const bytes = new ArrayBuffer(12);
  await api.otaUpload('bike #1.bin', bytes);
  await api.otaStart('staged-hash');
  await api.vchSet(VCH_PRESETS.ride);
  assert.equal(calls[0].init.method, 'GET');
  assert.equal(calls[1].init.method, 'POST');
  assert.equal(calls[1].url.pathname, '/api/limits/save');
  assert.equal([...calls[1].url.searchParams.keys()].join(','),
    'imax_a,gears,g1,g2,g3,g4,g5,v1,v2,v3,v4,v5,a1,a2,a3,a4,a5,taper_kmh,oc_a,uvp_v,uvpr_v,ovp_v,td_c,tc_c,stall,tgl');
  assert.equal(calls[2].init.body, bytes);
  assert.equal(calls[2].url.searchParams.get('name'), 'bike #1.bin');
  assert.equal(new Headers(calls[3].init.headers).get('X-Staged-SHA256'), 'staged-hash');
  assert.equal(calls[4].url.searchParams.get('ch'), VCH_PRESETS.ride.join(','));
});
