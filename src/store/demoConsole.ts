import { resolveGearCount, VCH_PRESETS, type Tasks, type CalibrationInput, type LimitsInput, type Preset } from '../protocol/ebikeProtocol';
import { draftOf, factoryLimits, gearDraft, validateLimits } from '../protocol/engineering';

const ready = { stage: 'ready', updated_at: 0, message: '演示数据' };
const demoLimits = validateLimits(gearDraft(draftOf(factoryLimits), 5)).values;
const motor = { rs_mOhm: 127, vleg_mv: 769, ld_uH: 200, lq_uH: 216, psif_0p01mwb: 1351, cal: 0, saved: 0 };
const calibration = { vbus_v: 40.1, vraw: 2650, vcal_q12: 4252, scale_q10: 1479, pgnd: 1,
  ia_a: 0, ib_a: 0, ic_a: 0, za: 2049, zb: 2046, zc: 2048, ra: 2048, rb: 2047, rc: 2049,
  dc_on: 0, dc_ang: 0, dc_a: 0 };
const presets: Preset[] = ['webtest','sensorless','hall'].map((id,i) => ({
  id, variant: id, label: ['最新测试版','最新无感量产版','最新霍尔量产版'][i], filename: id + '.bin',
  available: true, size: 55200, updated_at: 0, uart: i ? 'USART3' : 'USART1', desc: '模拟固件',
  sha256: 'demo-' + id, crc32_hex: 'DEMO',
}));
type DemoTasks = Omit<Tasks,'status' | 'webtest'>;

// Deliberately has no HTTP transport. State belongs to one demo connection.
export class DemoConsole {
  data: DemoTasks = {
    ctrl: { ...ready, gear: 3, gear_count: demoLimits.gears, display_online: false, brake_active: false,
      app_gear_override: false, drive: 0, kmh: 0, vbus_v: 40.1, ibus_a: 0, fault_hex: '0x0000',
      moe: false, boot: 1, owned_by_display: false, light: false, esp_connected: true },
    limits: { ...ready, snap: demoLimits, defaults: { ...factoryLimits,
      g3_default: [60,70,100], v3_default: [20,25,0], a3_default: [65,100,135],
      g5_default: [55,65,75,88,100], v5_default: [18,22,25,30,0], a5_default: [60,80,100,120,135] } },
    cal: { ...ready, snap: calibration },
    diag: { grade_pct: 1.4, grade_valid: true, load_nm: 3.5, temp_cu_c: 35, rs_mOhm: 127 },
    probe: { ...ready, steps: [], ang: 0, max_a: 10, step_a: 1, summary: null, blockers: [] },
    paramid: { ...ready, progress: 0, step: 0, default_motor: motor, current_motor: motor,
      measured_motor: null, motor, pending_save: false },
    ota: { ...ready, presets, staged: null, progress: 0 },
    fw: { name: 'EBike V3.4 Demo', variant: 'demo', uart: '', caps: [], raw: '', updated_at: 0, uvp_v: null },
    vch: { ...ready, channels: VCH_PRESETS.foc, supported: true, source: 'demo' },
  };

  private patch<K extends keyof DemoTasks>(key: K, patch: Partial<DemoTasks[K]>) {
    this.data = { ...this.data, [key]: { ...this.data[key], updated_at: Date.now()/1000, ...patch } };
  }
  ctrlStatus = async () => this.data.ctrl;
  ctrlStat = async () => ({ ok: true, error: null, ctrl: this.data.ctrl });
  ctrlGear = async (gear: number) => {
    const count = resolveGearCount(this.data.ctrl, this.data.limits, false);
    if (!Number.isInteger(gear) || gear < 0 || gear > count) throw new RangeError('档位范围为 0–' + count);
    this.patch('ctrl', { gear });
    return this.ctrlStat();
  };
  ctrlLight = async (light: boolean) => {
    this.patch('ctrl', { light });
    return this.ctrlStat();
  };
  vchSet = async (channels: number[]) => this.patch('vch', { channels });
  limitsRead = async () => this.patch('limits', { message: '已读取模拟参数' });
  private setLimits(snap: LimitsInput, message: string) {
    const { gear } = this.data.ctrl;
    this.patch('limits', { snap, message });
    this.patch('ctrl', { gear_count: snap.gears, gear: gear == null ? null : Math.min(gear, snap.gears) });
  }
  limitsReset = async () => this.setLimits(factoryLimits, '演示参数已恢复');
  limitsSave = async (snap: LimitsInput) => this.setLimits(snap, '已保存至本次演示');
  calRead = async () => this.patch('cal', { message: '已读取模拟采样' });
  calReset = async () => this.patch('cal', { snap: calibration, stage: 'ready', message: '演示校准已恢复' });
  calSave = async (input: CalibrationInput) => this.patch('cal', { snap: { ...calibration,
    vcal_q12: input.vbus_q12, vbus_v: 40.1 * input.vbus_q12 / 4252,
    scale_q10: input.scale_q10, pgnd: input.pgnd }, message: '已保存至本次演示' });
  calDc = async (ang: number, deci: number) => {
    const a = deci / 10;
    const [ia_a, ib_a, ic_a] = [240,120,0].map(phase => phase === ang ? a : -a/2);
    this.patch('cal', { stage: a ? 'dc' : 'ready', message: a ? '模拟打流中' : '打流已停止，已保留采样',
      snap: { ...this.data.cal.snap!, ...(a ? { ia_a, ib_a, ic_a } : {}), dc_ang: ang, dc_a: a, dc_on: Number(!!a) } });
  };
  probeStart = async (ang: number, max_a: number, step_a: number) =>
    this.patch('probe', { stage: 'running', steps: [], ang, max_a, step_a, message: '正在模拟阶梯探底' });
  probeStop = async () => this.patch('probe', { stage: 'stopped', message: '已停止' });
  paramidRead = async () => this.patch('paramid', { message: '已读取模拟电机参数' });
  paramidStart = async () => this.patch('paramid', { stage: 'running', progress: 0, message: '模拟辨识中', measured_motor: null });
  paramidSave = async () => this.patch('paramid', { stage: 'saved', current_motor: this.data.paramid.measured_motor,
    pending_save: false, message: '已保存至本次演示' });
  paramidDiscard = async () => this.patch('paramid', { ...ready, measured_motor: null, pending_save: false, progress: 0 });
  paramidStop = this.paramidDiscard;
  paramidReset = async () => { await this.paramidDiscard(); this.patch('paramid', { current_motor: motor }); };
  otaPresets = async () => ({ presets });
  otaSelect = async (id: string) => this.patch('ota', { staged: presets.find(p => p.id === id)!,
    stage: 'staged', progress: 0, message: '模拟固件已就绪' });
  otaUpload = async (filename: string, binary: ArrayBuffer) => this.patch('ota', {
    staged: { filename, size: binary.byteLength, sha256: 'demo-file', crc32_hex: 'DEMO' },
    stage: 'staged', progress: 0, message: '仅本地模拟，未上传' });
  otaStart = async () => this.patch('ota', { stage: 'downloading', progress: 0, message: '正在模拟升级' });

  tick(now: number) {
    const { probe: p, cal, paramid, ota } = this.data;
    if (cal.stage === 'dc' && now / 1000 - cal.updated_at >= 10) void this.calDc(0,0);
    if (p.stage === 'running' && now/1000 - p.updated_at >= 0.18) {
      const icmd = Math.min(p.max_a, (p.steps.length + 1) * p.step_a) * 100;
      const imeas = Math.min(3240, Math.round(icmd * 0.99));
      const [ia,ib,ic] = [240,120,0].map(phase => phase === p.ang ? imeas : -imeas/2);
      const [ra,rb,rc] = [ia,ib,ic].map(v => Math.round(2048 + v * 0.6));
      const step = { icmd, imeas, ia, ib, ic, ra, rb, rc, rmin: Math.min(ra,rb,rc)-2,
        rmax: Math.max(ra,rb,rc)+2, kcl: 0, vbus: 4010 - icmd/20, vd: 0 };
      const done = icmd >= p.max_a*100 || step.rmax >= 3980;
      this.patch('probe', { steps: [...p.steps,step], stage: done ? 'done' : 'running',
        message: done ? '模拟探底结束' : p.message });
    }
    if (paramid.stage === 'running') {
      const progress = paramid.progress + 4;
      this.patch('paramid', progress < 100 ? { progress } : { progress, stage: 'confirm',
        measured_motor: { ...motor, rs_mOhm: 130, ld_uH: 203 }, pending_save: true, message: '模拟辨识完成，等待确认' });
    }
    if (ota.stage === 'downloading') {
      const progress = ota.progress + 2;
      this.patch('ota', { progress, stage: progress === 100 ? 'done' : 'downloading',
        message: progress === 100 ? '模拟升级完成' : progress < 55 ? '模拟下载' : '模拟写入' });
    }
  }
}
