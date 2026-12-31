import Svg, { Path, Rect } from 'react-native-svg';

export type IconProps = { size?: number; color?: string; strokeWidth?: number };
function icon(d: string, filled = false) {
  return function Icon({ size = 24, color = '#1C2430', strokeWidth = 1.9 }: IconProps) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? color : 'none'}>
        <Path d={d} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  };
}

export const HomeIcon = icon('M3 10 12 2l9 8v10a1 1 0 0 1-1 1h-5v-8H9v8H4a1 1 0 0 1-1-1Z');
export const BikeIcon = icon('M9 17a4 4 0 1 1-8 0 4 4 0 1 1 8 0m14 0a4 4 0 1 1-8 0 4 4 0 1 1 8 0M5 17l5-9h6l-4 9H5m7 0L8 6H6m13 11L15 4h-3');
export const WrenchIcon = icon('M21 6a6 6 0 0 1-7.6 7.6L6 21a2.2 2.2 0 0 1-3-3l7.4-7.4A6 6 0 0 1 18 3l-4 4 3 3Z');
export const UserIcon = icon('M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1');
export const GearIcon = icon('M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915 M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0');
export const PlusIcon = icon('M12 4v16M4 12h16');
export const ChevronLeftIcon = icon('m15 5-7 7 7 7');
export const ChevronRightIcon = icon('m9 5 7 7-7 7');
export const ChevronDownIcon = icon('m5 9 7 7 7-7');
export const HeadlightIcon = icon('M12 5Q22 5 22 12Q22 19 12 19Q8.5 12 12 5ZM7 6 2 8M6 11 1.5 13M7 16 2 18');
export const TerminalIcon = icon('M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM7 9l3 3-3 3m6 0h4');
export const ShieldCheckIcon = icon('M12 2 3.5 5.5V11q0 7 8.5 11 8.5-4 8.5-11V5.5ZM8 12l2.7 2.7L16 9.3');
export const PauseIcon = icon('M7 5h3v14H7zM14 5h3v14h-3z', true);
export const PencilIcon = icon('m15 5 4 4M4 16 17 3a2 2 0 0 1 3 0l1 1a2 2 0 0 1 0 3L8 20l-5 1Z');
export const MountainIcon = icon('M2 20 10 4l4 8 3-5 5 13ZM7 10l2 2 2-2 3 3');
export const SunIcon = icon('M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5');

export function SignalBars({ level, color }: { level: 0 | 1 | 2 | 3 | 4; color: string }) {
  return <Svg width={19} height={16} viewBox="0 0 19 16">
    {[4, 8, 12, 16].map((h, i) => <Rect key={h} x={i * 5} y={16 - h} width={3.3} height={h}
      rx={1.5} fill={color} opacity={i < level ? 1 : 0.28} />)}
  </Svg>;
}
export const BluetoothIcon = icon('m5 6 14 11-7 5V2l7 5L5 18');
export const WifiIcon = icon('M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0M8.5 16a5.5 5.5 0 0 1 7 0M12 19.5h.01');
export const BatteryIcon = icon('M4 6h13q2 0 2 2v8q0 2-2 2H4q-2 0-2-2V8q0-2 2-2ZM22 10v4M6 10v4m4-4v4m4-4v4');
export const ActivityIcon = icon('M2 12h5l3-9 4 18 3-9h5');
export const CpuIcon = icon('M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3');
export const CloudDownloadIcon = icon('M6 17a5 5 0 0 1-.4-10 7 7 0 0 1 13 2A4 4 0 0 1 18 17M12 10v11m-4-4 4 4 4-4');
export const SlidersIcon = icon('M3 6h4m4 0h10M7 3v6M3 12h12m4 0h2m-6-3v6M3 18h7m4 0h7m-11-3v6');
export const PlayIcon = icon('M6 4 20 12 6 20Z', true);
export const SquareIcon = icon('M6 5h12q1 0 1 1v12q0 1-1 1H6q-1 0-1-1V6q0-1 1-1Z', true);
export const PowerIcon = icon('M12 2v10M6 5a9 9 0 1 0 12 0');
export const LeafIcon = icon('M21 3C15 6 5 2 4 13a7 7 0 0 0 7 7C21 19 21 9 21 3ZM3 21l12-11');
export const BoltIcon = icon('M14 2 4 14h7l-1 8 10-12h-7Z');
export const FlameIcon = icon('M12 22C2 22 2 12 7 7c0 3 1 4 2 4 3-2 4-6 3-9 12 8 10 20 0 20ZM12 14q-6 7 0 8 6-1 0-8Z');
export const WindIcon = icon('M3 8h10a3 3 0 1 0-3-3M2 12h17a2.5 2.5 0 1 0-2.5-2.5M4 16h9a3 3 0 1 1-3 3');
export const ThermometerIcon = icon('M9 14V5a3 3 0 1 1 6 0v9a5 5 0 1 1-6 0ZM12 10v8');
export const MapPinIcon = icon('M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0');
export const ClockIcon = icon('M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2');
export const CheckCircleIcon = icon('M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M7 12l3 3 7-7');
export const AlertTriangleIcon = icon('M10.3 4a2 2 0 0 1 3.4 0l8 14a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3ZM12 9v5m0 3h.01');
export const WaveIcon = icon('M2 12C7-15 17 39 22 12');

// Original contours from assets/motinova/icons.
export function MotinovaWordmark({ size = 154, color = '#3071B9' }: IconProps) {
  return (
    <Svg width={size} height={size * 3.22 / 23.79} viewBox="99.98 134.65 23.79 3.22">
      <Path fill={color} d="M102.77,134.67h0l-1,1.75-.83-1.4a.7.7,0,0,0-.2-.22.74.74,0,0,0-.41-.13H100v3.18h.73v-1.77l.84,1.38h.37l.84-1.38v1.77h.73v-2.51a.71.71,0,0,0-.16-.4.75.75,0,0,0-.56-.27m2.71,2.44a.85.85,0,0,1-.09-1.7.85.85,0,0,1,.09,1.7m0-2.44a1.59,1.59,0,1,0,1.53,1.56,1.58,1.58,0,0,0-1.53-1.56m11.3,0a1.59,1.59,0,1,1-1.59,1.62A1.57,1.57,0,0,1,116.77,134.67Zm1.75,0a.72.72,0,0,1,.67.47l.66,1.75.84-2.22h.72l-1.2,3.18h-.72l-1.19-3.18Zm4,0,1.2,3.18H123l-.84-2.22-.66,1.75a.72.72,0,0,1-.67.47h-.23l1.2-3.18Zm-5.86.74a.85.85,0,1,0,.88.89A.84.84,0,0,0,116.69,135.41Zm-2.62,1.27-1.46-1.76a.73.73,0,0,0-.55-.25h-.39v3.18h.72v-2l1.68,2h.72v-2.44a.73.73,0,0,0-.72-.74Zm-3.57,1.17h.78v-2.44a.76.76,0,0,0-.78-.74Zm-2.31-3.18H107v.69h1.19v2.49h.72v-2.49h1.2a.72.72,0,0,0-.72-.69h-1.2Z" />
    </Svg>
  );
}

export function MotinovaBadgeM({ size = 26, color = '#3071B9' }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="99.95 134.62 3.60 3.28">
      <Path fill={color} d="M102.77,134.67h0l-1,1.75-.83-1.4a.7.7,0,0,0-.2-.22.74.74,0,0,0-.41-.13H100v3.18h.73v-1.77l.84,1.38h.37l.84-1.38v1.77h.73v-2.51a.71.71,0,0,0-.16-.4.75.75,0,0,0-.56-.27Z" />
    </Svg>
  );
}
