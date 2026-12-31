import type { TrackPoint } from './ride';
import type { AssistMode } from '../theme/tokens';

export type RouteSegment = { d: string; mode?: AssistMode; start: number; length: number };

export function routeGeometry(track: TrackPoint[]) {
  const xs = track.map(p => p.x), ys = track.map(p => p.y);
  const minX = Math.min(...xs), minY = Math.min(...ys);
  const width = Math.max(...xs) - minX, height = Math.max(...ys) - minY;
  const scale = Math.min(280 / (width || 1), 122 / (height || 1));
  const points = track.map(({ x, y }) => ({
    x: 160 + (x - minX - width / 2) * scale, y: 78 + (y - minY - height / 2) * scale,
  }));
  const segments: RouteSegment[] = [];
  let length = 0;
  const coords = (p: { x: number; y: number }) => p.x.toFixed(2) + ' ' + p.y.toFixed(2);
  for (let i = 1; i < points.length; i++) {
    if (track[i].breakBefore) continue;
    const a = points[i - 1], b = points[i];
    const span = Math.hypot(b.x - a.x, b.y - a.y);
    if (!span) continue;
    const mode = track[i].mode ?? track[i - 1].mode;
    let segment = segments[segments.length - 1];
    if (!segment || segment.mode !== mode || track[i - 1].breakBefore) {
      segment = { d: 'M' + coords(a), start: length, length: 0, mode };
      segments.push(segment);
    }
    segment.d += 'L' + coords(b);
    segment.length += span;
    length += span;
  }
  return { points, segments, length };
}

export function altitudeGeometry(track: TrackPoint[], min: number, max: number) {
  const total = track[track.length - 1]?.distKm ?? 0;
  const bars: { x: number; end: number; mode: AssistMode }[] = [];
  let line = '', area = '', first = 0, last = 0;
  function close() {
    if (area) area += 'L' + last + ' 100L' + first + ' 100Z';
  }
  let drawing = false;
  for (const p of track) {
    if (p.alt == null || p.distKm == null || !total || p.breakBefore) {
      if (drawing) close();
      drawing = false;
      if (p.alt == null || p.distKm == null || !total) continue;
    }
    const x = 300 * p.distKm / total;
    const y = max === min ? 50 : 92 - 84 * (p.alt - min) / (max - min);
    const pen = (drawing ? 'L' : 'M') + x.toFixed(2) + ' ' + y.toFixed(2);
    area += pen;
    line += pen;
    if (!drawing) first = x;
    else if (p.mode) {
      const bar = bars[bars.length - 1];
      if (bar && bar.mode === p.mode && bar.end === last) bar.end = x;
      else bars.push({ x: last, end: x, mode: p.mode });
    }
    drawing = true;
    last = x;
  }
  if (drawing) close();
  return { line, area, bars };
}
