import { router, type Href } from 'expo-router';
import { useRef, useState, type ComponentType, type ReactNode } from 'react';
import { Alert, Pressable, Switch, Text, TextInput, View, type TextStyle } from 'react-native';
import { useBikeSettings } from '../store/EbikeContext';
import { ChevronRightIcon, type IconProps } from './Icons';
import { Card, ui } from './UI';

export const modes = { demo: '演示', cloud: '云端', lan: '局域网' };
export const wrap = { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 7 } as const;
export const form = { gap: 12, padding: 15, borderRadius: 19 };
export const scroll = { paddingBottom: 28, paddingHorizontal: 2 };

export function Label({ children, style, subtle }: { children: ReactNode; style?: TextStyle; subtle?: boolean }) {
  const {theme} = useBikeSettings();
  return <Text style={[{ color: subtle ? theme.textSecondary : theme.ink,
    fontSize: subtle ? 12 : 14, fontWeight: subtle ? '400' : '600' },style]}>{children}</Text>;
}

export function PageTitle({ title, caption, icon }: { title: string; caption: string; icon: ReactNode }) {
  return <View style={{ paddingTop: 12, paddingBottom: 14, gap: 6, paddingHorizontal: 2 }}>
    <Label subtle style={{ letterSpacing: 1.15, fontSize: 10, fontWeight: '800' }}>{caption}</Label>
    <View style={ui.between}><Label style={{ fontWeight: '900', fontSize: 27 }}>{title}</Label>{icon}</View>
  </View>;
}

export function Section({ title, right }: {title: string; right?: ReactNode}) {
  return <View style={[ui.between, { marginTop: 17, marginBottom: 8, paddingHorizontal: 2 }]}>
    <Label subtle style={{ fontWeight: '700' }}>{title}</Label>{right}
  </View>;
}

export function Menu({ rows, muted }: { muted?: boolean; rows: {
  icon: ComponentType<IconProps>; title: string; subtitle?: string; value?: string;
  href?: Href; tap?: () => void; toggle?: boolean; change?: (v: boolean) => void;
}[] }) {
  const { theme, dark } = useBikeSettings();
  return <Card style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 }}>
    {rows.map(({icon: Icon, title, subtitle, value, href, tap, toggle, change},i) =>
      <Pressable key={title} disabled={!!change} accessibilityRole={change ? undefined : 'button'}
        onPress={href ? () => router.push(href) : tap}
        style={({pressed}) => [ui.row, { opacity: pressed ? 0.62 : 1, paddingHorizontal: 3, gap: 10,
          minHeight: subtitle ? 60 : 57, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderColor: theme.line }]}>
        <View style={[ui.round,{ width:35, height:35, borderRadius:11, backgroundColor: muted ? theme.chipBg : theme.brandSoft }]}>
          <Icon size={17} color={muted ? theme.textSecondary : dark ? '#98C8FF' : theme.brand} />
        </View>
        <View style={{ flex:1, gap:3 }}>
          <Label style={{fontWeight:'700'}}>{title}</Label>
          {!!subtitle && <Text numberOfLines={2} style={{color:theme.textSecondary,fontSize:11}}>{subtitle}</Text>}
        </View>
        {!!value && <Label subtle>{value}</Label>}
        {change ? <Switch accessibilityLabel={title} trackColor={{ true:theme.brand }} value={toggle} onValueChange={change} />
          : <ChevronRightIcon color={theme.textTertiary} size={15} />}
      </Pressable>)}
  </Card>;
}

export function Metrics({ rows }: { rows: [string, ReactNode][] }) {
  const {theme} = useBikeSettings();
  return <Card style={{paddingHorizontal:16,paddingVertical:6,borderRadius:20}}>
    {rows.map(([name,value],i) => <View key={name} style={[ui.between,{ minHeight:44, gap:6,
      borderTopWidth:i ? 1 : 0,borderColor:theme.line }]}>
      <Label subtle style={{fontSize:13}}>{name}</Label>
      <Label style={{...ui.digits,flexShrink:1,textAlign:'right'}}>{value}</Label>
    </View>)}
  </Card>;
}

export function Action({ label, onPress, disabled, tone = 'soft', grow }: {
  label: string; onPress: () => void; disabled?: boolean; tone?: 'main'|'soft'|'danger'|'link'; grow?: boolean;
}) {
  const {theme,dark} = useBikeSettings();
  const solid = tone === 'danger' || tone === 'main';
  return <Pressable accessibilityRole="button" disabled={disabled} hitSlop={3} onPress={onPress}
    style={({pressed}) => ({ flexGrow:grow ? 1 : 0, opacity:disabled ? 0.44 : pressed ? 0.7 : 1,
      paddingHorizontal:tone === 'link' ? 3 : 12, minHeight:tone === 'link' ? 30 : 40,
      alignItems:'center',justifyContent:'center',borderRadius:11,
      backgroundColor:tone === 'danger' ? '#C6373B' : tone === 'main' ? theme.brand : tone === 'link' ? 'transparent' : theme.brandSoft })}>
    <Text style={{color:solid ? '#FFF' : dark ? '#A2CEFF' : theme.brand, fontWeight:'700', fontSize:13}}>{label}</Text>
  </Pressable>;
}

export function Choices<T extends string | number>({ options, value, change, display = String, disabled }: {
  options: readonly T[]; value?: T; change: (v:T) => void; display?: (v:T) => string; disabled?: boolean;
}) {
  return <View style={wrap}>{options.map(v => <Action grow key={v} label={display(v)} disabled={disabled}
    tone={value === v ? 'main' : 'soft'} onPress={() => change(v)} />)}</View>;
}

export function Field({ label, value, change, placeholder }: {
  label:string; value:string; change:(v:string)=>void; placeholder?:string;
}) {
  const {theme} = useBikeSettings();
  return <View style={{flex:1,gap:5}}>
    <Label subtle>{label}</Label>
    <TextInput value={value} accessibilityLabel={label} onChangeText={v => change(v.replace(',','.'))}
      keyboardType="decimal-pad" placeholder={placeholder} placeholderTextColor={theme.textTertiary}
      style={{padding:10, minHeight:42, fontWeight:'600', color:theme.ink, backgroundColor:theme.chipBg, borderRadius:10}} />
  </View>;
}

export function Toggle({ label, value, change }: { label:string; value:boolean; change:(v:boolean)=>void }) {
  const {theme} = useBikeSettings();
  return <View style={ui.between}><Label>{label}</Label>
    <Switch accessibilityLabel={label} value={value} onValueChange={change} trackColor={{true:theme.brand}} />
  </View>;
}

export function Progress({ value = 0 }: {value?:number}) {
  const {theme} = useBikeSettings();
  return <View style={[ui.row,{gap:8}]}>
    <View style={{height:8,borderRadius:5,flex:1,overflow:'hidden',backgroundColor:theme.line}}>
      <View style={{height:8,width:`${Math.min(100,Math.max(0,value))}%`,backgroundColor:theme.brand}} />
    </View>
    <Label>{value}%</Label>
  </View>;
}

export function useCommand() {
  const { api } = useBikeSettings();
  const lock = useRef(false);
  const [busy,setBusy] = useState(false);
  async function run(job: () => Promise<unknown>, urgent = false) {
    if (lock.current && !urgent) return;
    if (!urgent) { lock.current = true; setBusy(true); }
    try { await job(); }
    catch (error) { Alert.alert('操作失败',error instanceof Error ? error.message : String(error)); }
    finally { if (!urgent) { lock.current = false; setBusy(false); } }
  }
  function confirm(label:string, job:()=>Promise<unknown>, detail = '请确认车辆静止、已切至 0 档，后轮架空且周围无人。') {
    if (!api) return void run(job);
    Alert.alert(label,detail,[{text:'取消',style:'cancel'},{text:'确认',style:'destructive',onPress:()=>void run(job)}]);
  }
  return { busy, run, confirm };
}
