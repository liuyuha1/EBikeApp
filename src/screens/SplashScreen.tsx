import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef } from 'react';
import { Pressable, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SPLASH_LAYERS } from '../assets/motinova';
import { MotinovaBadgeM, MotinovaWordmark } from '../components/Icons';
import { useBikeSettings } from '../store/EbikeContext';

const layers = [
  [SPLASH_LAYERS.dawn, 72, 28, 0],
  [SPLASH_LAYERS.summits, 34, 23, 24],
  [SPLASH_LAYERS.foothills, 32, 13, 48],
  [SPLASH_LAYERS.pines, 27, 6, 72],
  [SPLASH_LAYERS.trail, 21, 0, 96],
] as const;

function Mountain({ index, progress }: { index: number; progress: SharedValue<number> }) {
  const [source, height, bottom, rise] = layers[index];
  const motion = useAnimatedStyle(() => ({
    transform: [{ translateY: (1 - progress.value) * rise }, { scale: 1.008 + (1 - progress.value) * 0.04 }],
  }));
  return <Animated.Image resizeMode="cover" source={source} style={[{
    position: 'absolute', width: '100%', height: `${height}%`, bottom: `${bottom}%`,
  }, motion]} />;
}

export default function SplashScreen() {
  const { ready, reduceMotion } = useBikeSettings();
  const { top } = useSafeAreaInsets();
  const entered = useRef(false);
  const enter = useCallback(() => {
    if (entered.current) return;
    entered.current = true;
    if (router.canGoBack()) router.back();
    else router.replace('/home');
  }, []);
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(reduceMotion ? 1 : withTiming(1, { duration: 1600, easing: Easing.out(Easing.cubic) }));
  }, [progress, reduceMotion]);
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(enter, reduceMotion ? 480 : 1900);
    return () => clearTimeout(timer);
  }, [enter, ready, reduceMotion]);
  const motion = useAnimatedStyle(() => ({
    opacity: progress.value, transform: [{ translateY: 18 * (1 - progress.value) }],
  }));
  return <Pressable accessibilityLabel="进入应用" accessibilityRole="button" onPress={enter}
    style={{ flex: 1, backgroundColor: '#1C2036', overflow: 'hidden' }}>
    <StatusBar style="light" />
    {layers.map((_, index) => <Mountain key={index} index={index} progress={progress} />)}
    <Animated.View style={[{ height: '43%', paddingTop: top, alignItems: 'center', justifyContent: 'center', gap: 18 }, motion]}>
      <View style={{ padding: 16, borderRadius: 20, backgroundColor: '#FFFFFFF5', boxShadow: '0 10px 24px #12193226' }}>
        <MotinovaBadgeM color="#1D4ED8" size={32} />
      </View>
      <MotinovaWordmark size={208} color="white" />
      <Text style={{ color: '#FFFFFF', fontWeight: '600', fontSize: 15, letterSpacing: 3 }}>让每一次前行更自在</Text>
    </Animated.View>
  </Pressable>;
}
