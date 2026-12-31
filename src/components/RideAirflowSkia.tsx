import { Canvas, Path, usePathValue } from '@shopify/react-native-skia';
import { memo, useCallback } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { useDerivedValue, useFrameCallback, useSharedValue, type FrameInfo, type SharedValue } from 'react-native-reanimated';
import type { SceneTone } from '../theme/tokens';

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
  const { width, height } = useWindowDimensions();
  const travel = useSharedValue(0);
  const flowLevel = useSharedValue(0);
  useFrameCallback(useCallback(({ timeSincePreviousFrame }: FrameInfo) => {
    'worklet';
    const dt = Math.min(timeSincePreviousFrame ?? 0, 50) / 1000;
    const velocity = speed.get();
    const target = !paused && velocity > 0.3 ? 1 : 0;
    const level = flowLevel.get();
    if (!target && !level) return;
    const next = target + (level - target) * Math.exp(-dt * (target ? 3.4 : 4.5));
    flowLevel.set(next < 0.001 ? 0 : next);
    travel.set(travel.get() + dt * next * (26 + Math.min(velocity, 90) * 4.1));
  }, [flowLevel, paused, speed, travel]));

  // Build one native path per frame. All three strokes reuse its 28 contours.
  const ribbons = usePathValue(path => {
    'worklet';
    const distance = travel.value;
    for (const lane of lanes) {
      const span = width + lane.length + 16;
      const x = (lane.offset * span + distance * lane.rate) % span - lane.length - 8;
      const wave = lane.phase + distance * 0.011;
      const y = lane.y * height + lane.amplitude * Math.sin(wave);
      const bend = lane.amplitude * Math.cos(wave * 0.63);
      const end = y + lane.slope * lane.length;
      path.moveTo(x, y);
      path.cubicTo(x + lane.length * 0.33, y + bend, x + lane.length * 0.67, end - bend, x + lane.length, end);
    }
  });
  const opacity = useDerivedValue(() => flowLevel.value * 0.9);
  return <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
    {palette[tone].map((color, i) => <Path key={i} style="stroke" path={ribbons}
      color={color} strokeWidth={[5.4, 1.9, 0.75][i]} strokeCap="round" opacity={opacity} />)}
  </Canvas>;
});
export default RideAirflowSkia;
