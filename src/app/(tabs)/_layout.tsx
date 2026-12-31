import { Tabs } from 'expo-router';
import { TabBar } from '../../components/TabBar';
import { useBikeSettings } from '../../store/EbikeContext';

export default function TabLayout() {
  const { theme } = useBikeSettings();
  return (
    <Tabs tabBar={({ state }) => <TabBar active={state.routes[state.index].name} />}
      screenOptions={{ headerShown: false, animation: 'none', sceneStyle: { backgroundColor: theme.pageBgTop } }}>
      <Tabs.Screen name="home" />
      <Tabs.Screen name="details" />
      <Tabs.Screen name="service" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
