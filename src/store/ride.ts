import type { AssistMode } from '../theme/tokens';
import { estimateBatterySoc, type TelemetryRingBuffer } from '../protocol/ebikeProtocol';

export interface Reading {
  speed: number;
  vbus: number;
  iq: number;
  power: number;
  cadence: number;
  temp: number | null;
  hz: number;
  soc: number;
  range: number;
  source: 'demo' | 'live' | 'offline';
  hasWheel: boolean;
  usingGps?: boolean;
}

export const idle: Reading = {
  speed: 0, vbus: 0, iq: 0, power: 0, cadence: 0, temp: null, hz: 0, soc: 0, range: 0,
  source: 'offline', hasWheel: false,
};

const rangeKm = { OFF: 0, ECO: 122, NORM: 94, SPORT: 76, TURBO: 56, SMART: 89 };
export function reading(input: Omit<Reading, 'range' | 'soc'>, mode: AssistMode): Reading {
  const soc = estimateBatterySoc(input.vbus);
  return { ...input, soc, range: Math.round(rangeKm[mode] * soc / 100) };
}

const cruise = { OFF: 15, ECO: 19, NORM: 22, SPORT: 26, TURBO: 31, SMART: 24 };
export class Simulator {
  private speed = 0;
  private elapsed = 0;
  private phase = 0;
  private energyWh = 0;
  private row = new Array<number>(8);

  sample(mode: AssistMode, seconds: number, riding: boolean, ring?: TelemetryRingBuffer): Reading {
    if (riding) this.elapsed += seconds;
    const t = this.elapsed;
    const grade = Math.sin(t * 0.18) + 0.35 * Math.sin(t * 0.57);
    const coast = Math.max(0, Math.sin(t * 0.091 - 1.9)) ** 8;
    const target = riding ? (cruise[mode] - grade * 3 + Math.sin(t * 0.71)) * (1 - coast * 0.64) : 0;
    const before = this.speed;
    this.speed = riding ? target + (before - target) * Math.exp(-seconds / 2.8) : 0;
    const iq = !riding || mode === 'OFF' ? 0 : Math.max(0, (cruise[mode] - 14) * 0.55 + grade * 2
      + (target - this.speed) * 0.32 + 0.4 * Math.sin(8 * t) - coast * 12);
    const vbus = Math.max(31, 40.1 - this.energyWh / 51 - iq * 0.047);
    const power = vbus * iq * Math.min(0.87, this.speed / 34);
    this.energyWh += power * seconds / 3600;
    const cadence = riding ? Math.round((50 + this.speed + grade * 4) * Math.min(1, t) * (1 - coast)) : 0;
    // Simulate the 8 FOC slots at 1 kHz in batches, without allocating per sample.
    if (ring) {
      const rpm = this.speed * 94;
      const row = this.row;
      for (let n = 0; n < Math.round(seconds * 1000); n++) {
        this.phase = (this.phase + rpm * Math.PI / 30000) % (2 * Math.PI);
        row[0] = iq * Math.sin(this.phase);
        row[1] = iq * Math.sin(this.phase - 2.0943951);
        row[2] = -row[0] - row[1];
        row[3] = iq * 0.01 * Math.cos(this.phase * 6);
        row[4] = iq + row[3];
        row[5] = iq;
        row[6] = vbus;
        row[7] = rpm;
        ring.push(row);
      }
    }
    return reading({ speed: this.speed, iq, power, cadence, vbus, hz: 1000, source: 'demo',
      hasWheel: true, temp: 24 + (1 - Math.exp(-t / 100)) * 13 + grade }, mode);
  }
}

export interface TrackPoint {
  x: number;
  y: number;
  lat?: number;
  lon?: number;
  alt?: number;
  speed?: number;
  distKm?: number;
  t?: number;
  mode?: AssistMode;
  breakBefore?: boolean;
}

export interface GpsSample {
  lat: number;
  lon: number;
  alt?: number | null;
  accuracy?: number | null;
  speedMs?: number | null;
  timestamp: number; // Unix milliseconds
}

export interface RideSplit {
  index: number;
  distanceKm: number;
  durationSec: number;
  avgSpeedKmh: number;
  elevDeltaM: number;
  primaryMode: AssistMode;
}

export interface RideSession {
  startedAt: number;
  paused: boolean;
  simulated: boolean;
  distance: number;
  duration: number;
  maxSpeed: number;
  avgSpeed: number;
  avgCadence: number;
  assistSeconds: Record<AssistMode, number>;
  track: TrackPoint[];
  hasGps?: boolean;
  elevationGainM?: number;
  elevationLossM?: number;
  minAltitudeM?: number | null;
  maxAltitudeM?: number | null;
  splits?: RideSplit[];
  // Discarded on pause / stop. The next fix seeds a disconnected segment.
  gps?: { timestamp: number; anchor?: number; wheelSec: number; fallbackSec: number };
}

export function newRide(simulated: boolean): RideSession {
  return {
    startedAt: Date.now(), simulated, paused: false, duration: 0, distance: 0,
    maxSpeed: 0, avgSpeed: 0, avgCadence: 0,
    assistSeconds: { OFF: 0, ECO: 0, NORM: 0, SPORT: 0, TURBO: 0, SMART: 0 },
    hasGps: false, elevationGainM: 0, elevationLossM: 0, minAltitudeM: null, maxAltitudeM: null,
    splits: [], track: [{ x: 0, y: 0, t: 0, distKm: 0 }],
  };
}

const rad = Math.PI / 180;
const longitudeDelta = (a: number, b: number) => Math.abs(a - b) <= 180 ? a - b : (a - b + 540) % 360 - 180;

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const a = Math.sin((lat2 - lat1) * rad / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin((lon2 - lon1) * rad / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function projectGpsPoint(lat: number, lon: number, originLat: number, originLon: number) {
  return {
    x: longitudeDelta(lon, originLon) * 111320 * Math.cos(originLat * rad),
    y: -(lat - originLat) * 111320,
  };
}

// Prefer dropping close, nearly collinear points. Repeatedly halving the entire
// route would erase the first hours of a long ride much faster than the last.
function appendPoint(ride: RideSession, point: TrackPoint) {
  const track = [...ride.track, point];
  if (track.length <= 1800) {
    ride.track = track;
    return;
  }
  const costs = [];
  for (let i = 1; i < track.length - 1; i++) {
    const a = track[i - 1], b = track[i], c = track[i + 1];
    if (b.breakBefore || c.breakBefore || a.mode !== b.mode || b.mode !== c.mode) continue;
    const span = Math.hypot(c.x - a.x, c.y - a.y);
    const area = Math.abs((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
    const relief = Math.abs((a.alt ?? 0) + (c.alt ?? 0) - 2 * (b.alt ?? 0));
    costs.push({ i, cost: span + Math.sqrt(area) * 4 + relief * 8 });
  }
  const drop = new Set<number>();
  for (const { i } of costs.sort((a, b) => a.cost - b.cost)) {
    if (!drop.has(i - 1) && !drop.has(i + 1)) drop.add(i);
    if (drop.size === 450) break;
  }
  // Every point is a transition in the pathological case.
  if (!drop.size) drop.add(1);
  ride.track = track.filter((_, i) => !drop.has(i));
}

function creditAltitude(ride: RideSession, alt: number, anchor = alt, deadband = 0) {
  ride.minAltitudeM = Math.min(ride.minAltitudeM ?? alt, alt);
  ride.maxAltitudeM = Math.max(ride.maxAltitudeM ?? alt, alt);
  const delta = alt - anchor;
  if (Math.abs(delta) < deadband) return anchor;
  ride.elevationGainM = (ride.elevationGainM ?? 0) + Math.max(0, delta);
  ride.elevationLossM = (ride.elevationLossM ?? 0) + Math.max(0, -delta);
  return alt;
}

export function recordGpsSample(ride: RideSession, sample: GpsSample, mode: AssistMode): boolean {
  const { lat, lon, accuracy, timestamp, speedMs } = sample;
  if (ride.paused || !Number.isFinite(lat) || Math.abs(lat) > 90 || !Number.isFinite(lon) || Math.abs(lon) > 180 ||
      !Number.isFinite(timestamp) || (accuracy != null && (!Number.isFinite(accuracy) || accuracy < 0 || accuracy > 35))) return false;

  const gps = ride.gps;
  const last = ride.track[ride.track.length - 1];
  let implied = 0;
  let t = ride.duration;
  if (gps && last.lat != null && last.lon != null) {
    const seconds = (timestamp - gps.timestamp) / 1000;
    const km = haversineKm(last.lat, last.lon, lat, lon);
    if (seconds <= 0 || km < 0.003) return false;
    implied = km * 3600 / seconds;
    if (implied > 120) return false;
    // Wheel distance is integrated at UI cadence. Only credit the fraction of
    // this leg with no controller speed. A measured zero counts as wheel data.
    const total = gps.wheelSec + gps.fallbackSec;
    ride.distance += km * (total ? gps.fallbackSec / total : 1);
    if (!total) t = (last.t ?? 0) + seconds;
    if (ride.duration) ride.avgSpeed = ride.distance * 3600 / ride.duration;
  }
  if (!ride.hasGps) {
    ride.track = [];
    ride.elevationGainM = ride.elevationLossM = 0;
    ride.minAltitudeM = ride.maxAltitudeM = null;
    ride.hasGps = true;
  }
  const origin = ride.track[0];
  const xy = projectGpsPoint(lat, lon, origin?.lat ?? lat, origin?.lon ?? lon);
  const speed = speedMs != null && speedMs >= 0 && speedMs * 3.6 <= 120 ? speedMs * 3.6 : implied;
  const previous = gps ? last.alt : undefined;
  const alt = sample.alt != null && Number.isFinite(sample.alt)
    ? previous == null ? sample.alt : previous + 0.25 * (sample.alt - previous)
    : previous;
  const anchor = alt == null ? undefined : creditAltitude(ride, alt, gps?.anchor, 2);
  ride.gps = { timestamp, anchor, wheelSec: 0, fallbackSec: 0 };
  appendPoint(ride, { ...xy, lat, lon, alt, speed, t, distKm: ride.distance, mode,
    ...(origin && !gps ? { breakBefore: true } : {}) });
  return true;
}

const rollingAltitude = (m: number) => 320 + 11 * Math.sin(m / 238) + 2 * Math.sin(m / 45) + 24 * Math.sin(m / 1280);

// Keep true wheel speed (even a standstill) ahead of GPS. Prefer a recent
// fix over a stat or motor RPM estimate, and expire the speed between fixes.
export function withGpsSpeed(data: Reading, ride: RideSession, wheelStreaming: boolean, now: number): Reading {
  if (wheelStreaming || !ride.gps || ride.paused) return data;
  const fresh = now - ride.gps.timestamp < 4000;
  if (!fresh && data.hasWheel) return data;
  return { ...data, usingGps: true, hasWheel: false,
    speed: fresh ? ride.track[ride.track.length - 1]?.speed ?? 0 : 0 };
}

export function advanceRide(ride: RideSession, data: Reading, mode: AssistMode, dt: number) {
  const wheel = data.source !== 'offline' && data.hasWheel && !data.usingGps;
  if (ride.paused || !Number.isFinite(dt) || dt <= 0 || (!wheel && !ride.hasGps)) return;
  ride.avgCadence += (data.cadence - ride.avgCadence) * dt / (ride.duration + dt);
  ride.duration += dt;
  ride.assistSeconds[mode] += dt;
  if (wheel) ride.distance += data.speed * dt / 3600;
  if (ride.gps) ride.gps[wheel ? 'wheelSec' : 'fallbackSec'] += dt;
  ride.maxSpeed = Math.max(data.speed, ride.maxSpeed);
  ride.avgSpeed = ride.distance * 3600 / ride.duration;
  if (ride.hasGps) return;
  const d = ride.distance * 1000;
  const last = ride.track[ride.track.length - 1];
  if (d - last.x >= 4) {
    const alt = ride.simulated ? rollingAltitude(d) : undefined;
    if (ride.track.length === 1) {
      const start = ride.simulated ? rollingAltitude(0) : undefined;
      ride.track = [{ ...last, mode, alt: start, speed: 0 }];
      if (start != null) creditAltitude(ride, start);
    }
    if (alt != null) creditAltitude(ride, alt, ride.track[ride.track.length - 1].alt);
    appendPoint(ride, { x: d, y: 15 * Math.sin(d / 17) + 42 * Math.sin(d / 63) + 6 * Math.sin(d / 8),
      alt, speed: data.speed, distKm: ride.distance, t: ride.duration, mode });
  }
}

const mile = 1.609344;
export const distanceIn = (km: number, unit: 'km' | 'mi') => unit === 'mi' ? km / mile : km;

// A point describes the interval just ridden. Apportion each leg across
// boundaries by distance, including the final fraction of a km or mile.
export function computeSplits(track: TrackPoint[], unit: 'km' | 'mi' = 'km'): RideSplit[] {
  const length = unit === 'mi' ? mile : 1;
  const result: RideSplit[] = [];
  const weights = new Map<AssistMode, number>();
  let distanceKm = 0, durationSec = 0, elevDeltaM = 0;
  function finish() {
    if (distanceKm < 1e-9) return;
    let primaryMode: AssistMode = 'OFF', most = 0;
    for (const [mode, km] of weights) {
      if (km > most) { primaryMode = mode; most = km; }
    }
    result.push({ index: result.length + 1, distanceKm, durationSec, elevDeltaM, primaryMode,
      avgSpeedKmh: durationSec > 0 ? distanceKm * 3600 / durationSec : 0 });
    distanceKm = durationSec = elevDeltaM = 0;
    weights.clear();
  }
  // The first GPS fix can arrive after the wheel has already measured part
  // of the first kilometre. Keep that time and distance in the split.
  for (let i = 0; i < track.length; i++) {
    const a: TrackPoint = track[i - 1] ?? { x: 0, y: 0, distKm: 0, t: 0 }, b = track[i];
    if (a.distKm == null || b.distKm == null || a.t == null || b.t == null) continue;
    const km = b.distKm - a.distKm, seconds = b.t - a.t;
    if (!Number.isFinite(km) || !Number.isFinite(seconds) || km < 0 || seconds < 0) continue;
    if (!km) { durationSec += seconds; continue; }
    const delta = !b.breakBefore && a.alt != null && b.alt != null ? b.alt - a.alt : 0;
    const mode = b.mode ?? a.mode ?? 'OFF';
    let remaining = km;
    while (remaining > 1e-9) {
      const slice = Math.min(length - distanceKm, remaining);
      weights.set(mode, (weights.get(mode) ?? 0) + slice);
      durationSec += seconds * (slice / km);
      elevDeltaM += delta * (slice / km);
      distanceKm += slice;
      remaining -= slice;
      if (length - distanceKm < 1e-9) finish();
    }
  }
  finish();
  return result;
}

export function finishRide(ride: RideSession) {
  delete ride.gps;
  const last = ride.track[ride.track.length - 1];
  if (last?.distKm != null && ride.track.length > 1) {
    // Include the final few metres and stopped time since the last recorded fix.
    ride.track = [...ride.track.slice(0, -1), { ...last, t: ride.duration, distKm: ride.distance }];
  }
  ride.splits = computeSplits(ride.track);
}

export function durationText(s: number) {
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, Math.floor(s) % 60]
    .map(n => String(n).padStart(2, '0')).join(':');
}
