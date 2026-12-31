import type { LiveActivityPayload } from '../../modules/ebike-live-activity/types';
import { modeFor, type AssistMode } from '../theme/tokens';
import { distanceIn, durationText, type Reading, type RideSession } from './ride';

export function buildLiveActivityPayload(
  { vehicleName, assistMode, unit }: { vehicleName: string; assistMode: AssistMode; unit: 'km' | 'mi' },
  ride: Pick<RideSession, 'distance' | 'duration' | 'paused' | 'elevationGainM'>,
  telemetry: Pick<Reading, 'speed' | 'soc'>,
): LiveActivityPayload {
  const mode = modeFor(assistMode);
  return {
    vehicleName, assistMode, assistLevel: mode.level, accentHex: mode.color,
    speedText: distanceIn(ride.paused ? 0 : telemetry.speed, unit).toFixed(1),
    unit: unit + '/h', distanceUnit: unit, distanceText: distanceIn(ride.distance, unit).toFixed(2),
    durationText: durationText(ride.duration), paused: ride.paused,
    elevationGainM: Math.round(ride.elevationGainM ?? 0),
    batterySoc: Math.max(0, Math.min(100, Math.round(telemetry.soc))),
  };
}

interface ActivityBridge {
  start(payload: LiveActivityPayload): Promise<string | null>;
  update(payload: LiveActivityPayload): Promise<boolean>;
  end(): Promise<boolean>;
}

// ActivityKit operations must remain ordered even if the rider ends a ride
// while the native start is still pending, then immediately begins another.
export class RideActivityController {
  private queue = Promise.resolve();
  private last?: LiveActivityPayload;
  private sentAt = 0;
  private active = false;
  private generation = 0;

  constructor(private bridge: ActivityBridge) {}

  get isActive() { return this.active; }

  publish(payload: LiveActivityPayload, now = Date.now()) {
    const previous = this.last;
    if (previous && previous.assistMode === payload.assistMode && previous.paused === payload.paused &&
        now - this.sentAt < 1000) return this.queue;
    this.last = payload;
    this.sentAt = now;
    const generation = this.generation;
    this.queue = this.queue.then(async () => {
      if (generation !== this.generation) return;
      const active = previous ? this.active && await this.bridge.update(payload) : !!await this.bridge.start(payload);
      if (generation === this.generation) this.active = active;
    });
    return this.queue;
  }

  stop() {
    if (!this.last) return this.queue;
    this.generation++;
    this.last = undefined;
    this.active = false;
    this.queue = this.queue.then(async () => { await this.bridge.end(); });
    return this.queue;
  }
}
