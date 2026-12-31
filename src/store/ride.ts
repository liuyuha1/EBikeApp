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

export type TrackPoint = { x: number; y: number };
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
}

export function newRide(simulated: boolean): RideSession {
  return {
    startedAt: Date.now(), simulated, paused: false, duration: 0, distance: 0,
    maxSpeed: 0, avgSpeed: 0, avgCadence: 0,
    assistSeconds: { OFF: 0, ECO: 0, NORM: 0, SPORT: 0, TURBO: 0, SMART: 0 },
    track: [{ x: 0, y: 0 }],
  };
}

// Synthetic route coordinates only. No location permission or geographic claims.
export function advanceRide(ride: RideSession, data: Reading, mode: AssistMode, dt: number) {
  if (ride.paused || dt <= 0 || data.source === 'offline' || !data.hasWheel) return;
  ride.avgCadence += (data.cadence - ride.avgCadence) * dt / (ride.duration + dt);
  ride.duration += dt;
  ride.assistSeconds[mode] += dt;
  ride.distance += data.speed * dt / 3600;
  ride.maxSpeed = Math.max(data.speed, ride.maxSpeed);
  ride.avgSpeed = ride.distance * 3600 / ride.duration;
  const d = ride.distance * 1000;
  const last = ride.track[ride.track.length - 1];
  if (d - last.x >= 4) {
    ride.track = [...ride.track, { x: d, y: 15 * Math.sin(d / 17) + 42 * Math.sin(d / 63) + 6 * Math.sin(d / 8) }];
    if (ride.track.length > 1200) ride.track = ride.track.filter((_, i) => i % 2 === 0);
  }
}

export const distanceIn = (km: number, unit: 'km' | 'mi') => unit === 'mi' ? km / 1.609344 : km;
export function durationText(s: number) {
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, Math.floor(s) % 60]
    .map(n => String(n).padStart(2, '0')).join(':');
}
