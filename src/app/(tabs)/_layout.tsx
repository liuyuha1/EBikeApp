import { Tabs } from 'expo-router';
import { TabBar } from '../../components/TabBar';

export default function TabLayout() {
  return (
    <Tabs tabBar={({ state }) => <TabBar active={state.routes[state.index].name} />}
      screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="home" />
      <Tabs.Screen name="details" />
      <Tabs.Screen name="service" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
