import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { EbikeProvider, useBikeSettings } from './src/store/EbikeContext';
import { ToastProvider } from './src/components/UI';

function Navigation() {
  const { dark, theme, reduceMotion } = useBikeSettings();
  return (
    <>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.pageBgTop },
        animation: reduceMotion ? 'none' : 'default' }}>
        <Stack.Screen name="index" options={{ gestureEnabled: false }} />
        <Stack.Screen name="(tabs)" options={{ animation: reduceMotion ? 'none' : 'fade' }} />
        <Stack.Screen name="ride" options={{ gestureEnabled: false }} />
      </Stack>
    </>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <EbikeProvider><ToastProvider><Navigation /></ToastProvider></EbikeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
