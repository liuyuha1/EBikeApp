export const lightTheme = {
  brand: '#2563EB', brandDeep: '#1D4ED8', brandSoft: '#EFF5FF', pageBgTop: '#F6F9FD', pageBgBottom: '#E9F0F8',
  card: '#FFFFFF', cardBorder: 'rgba(15, 35, 65, 0.065)', ink: '#0F172A',
  textSecondary: '#526074', textTertiary: '#8593A6', line: '#E6ECF4', chipBg: '#F1F5FA',
};
export type Theme = typeof lightTheme;
export const darkTheme: Theme = {
  brand: '#3B82F6', brandDeep: '#2563EB', brandSoft: '#172842', pageBgTop: '#0A101C', pageBgBottom: '#0F1829',
  card: '#152033', cardBorder: 'rgba(255, 255, 255, 0.07)', ink: '#F8FAFC',
  textSecondary: '#94A3B8', textTertiary: '#64748B', line: '#223149', chipBg: '#1C2A40',
};
export const accents = {
  OFF: '#8593A6', ECO: '#0BA578', NORM: '#3386EF', SPORT: '#F08B29', TURBO: '#EE5353', SMART: '#9274EC',
};
export type AssistMode = keyof typeof accents;
export type SceneTone = 'night' | 'day' | 'warm';

export const ASSIST_MODES = [
  { id: 'OFF', title: '关闭助力', subtitle: '仅靠脚踏，感受自然骑行', level: '0档', bars: 0, color: accents.OFF, sceneIndex: 5, tone: 'night' },
  { id: 'ECO', title: '节能模式', subtitle: '轻柔助力，适合长途骑行', level: 'L1', bars: 1, color: accents.ECO, sceneIndex: 0, tone: 'day' },
  { id: 'NORM', title: '标准模式', subtitle: '平稳省力，适合日常通勤', level: 'L2', bars: 2, color: accents.NORM, sceneIndex: 1, tone: 'day' },
  { id: 'SPORT', title: '运动模式', subtitle: '加速灵敏，轻松应对起伏', level: 'L3', bars: 3, color: accents.SPORT, sceneIndex: 2, tone: 'warm' },
  { id: 'TURBO', title: '强劲模式', subtitle: '强力助推，适合连续爬坡', level: 'L4', bars: 4, color: accents.TURBO, sceneIndex: 3, tone: 'warm' },
  { id: 'SMART', title: '智能模式', subtitle: '跟随踩踏节奏调节助力', level: 'L5', bars: 4, color: accents.SMART, sceneIndex: 4, tone: 'night' },
] as const;
export const modeFor = (id: AssistMode) => ASSIST_MODES.find(mode => mode.id === id) ?? ASSIST_MODES[3];
