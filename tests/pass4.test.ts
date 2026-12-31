import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  advanceRide, computeSplits, finishRide, haversineKm, idle, newRide, projectGpsPoint,
  recordGpsSample, withGpsSpeed, type GpsSample, type TrackPoint,
} from '../src/store/ride';
import { buildLiveActivityPayload, RideActivityController } from '../src/store/liveActivity';
import { altitudeGeometry, routeGeometry } from '../src/store/routeGeometry';
import { sample } from '../src/store/sampleRide';
import { RideStorage } from '../src/store/rideStorage';

function near(actual: number, expected: number, epsilon = 1e-7) {
  assert.ok(Math.abs(actual - expected) < epsilon, actual + ' should be near ' + expected);
}

const fix = (i: number, alt: number | null = 320): GpsSample => ({
  lat: 40 + i * 0.00005, lon: 116, alt, accuracy: 5, timestamp: i * 1000,
});
const wheel = { ...idle, source: 'live' as const, hasWheel: true, speed: 18, cadence: 70 };

test('Great-circle distances, longitude wrap, and north-up metric projection', () => {
  near(haversineKm(40, 116, 40, 116), 0);
  near(haversineKm(0, 0, 1, 0), 111.195, 0.001);
  near(haversineKm(0, 179.99, 0, -179.99), 2.2239, 0.0001);
  const p = projectGpsPoint(61, 11, 60, 10);
  near(p.y, -111320);
  near(p.x / -p.y, 0.5);
  near(projectGpsPoint(0, -179.99, 0, 179.99).x, 2226.4);
});

test('Reject invalid coordinates, jitter, bad accuracy, old fixes and teleports without changing state', () => {
  const ride = newRide(false);
  advanceRide(ride, wheel, 'ECO', 2);
  assert.equal(ride.track.length, 2);
  for (const invalid of [{lat: NaN}, {lon: Infinity}, {lat: -91}, {lon: 181}, {accuracy: 35.01}, {timestamp: NaN}]) {
    assert.equal(recordGpsSample(ride, { ...fix(0), ...invalid }, 'ECO'), false);
  }
  assert.equal(ride.hasGps, false);
  assert.ok(recordGpsSample(ride, { ...fix(0), accuracy: 35, speedMs: 5 }, 'ECO'));
  assert.equal(ride.hasGps, true);
  assert.equal(ride.track.length, 1);
  assert.equal(ride.track[0].x, 0);
  assert.equal(ride.track[0].speed, 18);
  const before = structuredClone(ride);
  for (const point of [fix(0.5), { ...fix(2), timestamp: -2 }, { ...fix(1), lon: 120 }]) {
    assert.equal(recordGpsSample(ride, point, 'TURBO'), false);
  }
  assert.deepEqual(ride, before);
  assert.ok(recordGpsSample(ride, fix(1), 'SPORT'));
  const point = ride.track[1];
  assert.equal(point.mode, 'SPORT');
  assert.equal(point.lat, fix(1).lat);
  assert.equal(point.lon, 116);
  assert.equal(point.t, 3);
  near(point.speed!, 20.015, 0.01);
  near(point.distKm!, 0.01556, 0.00001);
});

test('EMA and cumulative hysteresis suppress vertical noise and credit both directions', () => {
  const ride = newRide(false);
  recordGpsSample(ride, fix(0, null), 'ECO');
  assert.equal(ride.minAltitudeM, null);
  recordGpsSample(ride, fix(1, 320), 'ECO');
  recordGpsSample(ride, fix(2, 324), 'ECO');
  assert.equal(ride.track[2].alt, 321);
  for (let i = 3; i < 100; i++) recordGpsSample(ride, fix(i, 320 + Math.sin(i) * 1.4), 'ECO');
  assert.equal(ride.elevationGainM, 0);
  assert.equal(ride.elevationLossM, 0);
  for (let i = 100; i < 170; i++) recordGpsSample(ride, fix(i, Math.min(360, 320 + (i - 100))), 'TURBO');
  near(ride.elevationGainM!, 40, 2);
  near(ride.maxAltitudeM!, 360, 0.01);
  near(ride.minAltitudeM!, 320, 1);
  for (let i = 170; i < 230; i++) recordGpsSample(ride, fix(i, Math.max(335, 360 - (i - 170))), 'NORM');
  near(ride.elevationLossM!, 25, 2);
  const step = newRide(false);
  recordGpsSample(step, fix(0), 'ECO');
  recordGpsSample(step, fix(1, 328), 'ECO');
  assert.equal(step.elevationGainM, 2);
});

test('Wheel speed, true zero and GPS-only distance share a clock without double counting', () => {
  const ride = newRide(false);
  recordGpsSample(ride, fix(0), 'NORM');
  advanceRide(ride, wheel, 'NORM', 1);
  recordGpsSample(ride, fix(1), 'NORM');
  near(ride.distance, 0.005);
  advanceRide(ride, { ...wheel, speed: 0 }, 'NORM', 1);
  recordGpsSample(ride, fix(2), 'NORM');
  near(ride.distance, 0.005);
  advanceRide(ride, { ...idle, usingGps: true, speed: 20 }, 'SPORT', 1);
  recordGpsSample(ride, fix(3), 'SPORT');
  near(ride.distance, 0.005 + haversineKm(fix(2).lat, 116, fix(3).lat, 116));
  assert.equal(ride.track.length, 4);
  assert.equal(ride.duration, 3);
  assert.equal(ride.maxSpeed, 20);
  assert.equal(ride.assistSeconds.SPORT, 1);
  near(ride.avgCadence, 140 / 3);
  const distance = ride.distance;
  ride.paused = true;
  advanceRide(ride, wheel, 'SPORT', 3);
  assert.equal(recordGpsSample(ride, fix(9), 'NORM'), false);
  delete ride.gps;
  ride.paused = false;
  recordGpsSample(ride, fix(100, 400), 'NORM');
  assert.equal(ride.distance, distance);
  assert.equal(ride.track.at(-1)?.breakBefore, true);
  assert.equal(ride.elevationGainM, 0);
  finishRide(ride);
  assert.equal(ride.gps, undefined);
  near(ride.splits![0].durationSec, 3);
});

test('Live GPS overrides estimates, never overrides a streaming zero, and expires while stationary', () => {
  const ride = newRide(false);
  recordGpsSample(ride, { ...fix(1), speedMs: 6 }, 'SPORT');
  assert.equal(withGpsSpeed(wheel, ride, false, 2000).speed, 21.6);
  assert.equal(withGpsSpeed({ ...wheel, speed: 0 }, ride, true, 2000).speed, 0);
  assert.equal(withGpsSpeed(idle, ride, false, 6000).speed, 0);
  assert.equal(withGpsSpeed(wheel, ride, false, 6000), wheel);
  ride.paused = true;
  assert.equal(withGpsSpeed(idle, ride, false, 2000), idle);
});

test('Thinning preserves endpoints and both sides of assist changes over hours', () => {
  const ride = newRide(false);
  for (let i = 0; i <= 8200; i++) {
    recordGpsSample(ride, fix(i), i < 800 ? 'ECO' : i < 4300 ? 'SMART' : 'SPORT');
    assert.ok(ride.track.length <= 1800);
  }
  assert.equal(ride.track[0].lat, fix(0).lat);
  assert.equal(ride.track.at(-1)?.lat, fix(8200).lat);
  for (const index of [799, 800, 4299, 4300]) assert.ok(ride.track.some(p => p.t === index));
  near(ride.distance, haversineKm(40, 116, fix(8200).lat, 116));
});

test('Splits interpolate boundaries, partial segment and distance-weighted dominant mode', () => {
  const track: TrackPoint[] = [
    { x: 0, y: 0, distKm: 0, t: 0, alt: 100, mode: 'ECO' },
    { x: 1, y: 0, distKm: 0.75, t: 90, alt: 115, mode: 'ECO' },
    { x: 2, y: 0, distKm: 2.25, t: 390, alt: 85, mode: 'SPORT' },
    { x: 3, y: 0, distKm: 2.75, t: 450, alt: 86, mode: 'SMART' },
  ];
  const splits = computeSplits(track);
  assert.deepEqual(splits.map(s => [s.index, s.primaryMode, s.distanceKm, s.elevDeltaM]), [
    [1, 'ECO', 1, 10], [2, 'SPORT', 1, -20], [3, 'SMART', 0.75, -4],
  ]);
  for (const [i, s] of splits.entries()) {
    near(s.durationSec, [140, 200, 110][i]);
    near(s.avgSpeedKmh, 3600 * s.distanceKm / s.durationSec);
  }
  const miles = computeSplits(track, 'mi');
  assert.equal(miles.length, 2);
  near(miles[0].distanceKm, 1.609344);
  near(miles[0].durationSec, 90 + 200 * (1.609344 - 0.75));
  near(miles[1].distanceKm, 2.75 - 1.609344);
  assert.deepEqual(computeSplits([{ x: 0, y: 0 }, { x: 1, y: 1 }]), []);
  assert.equal(computeSplits([track[0], { x: 0, y: 1, distKm: 2, t: 120 }]).length, 2);
});

test('Demo includes elevation and splits, legacy and GPS-free real rides never claim measured altitude', () => {
  const ride = newRide(true);
  for (let i = 0; i < 500; i++) advanceRide(ride, wheel, i < 200 ? 'ECO' : 'SPORT', 1);
  finishRide(ride);
  assert.equal(ride.splits?.length, 3);
  assert.ok(ride.elevationGainM! > 10 && ride.elevationLossM! > 10);
  assert.deepEqual(ride.splits?.map(s => s.primaryMode), ['ECO', 'SPORT', 'SPORT']);
  const live = newRide(false);
  advanceRide(live, wheel, 'SPORT', 120);
  assert.equal(live.minAltitudeM, null);
  assert.equal(live.hasGps, false);
});

test('Sample matches the altitude profile and mode bars, route preserves scale across segments', () => {
  const { track } = sample;
  assert.equal(sample.splits?.length, 16);
  near(sample.splits!.reduce((n, s) => n + s.durationSec, 0), sample.duration);
  near(sample.splits!.at(-1)!.distanceKm, 0.48);
  near(track.reduce((n, p, i) => i ? n + Math.max(0, p.alt! - track[i-1].alt!) : n, 0), 186);
  near(track.reduce((n, p, i) => i ? n + Math.max(0, track[i-1].alt! - p.alt!) : n, 0), 154);
  const modes = ['ECO', 'NORM', 'SPORT', 'TURBO', 'NORM', 'ECO'];
  assert.deepEqual(routeGeometry(track).segments.map(s => s.mode), modes);
  const profile = altitudeGeometry(track, 320, 468);
  assert.deepEqual(profile.bars.map(b => b.mode), modes);
  near(profile.bars.at(-1)!.end, 300);
  const { points } = routeGeometry([{ x: 0, y: 0 }, { x: 40, y: -20 }]);
  near((points[1].x - points[0].x) / (points[0].y - points[1].y), 2);
  near(points[0].x + points[1].x, 320);
});

const prefs = { unit: 'km', assistMode: 'SPORT', vehicleName: '远山' } as const;
const data = { speed: 28.41, soc: 81.8 };
const payload = buildLiveActivityPayload(prefs, sample, data);

test('Live Activity formats a single coherent metric, imperial and paused state', () => {
  assert.deepEqual(payload, {
    vehicleName: '远山', speedText: '28.4', unit: 'km/h', assistMode: 'SPORT', assistLevel: 'L3',
    accentHex: '#F59E0B', distanceText: '15.48', distanceUnit: 'km', durationText: '00:38:40',
    elevationGainM: 186, batterySoc: 82, paused: false,
  });
  const imperial = buildLiveActivityPayload({ ...prefs, unit: 'mi' }, sample, data);
  assert.equal(imperial.speedText, '17.7');
  assert.equal(imperial.unit, 'mi/h');
  assert.equal(imperial.distanceText, '9.62');
  assert.equal(imperial.distanceUnit, 'mi');
  const paused = buildLiveActivityPayload(prefs, { ...sample, paused: true }, { speed: 13, soc: 101 });
  assert.equal(paused.paused, true);
  assert.equal(paused.speedText, '0.0');
  assert.equal(paused.batterySoc, 100);
});

test('Activity lifecycle throttles readings but immediately publishes mode and pause changes', async () => {
  const events: string[] = [];
  const activity = new RideActivityController({
    start: async () => { events.push('start'); return 'id'; },
    update: async p => { events.push(p.paused ? 'paused' : p.assistMode); return true; },
    end: async () => { events.push('end'); return true; },
  });
  await activity.publish(payload, 0);
  assert.equal(activity.isActive, true);
  await activity.publish(payload, 999);
  await activity.publish(payload, 1000);
  const eco = { ...payload, assistMode: 'ECO' };
  await activity.publish(eco, 1100);
  await activity.publish({ ...eco, paused: true }, 1150);
  await activity.publish(eco, 1300);
  await activity.stop();
  await activity.stop();
  assert.deepEqual(events, ['start', 'SPORT', 'ECO', 'paused', 'ECO', 'end']);
  assert.equal(activity.isActive, false);
});

test('Ending while a native start is pending never leaves a stale activity', async () => {
  let resolve!: (id: string) => void;
  const start = new Promise<string>(done => { resolve = done; });
  const events: string[] = [];
  const activity = new RideActivityController({
    start: async () => { events.push('start'); return start; },
    update: async () => { events.push('update'); return true; },
    end: async () => { events.push('end'); return true; },
  });
  void activity.publish(payload);
  await Promise.resolve();
  const stop = activity.stop();
  resolve('late');
  await stop;
  assert.equal(activity.isActive, false);
  assert.deepEqual(events, ['start', 'end']);
});

test('Widget and bridge share the exact ActivityKit schema and all dynamic payload fields', () => {
  const attrs = readFileSync('targets/live-activity/EBikeRideAttributes.swift', 'utf8');
  assert.equal(readFileSync('modules/ebike-live-activity/ios/EBikeRideAttributes.swift', 'utf8'), attrs);
  for (const key of Object.keys(payload)) assert.ok(attrs.includes('public var ' + key + ':'));
});

test('A late GPS fix retains the wheel-measured start of the first split', () => {
  const ride = newRide(false);
  advanceRide(ride, wheel, 'ECO', 100);
  recordGpsSample(ride, fix(100), 'ECO');
  advanceRide(ride, wheel, 'ECO', 100);
  recordGpsSample(ride, fix(200), 'ECO');
  finishRide(ride);
  assert.equal(ride.splits!.length, 1);
  near(ride.splits![0].distanceKm, 1);
  near(ride.splits![0].durationSec, 200);
});

test('v1 storage round-trips legacy and large GPS tracks and expires only evicted rides', async () => {
  const legacy = { startedAt: 123, track: [{ x: 1, y: 2 }, { x: 2, y: 4 }] };
  const key = '@motinova/preferences/v1';
  const records = new Map([[key, JSON.stringify({ rideHistory: [legacy], unit: 'mi' })]]);
  const storage = {
    getItem: async (k: string) => records.get(k) ?? null,
    setItem: async (k: string, v: string) => { records.set(k, v); },
    removeItem: async (k: string) => { records.delete(k); },
  };
  const repository = new RideStorage(storage);
  const defaults = { rideHistory: [sample], unit: 'km', gpsEnabled: true, liveActivityEnabled: true };
  const loaded = await repository.load(defaults);
  assert.deepEqual(loaded.rideHistory, [legacy]);
  assert.equal(loaded.unit, 'mi');
  assert.ok(loaded.gpsEnabled && loaded.liveActivityEnabled);
  const ride = newRide(false);
  for (let i = 0; i < 1500; i++) {
    if (i) advanceRide(ride, idle, 'NORM', 1);
    recordGpsSample(ride, fix(i), 'NORM');
  }
  finishRide(ride);
  const next = { ...loaded, rideHistory: [ride, ...loaded.rideHistory] };
  await repository.save(next);
  assert.equal(records.size, 2);
  assert.ok(records.get(key)!.length < 5000);
  const reopened = new RideStorage(storage);
  assert.deepEqual(await reopened.load(defaults), JSON.parse(JSON.stringify(next)));
  await reopened.save(loaded);
  assert.equal(records.size, 1);
  assert.ok(records.has(key));
});
