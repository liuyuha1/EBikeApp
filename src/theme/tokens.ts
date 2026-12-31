export const lightTheme = {
  brand: '#3071B9', brandSoft: '#EAF1FA', pageBgTop: '#F0F4FA', pageBgBottom: '#DEE6F1',
  card: '#FFFFFF', ink: '#1C2430', textSecondary: '#5C6878', textTertiary: '#788490',
  line: '#E1E7F0', chipBg: '#F2F5F9',
};
export type Theme = typeof lightTheme;
export const darkTheme: Theme = {
  brand: '#3071B9', brandSoft: '#1E3A5F', pageBgTop: '#0F1724', pageBgBottom: '#152033',
  card: '#1A2639', ink: '#F1F5F9', textSecondary: '#94A3B8', textTertiary: '#64748B',
  line: '#26354D', chipBg: '#223149',
};

export const accents = {
  ECO: '#16A36E', NORM: '#3071B9', SPORT: '#D98218', TURBO: '#D63A3A',
  OFF: '#6B7686', SMART: '#6B7686',
};
export type AssistMode = keyof typeof accents;
export type SceneTone = 'night' | 'day' | 'warm';

export const ASSIST_MODES = [
  { id: 'OFF', title: '关闭助力', subtitle: '纯人力骑行', level: '', color: accents.OFF, sceneIndex: 5, tone: 'night' },
  { id: 'ECO', title: '节能模式', subtitle: '轻柔助力，延长续航', level: 'L1', color: accents.ECO, sceneIndex: 0, tone: 'day' },
  { id: 'NORM', title: '标准模式', subtitle: '均衡输出，日常通勤', level: 'L2', color: accents.NORM, sceneIndex: 1, tone: 'day' },
  { id: 'SPORT', title: '运动模式', subtitle: '加速灵敏，轻松爬坡', level: 'L3', color: accents.SPORT, sceneIndex: 2, tone: 'warm' },
  { id: 'TURBO', title: '强劲模式', subtitle: '全力输出，挑战陡坡', level: 'L4', color: accents.TURBO, sceneIndex: 3, tone: 'warm' },
  { id: 'SMART', title: '智能模式', subtitle: '根据骑行节奏调节助力', level: '', color: accents.SMART, sceneIndex: 4, tone: 'night' },
] as const;

export const modeFor = (id: AssistMode) => ASSIST_MODES.find(mode => mode.id === id) ?? ASSIST_MODES[3];
