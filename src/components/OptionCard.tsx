import { useEffect, useRef, type ComponentType, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, {
  FadeInDown, FadeOutUp, interpolateColor, LinearTransition, useAnimatedStyle, useSharedValue,
  withSequence, withSpring, withTiming, ZoomIn,
} from 'react-native-reanimated';
import { useBikeSettings } from '../store/EbikeContext';
import type { BadgeColors } from '../theme/tokens';
import { CheckIcon, IconBadge, type IconProps } from './Icons';
import { SpringPressable, ui } from './UI';

const layout = LinearTransition.duration(210);
const checkIn = ZoomIn.springify().damping(16).stiffness(300);
const editorIn = FadeInDown.duration(200);
const editorOut = FadeOutUp.duration(140);

type Props = {
  icon: ComponentType<IconProps>; colors: BadgeColors; selected: boolean; disabled: boolean;
  onPress: () => void; children: ReactNode; inactive: ReactNode; editor?: ReactNode; radio?: boolean;
};

export function OptionCard({ icon, colors, selected, disabled, onPress, children, inactive, editor, radio }: Props) {
  const { theme, dark, reduceMotion } = useBikeSettings();
  const progress = useSharedValue(Number(selected));
  const scale = useSharedValue(1);
  const previous = useRef(selected);
  useEffect(() => {
    progress.set(reduceMotion ? Number(selected) : withTiming(Number(selected), { duration: 190 }));
    if (selected && !previous.current && !reduceMotion) {
      scale.set(withSequence(
        withTiming(0.985, { duration: 50 }),
        withSpring(1.01, { damping: 18, stiffness: 420, mass: 0.5, overshootClamping: true }),
        withSpring(1, { damping: 18, stiffness: 330, mass: 0.5 }),
      ));
    } else {
      scale.set(1);
    }
    previous.current = selected;
  }, [progress, reduceMotion, scale, selected]);
  const accent = colors[1];
  const selection = useAnimatedStyle(() => ({
    borderColor: interpolateColor(progress.value, [0, 1], [theme.cardBorder, accent]),
    backgroundColor: interpolateColor(progress.value, [0, 1], [theme.card, accent + (dark ? '32' : '15')]),
    transform: [{ scale: scale.value }],
  }));
  return <Animated.View layout={reduceMotion || radio ? undefined : layout}
    style={[ui.card, !dark && ui.shadow, { padding: 0, borderWidth: 1.5, overflow: 'hidden' }, selection]}>
    <SpringPressable haptic highlight disabled={disabled} onPress={onPress}
      accessibilityRole={radio ? 'radio' : 'button'}
      accessibilityState={radio ? { checked: selected, disabled } : { selected, expanded: !!editor, disabled }}
      style={[ui.row, { minHeight: 78, padding: 14, gap: 12 }]}>
      <IconBadge icon={icon} colors={colors} size={38} />
      <View style={{ flex: 1, gap: 5 }}>{children}</View>
      <View style={{ width: 24, alignItems: 'center' }}>
        {selected ? <Animated.View entering={reduceMotion ? undefined : checkIn}
          style={[ui.round, { width: 23, height: 23, backgroundColor: accent }]}>
          <CheckIcon color="white" size={16} strokeWidth={3.2} />
        </Animated.View> : inactive}
      </View>
    </SpringPressable>
    {!!editor && <Animated.View entering={reduceMotion ? undefined : editorIn} exiting={reduceMotion ? undefined : editorOut}
      style={[ui.row, { gap: 8, paddingHorizontal: 14, paddingBottom: 14 }]}>
      {editor}
    </Animated.View>}
  </Animated.View>;
}
