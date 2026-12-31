import { LinearGradient } from 'expo-linear-gradient';
import { Image, ScrollView, Text, View } from 'react-native';
import { BIKE_HERO } from '../assets/motinova';
import { ActivityIcon, ShieldCheckIcon, TerminalIcon, WifiIcon } from '../components/Icons';
import { Header, Page } from '../components/UI';
import { Menu, Section, scroll } from '../components/Care';

export default function ServiceScreen() {
  return <Page tab>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={scroll}>
      <Header title="服务" back={false} />
      <LinearGradient colors={['#0D2D64', '#16437F', '#3963A1']} start={{ x: 0, y: 0.3 }} end={{ x: 1, y: 0.95 }}
        style={{ minHeight: 173, borderRadius: 24, overflow: 'hidden', justifyContent: 'center', padding: 21 }}>
        <View style={{ gap: 10, width: '66%', zIndex: 1 }}>
          <ShieldCheckIcon size={28} color="#ACD5FF" />
          <Text style={{ fontSize: 21, fontWeight: '800', color: '#FFFFFF' }}>车辆服务与守护</Text>
          <Text style={{ fontSize: 12, lineHeight: 19, color: '#D6E8FF' }}>健康检查 · 电机状态 · 连接管理</Text>
        </View>
        <Image resizeMode="contain" source={BIKE_HERO}
          style={{ position: 'absolute', width: '62%', right: '-22%', bottom: 14, height: '86%' }} />
      </LinearGradient>
      <Section title="车辆健康与连接" />
      <Menu rows={[
        { icon: ShieldCheckIcon, title: '车辆健康诊断', subtitle: '实时检测故障与系统状态', href: '/diagnostics' },
        { icon: ActivityIcon, title: '电机状态', subtitle: '温度 · 功率 · 踏频与运行里程', href: '/motor-diag' },
        { icon: WifiIcon, title: '连接与车辆', subtitle: '管理车辆连接与切换方式', href: '/connect' },
      ]} />
      <Section title="进阶工具" />
      <Menu muted rows={[
        { icon: TerminalIcon, title: '开发者选项', subtitle: '实时示波器 · 档位参数 · 校准 · 探底 · 辨识 · OTA', href: '/lab' },
      ]} />
    </ScrollView>
  </Page>;
}
