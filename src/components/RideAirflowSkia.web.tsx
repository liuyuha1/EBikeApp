import { memo, useEffect, useRef } from 'react';
import type { SharedValue } from 'react-native-reanimated';
import type { SceneTone } from '../theme/tokens';
import { observeCanvasSize } from './canvasSize.web';

const strokeWidths = [5.4, 1.9, 0.75];
const palette = {
  day: ['rgba(218,243,255,0.06)', 'rgba(218,243,255,0.19)', 'rgba(255,255,255,0.50)'],
  warm: ['rgba(255,226,184,0.06)', 'rgba(255,226,184,0.20)', 'rgba(255,244,224,0.52)'],
  night: ['rgba(162,245,232,0.045)', 'rgba(162,245,232,0.12)', 'rgba(195,235,255,0.34)'],
};
const lanes = Array.from({ length: 28 }, (_, i) => ({
  y: 0.08 + (i + 0.5) * 0.54 / 28,
  offset: (i * 0.618034 + 0.31) % 1,
  length: 56 + (i * 37 % 95),
  amplitude: 3 + i * 13 % 8,
  slope: (i * 17 % 23 - 11) * 0.003,
  rate: 0.6 + (i * 7 % 16) / 20,
  phase: i * 2.39996,
}));

interface AirflowProps {
  speed: SharedValue<number>;
  paused: boolean;
  tone: SceneTone;
}

export const RideAirflowSkia = memo(function RideAirflowSkia({ speed, paused, tone }: AirflowProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const motion = useRef({ travel: 0, flowLevel: 0 });

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    const state = motion.current;
    let width = 0, height = 0;
    let frame = 0, last = 0;

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      if (!state.flowLevel) return;
      const distance = state.travel;
      ctx.beginPath();
      for (const lane of lanes) {
        const span = width + lane.length + 16;
        const x = (lane.offset * span + distance * lane.rate) % span - lane.length - 8;
        const wave = lane.phase + distance * 0.011;
        const y = lane.y * height + lane.amplitude * Math.sin(wave);
        const bend = lane.amplitude * Math.cos(wave * 0.63);
        const end = y + lane.slope * lane.length;
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(x + lane.length * 0.33, y + bend, x + lane.length * 0.67, end - bend, x + lane.length, end);
      }
      ctx.lineCap = 'round';
      ctx.globalAlpha = state.flowLevel * 0.9;
      palette[tone].forEach((color, i) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = strokeWidths[i];
        ctx.stroke();
      });
    };

    const tick = (now: number) => {
      const dt = last ? Math.min(now - last, 50) / 1000 : 0;
      last = now;
      const velocity = speed.get();
      const target = !paused && velocity > 0.3 ? 1 : 0;
      if (target || state.flowLevel) {
        const next = target + (state.flowLevel - target) * Math.exp(-dt * (target ? 3.4 : 4.5));
        state.flowLevel = next < 0.001 ? 0 : next;
        state.travel += dt * next * (26 + Math.min(velocity, 90) * 4.1);
        draw();
      }
      // A stopped bike can accelerate without a React render.
      if (!paused || state.flowLevel) frame = requestAnimationFrame(tick);
    };
    const disconnect = observeCanvasSize(ctx, (w, h) => {
      width = w;
      height = h;
      draw();
    });
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      disconnect();
    };
  }, [paused, speed, tone]);

  return <canvas ref={canvas} aria-hidden="true" style={{
    position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none',
  }} />;
});

export default RideAirflowSkia;
