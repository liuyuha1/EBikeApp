import { useState } from 'react';
import { ActivityIndicator, type ViewStyle } from 'react-native';
import { useBikeSettings } from '../store/EbikeContext';
import { HeadlightIcon } from './Icons';
import { Text } from './Typography';
import { SpringPressable, ui, useToast } from './UI';

export function HeadlightButton({ style, color, label = false }: { style: ViewStyle; color: string; label?: boolean }) {
  const { prefs: { headlightOn }, toggleHeadlight } = useBikeSettings();
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const tint = headlightOn ? '#874000' : color;
  return <SpringPressable haptic accessibilityLabel="大灯" accessibilityRole="switch" disabled={busy}
    accessibilityState={{ checked: headlightOn, busy }} onPress={async () => {
      setBusy(true);
      const result = await toggleHeadlight();
      setBusy(false);
      toast(result.message);
    }} style={[ui.row, style, headlightOn && { backgroundColor: '#FFE1A2', borderColor: '#FFC25B' }]}>
    {busy ? <ActivityIndicator color={tint} size="small" style={{ width: 23 }} /> : <HeadlightIcon color={label && !headlightOn ? '#FF9F0A' : tint} size={23} />}
    {label && <Text style={{ color: tint, fontWeight: '600', fontSize: 15 }}>大灯</Text>}
  </SpringPressable>;
}
