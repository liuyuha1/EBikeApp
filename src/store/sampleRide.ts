import type { AssistMode } from '../theme/tokens';
import { computeSplits, newRide, type RideSession } from './ride';

// A fictional lakeside loop. Interpolate the bends, then measure arc length so
// distance, elevation, assist and split boundaries share the same horizontal axis.
const bends = [
  [84, 125], [69, 121], [57, 110], [33, 106], [24, 94], [27, 78], [17, 63],
  [22, 52], [44, 50], [62, 39], [75, 42], [94, 34], [108, 17], [121, 13],
  [139, 20], [147, 35], [166, 36], [182, 29], [208, 34], [225, 23], [243, 27],
  [246, 42], [234, 50], [238, 58], [257, 55], [275, 59], [290, 74], [293, 86],
  [276, 93], [269, 105], [256, 109], [234, 103], [218, 109], [203, 123],
  [187, 122], [169, 107], [154, 104], [146, 113], [129, 114], [115, 126], [100, 127],
];

function spline(i: number, t: number, axis: number) {
  const at = (j: number) => bends[Math.max(0, Math.min(j, bends.length - 1))][axis];
  const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
  return b + 0.5 * t * ((c - a) + t * (2*a - 5*b + 4*c - d + t * (3*b - a - 3*c + d)));
}

const contour = [[0, 320], [64, 348], [95, 334], [165, 392], [194, 380],
  [300, 468], [382, 391], [413, 403], [480, 352]];

function altitude(index: number) {
  const end = contour.findIndex(([at]) => at >= index);
  if (end <= 0) return 320;
  const [a, low] = contour[end - 1], [b, high] = contour[end];
  const x = (index - a) / (b - a);
  const grade = x + 0.018 * Math.sin(x * 8 * Math.PI) + 0.01 * Math.sin(x * 14 * Math.PI);
  return low + (high - low) * (1 - Math.cos(grade * Math.PI)) / 2;
}

function sampleRide(): RideSession {
  const ride = newRide(true);
  const distance = 15.48;
  const duration = 2320;
  let arc = 0, elapsed = 0;
  ride.track = [];
  for (let i = 0; i <= 480; i++) {
    const leg = Math.floor(i / 12);
    const x = spline(leg, i / 12 - leg, 0);
    const y = spline(leg, i / 12 - leg, 1);
    const mode: AssistMode = i < 80 ? 'ECO' : i < 143 ? 'NORM' : i < 243 ? 'SPORT'
      : i < 300 ? 'TURBO' : i < 408 ? 'NORM' : 'ECO';
    const alt = altitude(i);
    const last = ride.track[i - 1];
    const grade = alt - (last?.alt ?? alt);
    const speed = 24 - 3.6 * grade + Math.sin(i / 13) * 2.8 - Math.cos(i / 29) * 2;
    if (last) {
      const delta = Math.hypot(x - last.x, y - last.y);
      arc += delta;
      elapsed += delta / speed;
    }
    ride.track.push({ x, y, mode, alt, speed, distKm: arc, t: elapsed });
  }
  let previous = 0;
  for (const point of ride.track) {
    point.distKm = point.distKm! / arc * distance;
    point.t = point.t! / elapsed * duration;
    ride.assistSeconds[point.mode!] += point.t - previous;
    previous = point.t;
  }
  return { ...ride, startedAt: 0, duration, distance, avgSpeed: distance * 3600 / duration,
    maxSpeed: 36.5, avgCadence: 72, minAltitudeM: 320, maxAltitudeM: 468,
    elevationGainM: 186, elevationLossM: 154, splits: computeSplits(ride.track) };
}

export const sample = sampleRide();
