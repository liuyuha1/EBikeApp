import { router, type Href } from 'expo-router';
import { Fragment, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { StyleSheet, TextInput, View, type TextStyle } from 'react-native';
import { useBikeSettings } from '../store/EbikeContext';
import { confirmAction, showMessage } from './dialogs';
import type { BadgeColors } from '../theme/tokens';
import { ChevronRightIcon, IconBadge, type IconProps } from './Icons';
import { IOSSwitch } from './IOSSwitch';
import { iosFont, Text } from './Typography';
import { Card, SpringPressable, ui } from './UI';

export const modes = { demo: '演示', cloud: '云端', lan: '局域网' };
export const wrap = { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 7 } as const;
export const form = { gap: 12, padding: 15, borderRadius: 19 };
export const scroll = { paddingBottom: 28, paddingHorizontal: 2 };

export function Label({ children, style, subtle }: { children: ReactNode; style?: TextStyle; subtle?: boolean }) {
  const {theme} = useBikeSettings();
  return <Text style={[{ color: subtle ? theme.textSecondary : theme.ink,
    fontSize: subtle ? 12 : 14, fontWeight: subtle ? '400' : '600' },style]}>{children}</Text>;
}

export function Section({ title, right }: {title: string; right?: ReactNode}) {
  return <View style={[ui.between, { marginTop: 23, marginBottom: 10, paddingHorizontal: 2 }]}>
    <Label subtle style={{ fontSize: 14, fontWeight: '500' }}>{title}</Label>{right}
  </View>;
}

type MenuRow = {
  icon: ComponentType<IconProps>; colors: BadgeColors; title: string; subtitle?: string; value?: string;
  href?: Href; tap?: () => void; toggle?: boolean; change?: (v: boolean) => void;
};

export function Menu({ rows }: { rows: MenuRow[] }) {
  const { theme } = useBikeSettings();
  return <Card style={{ padding: 0, overflow: 'hidden' }}>
    {rows.map(({ icon, colors, title, subtitle, value, href, tap, toggle, change }, i) => {
      const Row = change ? View : SpringPressable;
      return <Fragment key={title}>
        {i > 0 && <View style={{ marginLeft: 60, height: StyleSheet.hairlineWidth, backgroundColor: theme.line }} />}
        <Row {...(change ? {} : { highlight: true, onPress: href ? () => router.push(href) : tap })}
          style={[ui.row, { paddingHorizontal: 16, gap: 12, minHeight: subtitle ? 72 : 56, paddingVertical: 6 }]}>
          <IconBadge icon={icon} colors={colors} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[ui.rowTitle, { color: theme.ink }]}>{title}</Text>
            {!!subtitle && (change && tap
              ? <SpringPressable onPress={tap} hitSlop={8} style={{ alignSelf: 'flex-start', borderRadius: 16,
                backgroundColor: theme.chipBg, paddingHorizontal: 10, paddingVertical: 4 }}>
                <Text style={{ color: theme.brand, fontSize: 13, fontWeight: '500' }}>{subtitle}</Text>
              </SpringPressable>
              : <Text style={{ color: theme.textSecondary, fontSize: 13, lineHeight: 18 }}>{subtitle}</Text>)}
          </View>
          {change ? <IOSSwitch label={title} value={!!toggle} onValueChange={change} /> :
            <View style={[ui.row, { gap: 5 }]}>
              {!!value && <Text style={[ui.rowValue, { color: theme.textSecondary }]}>{value}</Text>}
              <ChevronRightIcon color={theme.textTertiary} size={17} strokeWidth={2.6} />
            </View>}
        </Row>
      </Fragment>;
    })}
  </Card>;
}

type Metric = [name: string, value: ReactNode, icon?: ComponentType<IconProps>, colors?: BadgeColors];

export function Metrics({ rows }: { rows: Metric[] }) {
  const { theme } = useBikeSettings();
  return <Card style={{ paddingHorizontal: 16, paddingVertical: 4 }}>
    {rows.map(([name, value, icon, colors], i) => <Fragment key={name}>
      {i > 0 && <View style={{ height: StyleSheet.hairlineWidth, marginLeft: icon ? 44 : 0, backgroundColor: theme.line }} />}
      <View style={[ui.row, { gap: 12, minHeight: icon ? 54 : 44 }]}>
        {icon && colors && <IconBadge icon={icon} colors={colors} />}
        <Text style={[icon ? ui.rowTitle : { fontSize: 13 }, { color: icon ? theme.ink : theme.textSecondary, flex: 1 }]}>{name}</Text>
        <Text style={[ui.digits, ui.rowValue, { flexShrink: 1, color: icon ? theme.textSecondary : theme.ink }]}>{value}</Text>
      </View>
    </Fragment>)}
  </Card>;
}

export function Action({ label, onPress, disabled, tone = 'soft', grow }: {
  label: string; onPress: () => void; disabled?: boolean; tone?: 'main'|'soft'|'danger'|'link'; grow?: boolean;
}) {
  const {theme,dark} = useBikeSettings();
  const solid = tone === 'danger' || tone === 'main';
  return <SpringPressable accessibilityRole="button" disabled={disabled} hitSlop={3} onPress={onPress}
    style={{ flexGrow:grow ? 1 : 0, opacity:disabled ? 0.44 : 1,
      paddingHorizontal:tone === 'link' ? 3 : 12, minHeight:44, minWidth:44,
      alignItems:'center',justifyContent:'center',borderRadius:16,
      backgroundColor:tone === 'danger' ? '#C6373B' : tone === 'main' ? theme.brand : tone === 'link' ? 'transparent' : theme.brandSoft }}>
    <Text style={{color:solid ? '#FFF' : dark ? '#A2CEFF' : theme.brand, fontWeight:'600', fontSize:14}}>{label}</Text>
  </SpringPressable>;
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
      style={{fontFamily:iosFont, padding:10, minHeight:44, fontWeight:'600', color:theme.ink, backgroundColor:theme.chipBg, borderRadius:16}} />
  </View>;
}

export function Toggle({ label, value, change }: { label:string; value:boolean; change:(v:boolean)=>void }) {
  return <View style={ui.between}><Label style={{ flexShrink: 1 }}>{label}</Label>
    <IOSSwitch label={label} value={value} onValueChange={change} />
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
    catch (error) { showMessage('操作失败',error instanceof Error ? error.message : String(error)); }
    finally { if (!urgent) { lock.current = false; setBusy(false); } }
  }
  function confirm(label:string, job:()=>Promise<unknown>, detail = '请确认车辆静止、已切至 0 档，后轮架空且周围无人。') {
    if (!api) return void run(job);
    confirmAction(label,detail,{text:'确认',style:'destructive',onPress:()=>void run(job)});
  }
  return { busy, run, confirm };
}
