import { LIMIT_KEYS, type LimitsInput, type Tasks } from './ebikeProtocol';

export const factoryLimits: LimitsInput = {
  imax_a: 14, gears: 3, g1: 60, g2: 70, g3: 100, g4: 0, g5: 0,
  v1: 20, v2: 25, v3: 0, v4: 0, v5: 0, a1: 65, a2: 100, a3: 135, a4: 0, a5: 0,
  taper_kmh: 2, oc_a: 21, uvp_v: 31, uvpr_v: 35, ovp_v: 47, td_c: 100, tc_c: 110, stall: 1, tgl: 1,
};

export type LimitKey = keyof LimitsInput;
export type LimitDraft = Record<LimitKey, string>;
export const draftOf = (v: LimitsInput) =>
  Object.fromEntries(LIMIT_KEYS.map(k => [k, String(v[k])])) as LimitDraft;

export function gearDraft(draft: LimitDraft, count: 3 | 5, defaults?: Tasks['limits']['defaults']) {
  const result = { ...draft, gears: String(count) };
  const fallback = count === 3 ? [[60,70,100],[20,25,0],[65,100,135]]
    : [[55,65,75,88,100],[18,22,25,30,0],[60,80,100,120,135]];
  (['g','v','a'] as const).forEach((k, n) => {
    const values = defaults?.[`${k}${count}_default`] ?? fallback[n];
    for (let i = 0; i < 5; i++) result[(k + (i + 1)) as LimitKey] = String(values[i] ?? 0);
  });
  return result;
}

// Match limits_save_command, including Python's ties-to-even conversion to tenths.
function tenths(v: number) {
  const x = v * 10, floor = Math.floor(x);
  return x - floor === 0.5 && floor % 2 === 0 ? floor : Math.round(x);
}
export function validateLimits(draft: LimitDraft) {
  const errors: string[] = [];
  const values = { ...factoryLimits };
  function field(k: LimitKey, min: number, max: number, decimal = false) {
    const raw = draft[k] ?? '';
    const value = Number(raw);
    if (raw.length > 24 || !(decimal ? /^\d+(\.\d+)?$/ : /^\d+$/).test(raw) || value < min || value > max)
      errors.push(k + ' 需为 ' + min + '–' + max + (decimal ? '' : ' 整数'));
    Object.assign(values, { [k]: value });
    return value;
  }
  const gears = field('gears', 3, 5);
  if (gears !== 3 && gears !== 5) errors.push('请选择 3 或 5 档');
  const gap = gears === 3 ? 4 : 2;
  let prev = -10;
  for (let i = 1; i <= 5; i++) {
    const used = i <= gears;
    const g = field(('g' + i) as LimitKey, used ? 1 : 0, 100);
    const v = field(('v' + i) as LimitKey, 0, 60);
    const a = field(('a' + i) as LimitKey, used ? 30 : 0, 200);
    if (used && g - prev < gap) errors.push(i + ' 档比例须比上一档高至少 ' + gap + ' 个百分点');
    if (v > 0 && v < 5) errors.push(i + ' 档轮速须为 0 或 5–60');
    if (!used && a > 0 && a < 30) errors.push('备用档加速度需为 0 或 30–200');
    if (!used) Object.assign(values, { ['g'+i]: 0, ['v'+i]: 0, ['a'+i]: 0 });
    prev = g;
  }
  const taper = field('taper_kmh', 0.5, 5, true) * 2;
  if (Math.abs(taper - Math.round(taper)) > 1e-6) errors.push('渐降区间步长为 0.5 km/h');
  const imax = field('imax_a', 5, 25, true), oc = field('oc_a', 10, 30, true);
  const low = field('uvp_v', 18, 35, true), recovery = field('uvpr_v', 19, 44, true);
  const high = field('ovp_v', 37, 60, true);
  const td = field('td_c', 60, 115), tc = field('tc_c', 64, 125);
  field('stall', 0, 1);
  field('tgl', 0, 1);
  if (oc < imax) errors.push('SW_OC 不得低于 I_max');
  if (tc < td + 4) errors.push('停机温度须高于降额温度至少 4°C');
  if (recovery < low + 1 - 1e-9 || tenths(recovery) < tenths(low) + 10) errors.push('欠压恢复须高于欠压至少 1 V');
  if (high < recovery + 2 - 1e-9 || tenths(high) < tenths(recovery) + 20) errors.push('过压须高于欠压恢复至少 2 V');
  return { values, errors, warn: imax > 21 || oc > 25 };
}

type Cal = NonNullable<Tasks['cal']['snap']>;
export function calibrationSuggestions(s: Cal | null | undefined, voltage: string, clamp: string) {
  const parse = (v: string) => /^\d+(\.\d+)?$/.test(v) && Number.isFinite(+v) ? +v : NaN;
  const v = parse(voltage), a = parse(clamp);
  const peak = s ? Math.max(Math.abs(s.ia_a), Math.abs(s.ib_a), Math.abs(s.ic_a)) : 0;
  const q12 = s && v > 5 && s.vbus_v > 5
    ? Math.min(6144, Math.max(2048, Math.round(s.vcal_q12 * v / s.vbus_v))) : null;
  const q10 = s && a >= 0.5 && peak >= 0.3
    ? Math.min(4095, Math.max(256, Math.round(s.scale_q10 * a / peak))) : null;
  return { q12, q10, peak };
}

export function probeEstimate({ steps, summary, ang }: Tasks['probe']) {
  const active = ang === 0 ? 'rc' : ang === 120 ? 'rb' : 'ra';
  const clipped = steps.map((s, i) => {
    const prev = steps[i-1], kcl = Math.abs(s.kcl);
    const low = Math.min(s.ra, s.rb, s.rc), high = Math.max(s.ra, s.rb, s.rc);
    const flat = !!prev && s.icmd > prev.icmd && Math.abs(s[active] - prev[active]) < 15;
    const short = s.icmd >= 400 && s.imeas < s.icmd * 0.96;
    return s.rmin <= 116 || s.rmax >= 3980 ||
      ((low <= 136 || high >= 3960) && (flat || short || kcl >= 120)) ||
      ((low <= 710 || high >= 3386) && (flat || (short && kcl >= 150)));
  });
  const good = steps.filter((s,i) => !clipped[i] && s.imeas >= 150);
  let linear = good.length ? Math.max(...good.map(s => s.imeas)) : summary?.max_ok;
  if (summary?.reason && linear != null) linear = Math.min(linear, summary.max_ok);
  // Probe currents and voltage arrive in centiamps and centivolts.
  let rail = summary?.est_rail;
  const mean = (f: (s: typeof steps[number]) => number) => good.reduce((sum,s) => sum + f(s), 0) / good.length;
  if (good.length > 1) {
    const x = mean(s => s.imeas), variance = mean(s => (s.imeas - x) ** 2);
    const limits = (['ra','rb','rc'] as const).map(k => {
      const y = mean(s => s[k]);
      const slope = mean(s => (s.imeas - x) * (s[k] - y)) / variance;
      return variance > 100 && Math.abs(slope) > 1e-4 ? x + ((slope < 0 ? 116 : 3980) - y) / slope : 0;
    }).filter(n => n > 0);
    if (limits.length) rail = Math.round(Math.max(200, Math.min(6000, ...limits)));
  } else if (good.length) {
    const s = good[0], span = Math.max(...[s.ra,s.rb,s.rc].map(v => Math.abs(v - 2048)));
    if (span >= 80) rail = Math.round(1932 * s.imeas / span);
  }
  return { clipped, linear, rail };
}

export function currentFaults(tasks: Partial<Tasks>) {
  const faults = (['probe','cal','fw'] as const).flatMap(key => {
    const task = tasks[key];
    if (!task) return [];
    const reason = key === 'probe' && task.stage === 'done' ? tasks.probe?.summary?.reason : 0;
    const issue = (reason && reason !== 6) || task.error || task.fault || /^(error|fault|failed)$/i.test(task.stage ?? '') ||
      (key === 'fw' && /^(error|fault)$/i.test(tasks.fw?.variant ?? ''));
    return issue ? [key + ' · ' + (task.message || task.error || task.fault || task.stage || '固件异常')] : [];
  });
  const code = tasks.ctrl?.fault_hex;
  if (code && Number.parseInt(code, 16) > 0) faults.push('ctrl · ' + code);
  return faults;
}

export function riderFault(issue: string) {
  const names: Record<string, string> = {
    probe: '动力检测异常', cal: '电池检测异常', fw: '驱动系统识别异常', ctrl: '动力系统异常',
  };
  return names[issue.split(' · ')[0]] ?? '车辆状态异常';
}
