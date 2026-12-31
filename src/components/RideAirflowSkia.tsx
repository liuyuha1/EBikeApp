import { Canvas, Path, usePathValue } from '@shopify/react-native-skia';
import { memo, useCallback } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { useDerivedValue, useFrameCallback, useSharedValue, type FrameInfo, type SharedValue } from 'react-native-reanimated';
import type { SceneTone } from '../theme/tokens';

interface AirflowProps {
  speed: SharedValue<number>;
  paused: boolean;
  tone: SceneTone;
}
const palette = {
  day: ['#E6FBFF', '#C1F2FF', '#FFFFFF'],
  warm: ['#FFE9AC', '#FFCCA0', '#FFFAEF'],
  night: ['#90CFFF', '#A8F9FA', '#E3F4FF'],
};

// Batch similar strokes to keep the native draw list small. Each stream follows
// a segment of a quadratic arc from the horizon toward the edge of the display.
function Streams({ group, travel, strength, color, width, height }: {
  group: number; travel: SharedValue<number>; strength: SharedValue<number>;
  color: string; width: number; height: number;
}) {
  const path = usePathValue(p => {
    'worklet';
    const distance = travel.value;
    for (let i = group; i < 26; i += 3) {
      const side = i % 2 ? 1 : -1;
      const lane = Math.floor(i / 2);
      const phase = (i * 0.618034 + distance * (0.8 + (i % 5) * 0.124) / (width * 0.66)) % 1;
      const x0 = width * (0.5 + side * 0.13);
      const y0 = height * (0.495 + (lane - 6) * 0.009);
      const dx = side * width * 0.55;
      const dy = height * (lane - 4) * 0.043;
      const bend = (lane % 3 - 1) * height * 0.035;
      const a = phase;
      const b = Math.min(1, phase + (0.09 + group * 0.047) * Math.min(1, phase * 7));
      const ya = y0 + dy * a * a + bend * a;
      p.moveTo(x0 + dx * a, ya);
      p.quadTo(x0 + dx * (a + b) / 2, ya + (dy * a + bend / 2) * (b - a),
        x0 + dx * b, y0 + dy * b * b + bend * b);
    }
  });
  const stroke = useDerivedValue(() => 0.48 + group * 0.23 + strength.value * 1.15);
  const opacity = useDerivedValue(() => strength.value * (0.25 + group * 0.16));
  return <Path style="stroke" path={path} color={color} strokeWidth={stroke} strokeCap="round" opacity={opacity} />;
}

export const RideAirflowSkia = memo(function RideAirflowSkia({ speed, paused, tone }: AirflowProps) {
  const { width, height } = useWindowDimensions();
  const travel = useSharedValue(0);
  const strength = useDerivedValue(() => Math.min(1, Math.max(0, speed.value / 36)));
  useFrameCallback(useCallback(({ timeSincePreviousFrame }: FrameInfo) => {
    'worklet';
    if (paused || speed.value <= 0 || !timeSincePreviousFrame) return;
    travel.set(travel.get() + (26 + speed.value * 5.2) * Math.min(timeSincePreviousFrame, 50) / 1000);
  }, [paused, speed, travel]));
  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      {palette[tone].map((color, group) => (
        <Streams key={group} {...{ color, group, width, height, travel, strength }} />
      ))}
    </Canvas>
  );
});

export default RideAirflowSkia;
