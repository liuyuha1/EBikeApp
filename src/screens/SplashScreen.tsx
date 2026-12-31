import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { APP_ICON, SPLASH_LAYERS } from '../assets/motinova';
import { MotinovaWordmark } from '../components/Icons';
import { useBikeSettings } from '../store/EbikeContext';

const layers = Object.values(SPLASH_LAYERS);
const heights = [100, 75, 53, 44, 34, 32, 22];
const bottoms = [0, 25, 14, 12, 10, 0, 0];
function Mountain({ index, still }: { index: number; still: boolean }) {
  const progress = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    progress.value = still ? 1 : withDelay(index * (340 / 6), withTiming(1, { duration: 1250 }));
  }, [progress, index, still]);
  const motion = useAnimatedStyle(() => ({
    opacity: index ? progress.value : 1,
    transform: [{ translateY: (1 - progress.value) * index * 14 }, { scale: 1.01 + (1 - progress.value) * 0.12 }],
  }));
  return <Animated.Image resizeMode="cover" source={layers[index]} style={[{
    position: 'absolute', width: '100%', height: `${heights[index]}%`, bottom: `${bottoms[index]}%`,
  }, motion]} />;
}

function Sunrise({ still }: { still: boolean }) {
  const zoom = useSharedValue(still ? 1 : 0);
  const load = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    zoom.value = still ? 1 : withDelay(340, withSpring(1, { damping: 15, stiffness: 115 }));
    load.value = still ? 1 : withTiming(1, { duration: 2600 });
  }, [zoom, load, still]);
  const badge = useAnimatedStyle(() => ({ opacity: zoom.value, transform: [{ scale: 0.52 + zoom.value * 0.48 }] }));
  const bar = useAnimatedStyle(() => ({ transform: [{ scaleX: load.value }] }));
  return (
    <View style={StyleSheet.absoluteFill}>
      {layers.map((_, i) => <Mountain key={i} index={i} still={still} />)}
      <LinearGradient colors={['#06142B80', 'transparent', '#06142BE6']} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
      <View style={{ alignItems: 'center', marginTop: 'auto', marginBottom: 'auto', bottom: '16%', gap: 20 }}>
        <Animated.Image source={APP_ICON} style={[{ width: 94, height: 94, borderRadius: 23 }, badge]} />
        <MotinovaWordmark size={206} color="white" />
        <Text style={{ color: 'white', fontWeight: '500', fontSize: 15, letterSpacing: 4 }}>让每一次前行更自在</Text>
      </View>
      <View style={{ position: 'absolute', bottom: '13%', alignSelf: 'center', width: 164, height: 4, backgroundColor: '#ffffff40', borderRadius: 2 }}>
        <Animated.View style={[{ flex: 1, backgroundColor: '#fff', borderRadius: 2, transformOrigin: 'left' }, bar]} />
      </View>
    </View>
  );
}

export default function SplashScreen() {
  const { ready, reduceMotion } = useBikeSettings();
  const [replay, setReplay] = useState(0);
  const { bottom } = useSafeAreaInsets();
  useEffect(() => {
    if (!ready) return;
    const timer = setTimeout(enter, reduceMotion ? 900 : 2950);
    return () => clearTimeout(timer);
  }, [replay, ready, reduceMotion]);
  return (
    <View style={{ flex: 1, backgroundColor: '#112746' }}>
      <StatusBar style="light" />
      <Pressable accessibilityLabel="跳过启动动画" style={{ flex: 1 }} disabled={!ready} onPress={enter}>
        <Sunrise key={replay} still={reduceMotion} />
        <Text style={{ color: '#ffffffc0', position: 'absolute', alignSelf: 'center', bottom: '8%', letterSpacing: 2, fontSize: 12 }}>V3.4 · 120Hz</Text>
      </Pressable>
      <Pressable hitSlop={12} onPress={() => setReplay(n => n + 1)}
        style={{ position: 'absolute', bottom: bottom + 10, right: 20, padding: 9 }}>
        <Text style={{ color: '#fff', fontSize: 13 }}>↻  重播</Text>
      </Pressable>
    </View>
  );
}

function enter() { router.replace('/home'); }
