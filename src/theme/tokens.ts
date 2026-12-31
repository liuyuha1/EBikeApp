export const lightTheme = {
  pageBgTop: '#F2F2F7', pageBgBottom: '#F2F2F7',
  card: '#FFFFFF', cardBorder: 'rgba(60, 60, 67, 0.06)', ink: '#000000',
  textSecondary: '#8E8E93', textTertiary: '#AEAEB2', line: 'rgba(60, 60, 67, 0.14)', chipBg: '#F2F2F7',
  brand: '#007AFF', brandDeep: '#0062CC', brandSoft: 'rgba(0, 122, 255, 0.10)',
  switchGreen: '#34C759', switchOff: '#E5E5EA', press: 'rgba(0, 0, 0, 0.035)',
  primary: '#111827', onPrimary: '#FFFFFF',
};
export type Theme = typeof lightTheme;
export const darkTheme: Theme = {
  pageBgTop: '#000000', pageBgBottom: '#000000',
  card: '#1C1C1E', cardBorder: 'rgba(255, 255, 255, 0.08)', ink: '#FFFFFF',
  textSecondary: '#8E8E93', textTertiary: '#636366', line: 'rgba(84, 84, 88, 0.45)', chipBg: '#2C2C2E',
  brand: '#0A84FF', brandDeep: '#0070E0', brandSoft: 'rgba(10, 132, 255, 0.18)',
  switchGreen: '#30D158', switchOff: '#39393D', press: 'rgba(255, 255, 255, 0.06)',
  primary: '#FFFFFF', onPrimary: '#111827',
};

export const badges = {
  blue: ['#2B95FF', '#007AFF'], green: ['#4CD964', '#28BD4F'], orange: ['#FFAC33', '#FF8A00'],
  teal: ['#40CBE0', '#00A3BF'], indigo: ['#7A78F0', '#5856D6'], gold: ['#FFB340', '#F59E0B'],
  sky: ['#5AC8FA', '#0A9FE8'], mint: ['#34D399', '#059669'], graphite: ['#9A9AA0', '#6E6E73'],
  pink: ['#FF5C7A', '#FF2D55'], charcoal: ['#525258', '#2C2C2E'],
  red: ['#FF655E', '#FF3026'], purple: ['#C477FF', '#8949E6'],
} as const;
export type BadgeColors = readonly [string, string];
export const assistBadges = {
  OFF: badges.graphite, ECO: badges.mint, NORM: badges.blue,
  SPORT: badges.orange, TURBO: badges.red, SMART: badges.purple,
} satisfies Record<AssistMode, BadgeColors>;

export const accents = {
  OFF: '#64748B', ECO: '#10B981', NORM: '#2563EB', SPORT: '#F59E0B', TURBO: '#EF4444', SMART: '#6366F1',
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
