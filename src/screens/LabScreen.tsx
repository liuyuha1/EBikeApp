import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { modes, scroll } from '../components/Care';
import { Header, Page, ui } from '../components/UI';
import OscilloscopeSkia from '../components/OscilloscopeSkia';
import { useEbike } from '../store/EbikeContext';
import LimitsPanel from './lab/LimitsPanel';
import { CalibrationPanel, ProbePanel } from './lab/Calibration';
import ParamPanel from './lab/ParamPanel';
import OtaPanel from './lab/OtaPanel';

const tabs = [
  ['scope','波形',OscilloscopeSkia],['limits','档位',LimitsPanel],['cal','校准',CalibrationPanel],
  ['probe','探底',ProbePanel],['paramid','辨识',ParamPanel],['ota','OTA',OtaPanel],
] as const;

export default function LabScreen() {
  const {tab}=useLocalSearchParams<{tab?:string}>();
  const [active,,Panel]=tabs.find(([key])=>key===tab) ?? tabs[0];
  const {theme,prefs,connected,api}=useEbike();
  return <Page>
    <Header title="工程实验室" right={<Pressable onPress={()=>router.push('/connect')} style={[ui.row,{
      backgroundColor:theme.card,paddingVertical:8,paddingHorizontal:12,borderRadius:18,gap:6}]}>
      <View style={{height:8,width:8,borderRadius:4,backgroundColor:connected?'#16A36E':'#D98218'}} />
      <Text style={{color:theme.ink,fontWeight:'600',fontSize:12}}>{modes[prefs.connectionMode]}{!connected?' · 离线':''}</Text>
    </Pressable>} />
    <View style={[ui.row,{padding:4,backgroundColor:theme.card,borderRadius:14,marginBottom:10}]}>
      {tabs.map(([key,title])=><Pressable accessibilityRole="tab" accessibilityState={{selected:key===active}}
        key={key} style={{flex:1,paddingVertical:11,borderRadius:11,backgroundColor:key===active?theme.brand:'transparent'}}
        onPress={()=>router.setParams({tab:key})}>
        <Text style={{fontSize:13,textAlign:'center',fontWeight:'700',color:key===active?'white':theme.textSecondary}}>{title}</Text>
      </Pressable>)}
    </View>
    <ScrollView key={active+(api?.baseUrl ?? 'demo')} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false} contentContainerStyle={{...scroll,gap:12,paddingTop:4}}>
      <Panel />
    </ScrollView>
  </Page>;
}
