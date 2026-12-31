import { LinearGradient } from 'expo-linear-gradient';
import { Image, ScrollView, Text, View } from 'react-native';
import { DIAG_IMAGES } from '../assets/motinova';
import { ActivityIcon, CloudDownloadIcon, CpuIcon, GearIcon, MotinovaBadgeM, SlidersIcon, WaveIcon, WifiIcon, WrenchIcon } from '../components/Icons';
import { Page, ui } from '../components/UI';
import { Menu, PageTitle, Section, scroll } from '../components/Care';
import { useEbike } from '../store/EbikeContext';

export default function ServiceScreen() {
  const {fw,ota,prefs,dark} = useEbike();
  const version = ota?.staged && ota.stage !== 'done' ? '待升级 ' + ota.staged.filename : '当前版本 ' + (fw?.name || '待识别');
  return <Page tab>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={scroll}>
      <PageTitle title="服务" caption="SERVICE & CARE" icon={<MotinovaBadgeM size={34} color={dark ? '#85BEFF' : '#4383C4'} />} />
      <LinearGradient colors={['#1B4D86','#3071B9','#498ACC']} start={{x:0,y:0}} end={{x:1,y:0.75}}
        style={[ui.between,{padding:15,minHeight:112,borderRadius:22,overflow:'hidden',boxShadow:'0 10px 21px #1D477338'}]}>
        <View style={{width:165,height:165,borderRadius:90,backgroundColor:'#FFFFFF11',position:'absolute',bottom:-90,left:-34}} />
        <View style={{width:190,height:190,borderRadius:100,backgroundColor:'#FFFFFF12',position:'absolute',top:-70,right:-42}} />
        <View style={{flex:1,gap:6,paddingRight:4}}>
          <Text style={{fontSize:11,fontWeight:'700',color:'#D4E9FF'}}>客户服务与支持</Text>
          <Text adjustsFontSizeToFit numberOfLines={1} style={{fontSize:20,fontWeight:'900',color:'white'}}>车辆系统与维护</Text>
          <Text style={{fontSize:11,color:'#E4F0FF'}}>连接 · 诊断 · 固件升级 · 工程调试</Text>
        </View>
        <Image resizeMode="contain" source={DIAG_IMAGES.bike} style={{width:'40%',height:78,borderRadius:9,backgroundColor:'white'}} />
      </LinearGradient>
      <Section title="车辆与设备" />
      <Menu rows={[
        {icon:ActivityIcon,title:'车辆健康诊断',subtitle:'实时诊断 · 故障码 · 车辆快照',href:'/diagnostics'},
        {icon:CpuIcon,title:'电机诊断',subtitle:'电机参数与运行历史',href:'/motor-diag'},
        {icon:SlidersIcon,title:'档位与动力设定',subtitle:'分档助力 · 限速 · 保护参数',href:'/lab?tab=limits'},
        {icon:CloudDownloadIcon,title:'固件升级 OTA',subtitle:version,href:'/lab?tab=ota'},
        {icon:WaveIcon,title:'工程实验室 · 8kHz示波器',subtitle:'八通道实时波形',href:'/lab?tab=scope'},
      ]} />
      <Section title="连接与工具" />
      <Menu muted rows={[
        {icon:WifiIcon,title:'连接车辆 / 服务器切换',subtitle:prefs.vehicleName,href:'/connect'},
        {icon:WrenchIcon,title:'硬件校准与 40A 探底',subtitle:'电压 · 三相零偏 · 电流采样',href:'/lab?tab=cal'},
        {icon:GearIcon,title:'电机参数辨识',subtitle:'电阻 · 电感 · 磁链',href:'/lab?tab=paramid'},
      ]} />
    </ScrollView>
  </Page>;
}
