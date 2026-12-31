import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { ActivityIcon, BikeIcon, GearIcon, LeafIcon, PlayIcon, SlidersIcon, UserIcon, WindIcon, WrenchIcon } from '../components/Icons';
import { Menu, modes, PageTitle, scroll, Section } from '../components/Care';
import { Page, ui } from '../components/UI';
import { useEbike, type Preferences } from '../store/EbikeContext';

export default function ProfileScreen() {
  const {theme,prefs,updatePrefs,connected} = useEbike();
  const [name,setName] = useState(prefs.vehicleName);
  const count = useRef(0);
  const themes = ['system','light','dark'] as const;
  const idx = themes.indexOf(prefs.themeMode);
  const toggle = (key: keyof Pick<Preferences,'airflowEnabled'|'sceneryEnabled'|'reducedMotion'>) =>
    ({toggle:prefs[key],change:(v:boolean)=>updatePrefs({[key]:v})});
  return <Page tab>
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={scroll}>
      <PageTitle title="我的" caption="ACCOUNT & PREFERENCES" icon={<UserIcon color={theme.ink} size={21} />} />
      <LinearGradient colors={['#2B6CB2','#4087CD']} start={{x:0,y:0}} end={{x:1,y:1}}
        style={[ui.row,{borderRadius:21,padding:16,gap:11,boxShadow:'0 9px 20px #1B477333'}]}>
        <View style={[ui.round,{backgroundColor:'#FFFFFF30',borderWidth:1,borderColor:'#FFFFFF48'}]}><UserIcon color="#fff" /></View>
        <View style={{flex:1,gap:4}}>
          <TextInput value={name} onChangeText={setName} maxLength={32} selectTextOnFocus
            accessibilityLabel="车辆名称" returnKeyType="done" onEndEditing={({nativeEvent})=>{
              const vehicleName = nativeEvent.text.trim() || prefs.vehicleName;
              setName(vehicleName);
              updatePrefs({vehicleName});
            }} style={{color:'white',padding:0,fontSize:16,fontWeight:'800'}} />
          <Text style={{color:'#E0EEFF',fontSize:11}}>已绑定车辆 1 · 点击名称编辑</Text>
        </View>
        <Pressable onPress={()=>router.push('/connect')} style={{padding:8,borderRadius:18,backgroundColor:'#FFFFFF29'}}>
          <Text style={{color:'#fff',fontSize:11,fontWeight:'700'}}>{modes[prefs.connectionMode]}{!connected && ' · 离线'}</Text>
        </Pressable>
      </LinearGradient>
      <Section title="车辆与系统" />
      <Menu rows={[
        {icon:BikeIcon,title:'连接与服务器',href:'/connect'},
        {icon:ActivityIcon,title:'车辆健康诊断',href:'/diagnostics'},
        {icon:WrenchIcon,title:'工程实验室',href:'/lab'},
        {icon:SlidersIcon,title:'显示与单位',value:prefs.unit === 'km' ? '公制 km' : '英制 mi',
          tap:()=>updatePrefs({unit:prefs.unit === 'km' ? 'mi':'km'})},
      ]} />
      <Section title="主题与动效" />
      <Menu rows={[
        {icon:GearIcon,title:'主题',subtitle:'仪表风格与界面配色',value:['跟随系统','浅色','深色'][idx],
          tap:()=>updatePrefs({themeMode:themes[(idx+1)%3]})},
        {icon:WindIcon,title:'风阻流线',subtitle:'流线随车速变化，停车时静止',...toggle('airflowEnabled')},
        {icon:LeafIcon,title:'场景随助力切换',subtitle:'山景和配色随助力档位切换',...toggle('sceneryEnabled')},
        {icon:ActivityIcon,title:'减弱动效',subtitle:'减少过渡与循环动画',...toggle('reducedMotion')},
        {icon:PlayIcon,title:'重播启动页动画',href:'/'},
      ]} />
      <Pressable style={{paddingVertical:22}} onPress={()=>{ if (++count.current === 5) {count.current=0;router.push('/lab');} }}>
        <Text style={{color:theme.textSecondary,textAlign:'center',fontSize:12}}>EBike V3.4 Companion · 120Hz Ready</Text>
      </Pressable>
    </ScrollView>
  </Page>;
}
