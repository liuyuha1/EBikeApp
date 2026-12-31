import type { AssistMode } from '../theme/tokens';

export const SIGNAL_CATALOG = [
  { id: 0, key: "ia", label: "A相电流 Ia", unit: "A", signed: true, scale: 0.01, dec: 2, group: "curr", pane: "top" },
  { id: 1, key: "ib", label: "B相电流 Ib", unit: "A", signed: true, scale: 0.01, dec: 2, group: "curr", pane: "top" },
  { id: 2, key: "ic", label: "C相电流 Ic", unit: "A", signed: true, scale: 0.01, dec: 2, group: "curr", pane: "top" },
  { id: 3, key: "id", label: "D轴电流 Id", unit: "A", signed: true, scale: 25.0 / 4096.0, dec: 2, group: "curr", pane: "bot" },
  { id: 4, key: "iq", label: "Q轴电流 Iq", unit: "A", signed: true, scale: 25.0 / 4096.0, dec: 2, group: "curr", pane: "bot" },
  { id: 5, key: "iq_ref", label: "Q轴目标 Iq_ref", unit: "A", signed: true, scale: 25.0 / 4096.0, dec: 2, group: "curr", pane: "bot" },
  { id: 6, key: "vbus", label: "母线电压 Vbus", unit: "V", signed: false, scale: 0.01, dec: 2, group: "volt", pane: "bot" },
  { id: 7, key: "rpm", label: "电机转速 RPM", unit: "rpm", signed: true, scale: 1.0, dec: 0, group: "rpm", pane: "bot" },
  { id: 8, key: "theta_ref", label: "参考电角度 θ_ref", unit: "°", signed: false, scale: 360.0 / 65536.0, dec: 1, group: "angle", pane: "top" },
  { id: 9, key: "theta_obs", label: "观测器角度 θ_obs", unit: "°", signed: false, scale: 360.0 / 65536.0, dec: 1, group: "angle", pane: "top" },
  { id: 10, key: "theta_err", label: "角度误差 Δθ", unit: "°", signed: true, scale: 0.01, dec: 2, group: "aerr", pane: "top" },
  { id: 11, key: "flux", label: "磁链幅值 |ψ|", unit: "mWb", signed: false, scale: 45.47284 / 16384.0, dec: 2, group: "flux", pane: "bot" },
  { id: 12, key: "sl_code", label: "无感状态/霍尔RPM", unit: "code", signed: true, scale: 1.0, dec: 0, group: "code", pane: "bot" },
  { id: 13, key: "vd", label: "D轴电压 Vd", unit: "V", signed: true, scale: 25.0 / 4096.0, dec: 2, group: "volt", pane: "top" },
  { id: 14, key: "vq", label: "Q轴电压 Vq", unit: "V", signed: true, scale: 25.0 / 4096.0, dec: 2, group: "volt", pane: "top" },
  { id: 15, key: "mod", label: "调制比 Mod", unit: "%", signed: false, scale: 100.0 / 16384.0, dec: 1, group: "pct", pane: "top" },
  { id: 16, key: "wheel_kmh", label: "轮速 Wheel", unit: "km/h", signed: false, scale: 0.1, dec: 1, group: "speed", pane: "bot" },
  { id: 17, key: "speed_scale", label: "S曲线限速系数", unit: "%", signed: false, scale: 100.0 / 4096.0, dec: 1, group: "pct", pane: "bot" },
  { id: 18, key: "phase_lim", label: "相电流上限", unit: "A", signed: false, scale: 0.01, dec: 2, group: "curr", pane: "top" },
  { id: 19, key: "ibus_est", label: "估测母线电流", unit: "A", signed: false, scale: 0.01, dec: 2, group: "curr", pane: "bot" },
  { id: 20, key: "thr_pct", label: "转把开度", unit: "%", signed: false, scale: 100.0 / 4096.0, dec: 1, group: "pct", pane: "bot" },
  { id: 21, key: "pas_pct", label: "助力需求", unit: "%", signed: false, scale: 100.0 / 4096.0, dec: 1, group: "pct", pane: "bot" },
  { id: 22, key: "cadence", label: "踏频 Cadence", unit: "rpm", signed: false, scale: 1.0, dec: 0, group: "rpm", pane: "bot" },
  { id: 23, key: "temp_c", label: "控制器温度", unit: "°C", signed: true, scale: 0.1, dec: 1, group: "temp", pane: "bot" },
] as const;
export const VCH_PRESETS = {
  foc: [0, 1, 2, 3, 4, 5, 6, 7],
  sensorless: [8, 9, 10, 4, 7, 11, 6, 12],
  ride: [4, 5, 18, 16, 17, 20, 21, 6],
  voltage: [13, 14, 15, 6, 3, 4, 7, 23],
};
export const SLOT_COLORS = ['#38bdf8', '#4ade80', '#fb923c', '#f43f5e', '#22c55e', '#facc15', '#c084fc', '#60a5fa'];


export type SignalKey = typeof SIGNAL_CATALOG[number]['key'];
export const CONSUMER_RIDE_CHANNELS = [16, 22, 6, 23, 4, 19, 7, 21];

const gearModes: AssistMode[] = ['OFF', 'ECO', 'NORM', 'SPORT', 'TURBO', 'SMART'];

export function resolveGearCount(
  ctrl?: { gear_count?: number | null; gear?: number | null } | null,
  limits?: { snap?: { gears?: number | null } | null } | null,
  isLive = true,
): 3 | 5 {
  if (ctrl?.gear_count === 3 || ctrl?.gear_count === 5) return ctrl.gear_count;
  const gears = limits?.snap?.gears;
  if (gears === 3 || gears === 5) return gears;
  if (ctrl?.gear != null && ctrl.gear > 3) return 5;
  return isLive ? 3 : 5;
}

export function gearLevelForMode(mode: AssistMode, gearCount: 3 | 5) {
  return Math.max(0, Math.min(gearCount, gearModes.indexOf(mode)));
}

export function modeForGearLevel(level: number | null | undefined, _gearCount: 3 | 5): AssistMode | null {
  // A reported level is authoritative even before the gear configuration has refreshed.
  if (level == null || !Number.isInteger(level) || level < 0) return null;
  return gearModes[Math.min(level, 5)];
}

type SpeedReading = { speed: number; hasSpeed: boolean; source: 'wheel' | 'stat' | 'rpm' | 'none' };
export function resolveLiveSpeed(
  samples?: Partial<Record<SignalKey, number | null>> | null,
  ctrl?: { kmh?: number | null } | null,
  wheelCircMm = 2198, motorGearRatio = 5,
): SpeedReading {
  if (samples?.wheel_kmh != null && Number.isFinite(samples.wheel_kmh))
    return { speed: Math.max(0, samples.wheel_kmh), hasSpeed: true, source: 'wheel' };
  if (ctrl?.kmh != null && Number.isFinite(ctrl.kmh))
    return { speed: Math.max(0, ctrl.kmh), hasSpeed: true, source: 'stat' };
  if (samples?.rpm != null && Number.isFinite(samples.rpm)) {
    const speed = Math.abs(samples.rpm) / Math.max(1, motorGearRatio) * wheelCircMm * 60 / 1_000_000;
    return { speed, hasSpeed: true, source: 'rpm' };
  }
  return { speed: 0, hasSpeed: false, source: 'none' };
}

export const RING_SIZE = 65536; // Five seconds at 8 kHz, with space for packet jitter.
export class TelemetryRingBuffer {
  revision = 0;
  hz = 0;
  readonly buffers = Array.from({ length: 8 }, () => new Float32Array(RING_SIZE));
  writeIndex = 0;
  size = 0;

  clear() {
    this.revision++;
    this.writeIndex = this.size = 0;
  }

  snapshot() {
    const copy = new TelemetryRingBuffer();
    copy.revision = this.revision;
    copy.writeIndex = this.writeIndex;
    copy.size = this.size;
    copy.hz = this.hz;
    this.buffers.forEach((buffer, slot) => copy.buffers[slot].set(buffer));
    return copy;
  }

  push(sample: readonly number[]) {
    this.revision++;
    for (let i = 0; i < 8; i++) this.buffers[i][this.writeIndex] = sample[i];
    this.writeIndex = (this.writeIndex + 1) & (RING_SIZE - 1);
    if (this.size < RING_SIZE) this.size++;
  }
}

export function validChannels(ids: unknown): ids is number[] {
  return Array.isArray(ids) && ids.length === 8 &&
    ids.every(id => Number.isInteger(id) && id >= 0 && id < SIGNAL_CATALOG.length);
}

export interface EbwsPacket {
  fmt: number;
  nch: number;
  count: number;
  hz: number;
  latest: number[];
  slCode: number;
}

export function decodeEbwsPacket(buf: ArrayBuffer, channelIds: number[], ring: TelemetryRingBuffer): EbwsPacket | null {
  if (buf.byteLength < 16) return null;
  const view = new DataView(buf);
  if (view.getUint32(0) !== 0x45425753) return null; // EBWS
  const fmt = view.getUint8(4);
  const nch = view.getUint8(5);
  const count = view.getUint16(6, true);
  const hz = view.getFloat32(8, true);
  if (!count || !Number.isFinite(hz) || hz < 0 || (fmt !== 1 && fmt !== 2)) return null;
  if (!nch || (fmt === 1 && (nch !== 8 || !validChannels(channelIds)))) return null;
  const stride = nch * (fmt === 1 ? 2 : 4);
  if (buf.byteLength !== 16 + count * stride) return null;

  // Reuse one row for the whole packet. Float frames are already in engineering units.
  if (ring.hz && Math.abs(hz - ring.hz) > ring.hz * 0.35) ring.clear();
  ring.hz = hz;
  const latest = new Array<number>(8).fill(0);
  let slCode = 0;
  for (let row = 0, off = 16; row < count; row++, off += stride) {
    if (fmt === 1) {
      slCode = 0;
      for (let slot = 0; slot < 8; slot++) {
        const signal = SIGNAL_CATALOG[channelIds[slot]];
        const pos = off + slot * 2;
        const raw = signal.signed ? view.getInt16(pos, true) : view.getUint16(pos, true);
        latest[slot] = raw * signal.scale;
        if (signal.id === 12 && raw < 0) slCode = -raw;
      }
    } else {
      for (let slot = 0; slot < Math.min(nch, 8); slot++) {
        // Legacy four-channel VOFA puts Iq in the fourth column, omitting Id.
        latest[nch === 4 && slot === 3 ? 4 : slot] = view.getFloat32(off + slot * 4, true);
      }
    }
    ring.push(latest);
  }
  return { fmt, nch, count, hz, latest, slCode };
}

// Approximate resting voltage of a 10S pack. Load sag and temperature affect this estimate.
const SOC_CURVE = [[31, 0], [33, 5], [34.5, 10], [35.5, 20], [36.5, 40], [37, 50],
  [37.7, 60], [38.5, 70], [39.5, 80], [40.5, 90], [42, 100]];

export function estimateBatterySoc(vbusV: number): number {
  if (!(vbusV > 31)) return 0;
  for (let i = 1; i < SOC_CURVE.length; i++) {
    const [v, soc] = SOC_CURVE[i];
    if (vbusV <= v) {
      const [lo, prev] = SOC_CURVE[i - 1];
      return Math.round(prev + (soc - prev) * (vbusV - lo) / (v - lo));
    }
  }
  return 100;
}

export const LIMIT_KEYS = [
  'imax_a', 'gears', 'g1', 'g2', 'g3', 'g4', 'g5', 'v1', 'v2', 'v3', 'v4', 'v5',
  'a1', 'a2', 'a3', 'a4', 'a5', 'taper_kmh', 'oc_a', 'uvp_v', 'uvpr_v', 'ovp_v',
  'td_c', 'tc_c', 'stall', 'tgl',
] as const;
export type LimitsInput = Record<typeof LIMIT_KEYS[number], number> & {
  gears: 3 | 5; stall: 0 | 1; tgl: 0 | 1;
};
export interface CalibrationInput { vbus_q12: number; scale_q10: number; pgnd: 0 | 1 }
export type StreamRate = 100 | 200 | 500 | 1000 | 2000 | 4000 | 8000;
type Task = { stage: string; message: string; updated_at: number; esp_connected?: boolean; error?: string; fault?: string };
type Motor = Record<'rs_mOhm' | 'vleg_mv' | 'ld_uH' | 'lq_uH' | 'psif_0p01mwb' | 'cal' | 'saved', number>
  & { lq_raw_uH?: number };
type Calibration = Record<'vbus_v' | 'vraw' | 'vcal_q12' | 'scale_q10' | 'pgnd' | 'ia_a' | 'ib_a' | 'ic_a'
  | 'za' | 'zb' | 'zc' | 'ra' | 'rb' | 'rc' | 'dc_on' | 'dc_ang' | 'dc_a', number>;
type ProbeStep = Record<'icmd' | 'imeas' | 'ia' | 'ib' | 'ic' | 'ra' | 'rb' | 'rc' | 'rmin' | 'rmax' | 'vbus' | 'vd' | 'kcl', number>;
type ProbeSummary = Record<'reason' | 'ang' | 'max_ok' | 'trip' | 'vbus0' | 'vmin' | 'rmin' | 'rmax' | 'scale' | 'pgnd' | 'est_rail', number>;
type Blocker = { id: string; label: string; stage: string; detail: string; can_close: boolean; danger: boolean };
type DiagnosticRow = [ts: number, grade: number, load: number, torque: number, temp: number, resistance: number, flags: number];
export type Preset = {
  id: string; label: string; variant: string; uart: string; desc: string; available: boolean;
  size: number; crc32_hex: string; sha256: string; filename: string; updated_at: number;
};
export interface Tasks {
  ctrl: Task & {
    gear: number | null; drive: number | null; kmh: number | null;
    gear_count?: number | null;
    display_online?: boolean;
    brake_active?: boolean;
    app_gear_override?: boolean;
    vbus_v: number | null; ibus_a: number | null; fault_hex: string | null;
    moe: boolean | null; boot: number | null; owned_by_display: boolean; light: boolean | null;
  };
  status: {
    esp_connected: boolean; esp_accept_enabled: boolean; is_local_lan: boolean; esp_addr: string | null;
    live_hz: number; ws_hz: number; target_hz: number; fmt: number; nch: number; total_frames: number;
    uptime_s: number; web_clients: number; vrate_supported: boolean; vrate2_supported: boolean;
    uplink_mode: string; rx_bytes: number; udp_rx_bytes: number; udp_pkts: number; udp_lost: number;
    compact_frames: number; viewers: number; current_file: string | null;
  };
  fw: Partial<Task> & { variant: string; name: string; uart: string; uvp_v: number | null; caps: string[]; raw: string; updated_at: number };
  vch: Task & { channels: number[]; supported: boolean; source: string };
  limits: Task & { snap: LimitsInput | null; defaults: LimitsInput &
    Record<'g3_default' | 'v3_default' | 'a3_default' | 'g5_default' | 'v5_default' | 'a5_default', number[]> };
  cal: Task & { snap: Calibration | null };
  probe: Task & { ang: number; max_a: number; step_a: number; steps: ProbeStep[]; summary: ProbeSummary | null; blockers: Blocker[] };
  paramid: Task & { step: number; progress: number; pending_save: boolean; default_motor: Motor;
    current_motor: Motor | null; measured_motor: Motor | null; motor: Motor | null };
  ota: Task & { progress: number; staged: Pick<Preset, 'filename' | 'size' | 'sha256' | 'crc32_hex'> | null; presets: Preset[] };
  diag: Partial<{ ts: number; grade_pct: number; load_nm: number; te_nm: number; temp_cu_c: number;
    rs_mOhm: number; rs_mohm: number; flags: number; grade_valid: boolean; pas_active: boolean; temp_measured: boolean;
    rs_probing: boolean; probe_cnt: number; t_amb_c: number }>;
  webtest: { mode: 'off' | 'pct' | 'iq'; val: number; epoch: number; esp_connected: boolean; web_clients: number; updated_at: number };
}
type Result = { ok: boolean; error?: string | null; message?: string };
type Reply<K extends keyof Tasks> = Result & Pick<Tasks, K>;
type Query = Record<string, string | number>;

export class EbikeApiClient {
  readonly baseUrl: string;

  constructor(url: string) {
    this.baseUrl = url.trim().replace(/\/+$/, '');
  }

  private async request<T>(path: string, query?: Query, body?: ArrayBuffer, headers?: Record<string, string>): Promise<T> {
    const params = Object.entries(query ?? {}).map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&');
    const url = this.baseUrl + '/api/' + path + (params ? '?' + params : '');
    const abort = new AbortController();
    const timer = setTimeout(() => abort.abort(), 20000);
    try {
      const res = await fetch(url, {
        method: query ? 'POST' : 'GET', signal: abort.signal, body, headers,
      });
      const data = await res.json();
      // A display takeover is a valid response containing the actual gear.
      if (path === 'ctrl/gear' && data.ctrl && (data.ctrl.owned_by_display || data.owned_by_display) &&
          (res.status === 409 || data.ok === false))
        return { ...data, ok: false, ctrl: { ...data.ctrl, owned_by_display: true } } as T;
      if (!res.ok || data.ok === false) throw new Error(data.error || data.message || 'HTTP ' + res.status);
      return data as T;
    } finally {
      clearTimeout(timer);
    }
  }

  status = () => this.request<Tasks['status']>('status');
  ctrlStatus = () => this.request<Tasks['ctrl']>('ctrl/status');
  ctrlStat = () => this.request<Reply<'ctrl'>>('ctrl/stat', {});
  ctrlGear = (level: number) => this.request<Reply<'ctrl'>>('ctrl/gear', { level });
  ctrlLight = (on: boolean) => this.request<Reply<'ctrl'>>('ctrl/light', { on: Number(on) });
  fwStatus = () => this.request<Tasks['fw']>('fw/status');
  fwDetect = () => this.request<Reply<'fw'>>('fw/detect', {});
  serverAccept = (enabled: boolean) => this.request<Result & Pick<Tasks['status'], 'esp_accept_enabled' | 'is_local_lan'>>('server/accept', { enabled: Number(enabled) });
  streamRate = (hz: StreamRate) => this.request<Result & { target_hz: number; applied_mcu: boolean; vrate_supported: boolean; vrate2_supported: boolean }>('stream/rate', { hz });
  vchSet(channels: number[]) {
    if (!validChannels(channels)) throw new RangeError('Expected eight channel IDs in 0..23');
    return this.request<Reply<'vch'>>('vch/set', { ch: channels.join(',') });
  }

  limitsStatus = () => this.request<Tasks['limits']>('limits/status');
  limitsRead = () => this.request<Reply<'limits'>>('limits/read', {});
  limitsReset = () => this.request<Reply<'limits'>>('limits/reset', {});
  limitsSave(input: LimitsInput) {
    const query: Query = {};
    for (const key of LIMIT_KEYS) query[key] = input[key];
    return this.request<Reply<'limits'>>('limits/save', query);
  }

  calStatus = () => this.request<Tasks['cal']>('cal/status');
  calRead = () => this.request<Reply<'cal'>>('cal/read', {});
  calDc = (ang: number, deci_a: number) => this.request<Reply<'cal'>>('cal/dc', { ang, deci_a });
  calSave = ({ vbus_q12, scale_q10, pgnd }: CalibrationInput) => this.request<Reply<'cal'>>('cal/save', { vbus_q12, scale_q10, pgnd });
  calReset = () => this.request<Reply<'cal'>>('cal/reset', {});

  probeStatus = () => this.request<Tasks['probe']>('probe/status');
  probeStart = (ang: number, max_a: number, step_a = 1) => this.request<Reply<'probe'>>('probe/start', { ang, max_a, step_a });
  probeStop = () => this.request<Reply<'probe'>>('probe/stop', {});
  probeClearBlocker = (id: string, force = false) => this.request<Reply<'probe'>>('probe/clear_blocker', { id, force: Number(force) });

  paramidStatus = () => this.request<Tasks['paramid']>('paramid/status');
  paramidRead = () => this.request<Reply<'paramid'>>('paramid/read', {});
  paramidStart = () => this.request<Reply<'paramid'>>('paramid/start', {});
  paramidSave = () => this.request<Reply<'paramid'>>('paramid/save', {});
  paramidDiscard = () => this.request<Reply<'paramid'>>('paramid/discard', {});
  paramidStop = () => this.request<Reply<'paramid'>>('paramid/stop', {});
  paramidReset = () => this.request<Reply<'paramid'>>('paramid/reset', {});

  otaStatus = () => this.request<Tasks['ota']>('stm32_ota/status');
  otaPresets = () => this.request<Result & { presets: Preset[] }>('stm32_ota/presets');
  otaSelect = (preset: string) => this.request<Reply<'ota'>>('stm32_ota/select', { preset });
  otaStart = (sha256: string) => this.request<Reply<'ota'>>('stm32_ota/start', {}, undefined, { 'X-Staged-SHA256': sha256 });
  otaUpload = (name: string, binary: ArrayBuffer) => this.request<Reply<'ota'>>('stm32_ota/upload', { name }, binary, { 'Content-Type': 'application/octet-stream' });

  diagStatus = () => this.request<{ diag: Tasks['diag']; history: DiagnosticRow[] }>('diag/status');
  diagRprobe = () => this.request<Result>('diag/rprobe', {});
  diagTamb = (c: number) => this.request<Result>('diag/tamb', { c });
  diagRszero = () => this.request<Result>('diag/rszero', {});
  webtestStatus = () => this.request<Tasks['webtest']>('webtest/status');
  webtestCmd = (mode: 'pct' | 'iq', val: number, epoch: number) => this.request<Result & Tasks['webtest']>('webtest/cmd', { mode, val, epoch });
  webtestStop = () => this.request<Result & Tasks['webtest']>('webtest/stop', {});
  singStart = (track: 1 | 2 | 3) => this.request<Result & { track: number }>('sing/start', { track });
  singStop = () => this.request<Result>('sing/stop', {});
}
