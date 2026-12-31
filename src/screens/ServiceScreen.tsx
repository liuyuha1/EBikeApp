import { LinearGradient } from 'expo-linear-gradient';
import { Image, ScrollView, View } from 'react-native';
import { BIKE_HERO } from '../assets/motinova';
import { Menu, scroll } from '../components/Care';
import { BoltIcon, MotinovaWordmark, ShieldCheckIcon, TerminalIcon, WifiIcon } from '../components/Icons';
import { Text } from '../components/Typography';
import { Header, Page } from '../components/UI';
import { useBikeSettings } from '../store/EbikeContext';
import { badges } from '../theme/tokens';

export default function ServiceScreen() {
  const { dark, theme } = useBikeSettings();
  return <Page tab>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={scroll}>
      <Header title="服务" back={false} />
      <View style={{ gap: 17 }}>
        <LinearGradient colors={dark ? ['#1C1C1E', '#343437', '#616166'] : ['#FFFFFF', '#E9E9EC', '#CDCDD2']}
          start={{ x: 0, y: 0.1 }} end={{ x: 1, y: 0.8 }}
          style={{ minHeight: 180, borderRadius: 26, borderCurve: 'continuous', overflow: 'hidden',
            flexDirection: 'row', paddingLeft: 20, gap: 12 }}>
          <View style={{ justifyContent: 'center', gap: 10, maxWidth: '66%' }}>
            <MotinovaWordmark size={100} color={dark ? '#C7C7CC' : '#55555A'} />
            <Text style={{ fontSize: 22, fontWeight: '700', color: theme.ink, letterSpacing: -0.5 }}>车辆服务与守护</Text>
            <Text style={{ fontSize: 13, color: dark ? '#D1D1D6' : '#636366' }}>健康检查 · 连接管理</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Image resizeMode="contain" source={BIKE_HERO}
              style={{ position: 'absolute', width: '160%', minWidth: 216, maxWidth: 310, height: '100%' }} />
          </View>
        </LinearGradient>
        <Menu rows={[
          { icon: ShieldCheckIcon, colors: badges.green, title: '车辆健康诊断', subtitle: '实时检测故障与系统状态', href: '/diagnostics' },
          { icon: BoltIcon, colors: badges.orange, title: '电机状态', subtitle: '温度、功率、踏频与运行里程', href: '/motor-diag' },
          { icon: WifiIcon, colors: badges.blue, title: '连接与车辆', subtitle: '管理车辆连接与切换方式', href: '/connect' },
        ]} />
        <Menu rows={[
          { icon: TerminalIcon, colors: badges.charcoal, title: '开发者选项', subtitle: '示波器、档位参数、校准与 OTA', href: '/lab' },
        ]} />
      </View>
    </ScrollView>
  </Page>;
}
