import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useEffectEvent, useMemo, useRef, useState, type PropsWithChildren, type RefObject } from 'react';
import { AppState, useColorScheme } from 'react-native';
import { useReducedMotion, useSharedValue, withTiming, Easing, type SharedValue } from 'react-native-reanimated';
import {
  decodeEbwsPacket, EbikeApiClient, SIGNAL_CATALOG, TelemetryRingBuffer, validChannels,
  CONSUMER_RIDE_CHANNELS, gearLevelForMode, modeForGearLevel, resolveGearCount, resolveLiveSpeed,
  VCH_PRESETS, type SignalKey, type Tasks,
} from '../protocol/ebikeProtocol';
import { darkTheme, lightTheme, modeFor, type AssistMode, type Theme } from '../theme/tokens';
import { currentFaults, riderFault } from '../protocol/engineering';
import { controllerChanges } from './controllerSync';
import { DemoConsole } from './demoConsole';
import { advanceRide, finishRide, idle, newRide, reading, recordGpsSample, Simulator, withGpsSpeed,
  type GpsSample, type Reading, type RideSession } from './ride';
import { startGpsWatch, type GpsStatus } from './gpsTracker';
import { RideStorage } from './rideStorage';
import { buildLiveActivityPayload, RideActivityController } from './liveActivity';
import { startRideLiveActivity, endRideLiveActivity, updateRideLiveActivity } from '../../modules/ebike-live-activity';

export interface Preferences {
  connectionMode: 'lan' | 'cloud' | 'demo';
  lanUrl: string;
  cloudUrl: string;
  themeMode: 'system' | 'light' | 'dark';
  unit: 'km' | 'mi';
  airflowEnabled: boolean;
  sceneryEnabled: boolean;
  reducedMotion: boolean;
  keepAwake: boolean;
  gpsEnabled: boolean;
  liveActivityEnabled: boolean;
  wheelCircMm: number;
  motorGearRatio: number;
  headlightOn: boolean;
  vehicleName: string;
  assistMode: AssistMode;
  totalOdoKm: number;
  rideHistory: RideSession[];
}

const defaults: Preferences = {
  connectionMode: 'demo', lanUrl: 'http://192.168.0.135:18082', cloudUrl: 'http://156.233.233.7',
  themeMode: 'system', unit: 'km', airflowEnabled: true, sceneryEnabled: true, reducedMotion: false,
  keepAwake: true, gpsEnabled: true, liveActivityEnabled: true, wheelCircMm: 2198, motorGearRatio: 5, headlightOn: false,
  vehicleName: '我的自行车', assistMode: 'SPORT', totalOdoKm: 0, rideHistory: [],
};
const taskNames = ['status', 'ctrl', 'fw', 'vch', 'limits', 'cal', 'probe', 'paramid', 'ota', 'diag', 'webtest'];

type Feedback = { ok: boolean; message: string; ownedByDisplay?: boolean };

interface Controls {
  prefs: Preferences;
  ready: boolean;
  theme: Theme;
  dark: boolean;
  reduceMotion: boolean;
  updatePrefs: (changes: Partial<Preferences>) => void;
  ringRef: RefObject<TelemetryRingBuffer>;
  liveSpeedShared: SharedValue<number>;
  api: EbikeApiClient | null;
  controller: EbikeApiClient | DemoConsole;
  applyAssistMode: (mode: AssistMode) => Promise<Feedback>;
  toggleHeadlight: () => Promise<Feedback>;
  markScopeChannelOverride: (active: boolean) => void;
  refreshController: () => Promise<void>;
  refreshDiagnostics: () => Promise<void>;
  startRide: () => void;
  togglePause: () => void;
  endRide: () => void;
}
interface LiveState extends Partial<Tasks> {
  gpsStatus: GpsStatus;
  liveActivityActive: boolean;
  samples?: Partial<Record<SignalKey, number>>;
  faultLog?: string[];
  telemetry: Reading;
  rideSession: RideSession | null;
  connected: boolean;
  streaming: boolean;
}

const ControlsContext = createContext<Controls | null>(null);
const initialLive: LiveState = { telemetry: idle, rideSession: null, connected: false, streaming: false,
  gpsStatus: 'off', liveActivityActive: false };
const LiveContext = createContext<LiveState>(initialLive);

export function useBikeSettings() {
  const value = useContext(ControlsContext);
  if (!value) throw new Error('EbikeProvider is missing');
  return value;
}
export function useEbike() {
  return { ...useBikeSettings(), ...useContext(LiveContext) };
}

function snapshot(ride: RideSession | null) {
  return ride && { ...ride, assistSeconds: { ...ride.assistSeconds } };
}

export function EbikeProvider({ children }: PropsWithChildren) {
  const [prefs, setPrefs] = useState(defaults);
  const [storage] = useState(() => new RideStorage(AsyncStorage));
  const [ready, setReady] = useState(false);
  const [live, setLive] = useState<LiveState>(initialLive);
  const [ring] = useState(() => new TelemetryRingBuffer());
  const ringRef = useRef(ring);
  const session = useRef<RideSession | null>(null);
  const gpsStatus = useRef<GpsStatus>('off');
  const [activity] = useState(() => new RideActivityController({
    start: startRideLiveActivity, update: updateRideLiveActivity, end: endRideLiveActivity,
  }));
  const refreshTick = useRef<((sample?: GpsSample) => boolean) | null>(null);
  const [sim] = useState(() => new Simulator());
  const liveSpeedShared = useSharedValue(0);
  const system = useColorScheme();
  const dark = (prefs.themeMode === 'system' ? system : prefs.themeMode) === 'dark';
  const reduceMotion = useReducedMotion() || prefs.reducedMotion;
  const { connectionMode, lanUrl, cloudUrl, assistMode, headlightOn, wheelCircMm, motorGearRatio } = prefs;
  const api = useMemo(() => connectionMode === 'demo' ? null :
    new EbikeApiClient(connectionMode === 'lan' ? lanUrl : cloudUrl), [connectionMode, lanUrl, cloudUrl]);

  const watching = api && prefs.gpsEnabled && !live.rideSession?.paused ? live.rideSession?.startedAt : undefined;
  const acceptFix = useEffectEvent((sample: GpsSample) => {
    const ride = session.current;
    if (!ride || !prefs.gpsEnabled || ride.paused || ride.simulated || ride.startedAt !== watching) return false;
    return refreshTick.current?.(sample) ?? false;
  });
  useEffect(() => {
    if (watching == null) return;
    const abort = new AbortController();
    const current = session.current;
    const watch = startGpsWatch(acceptFix, status => { gpsStatus.current = status; }, abort.signal);
    return () => {
      abort.abort();
      if (current) delete current.gps;
      gpsStatus.current = 'off';
      void watch.then(stop => stop());
    };
  }, [watching]);

  // A lock-screen GPS delivery may be the only JS execution time we get.
  // Publish directly in that window, sharing the foreground throttle.
  const publishBackground = useEffectEvent((ride: RideSession, data: Reading) => {
    if (prefs.liveActivityEnabled) void activity.publish(buildLiveActivityPayload(prefs, ride, data));
  });

  useEffect(() => {
    if (prefs.liveActivityEnabled && live.rideSession) {
      void activity.publish(buildLiveActivityPayload(prefs, live.rideSession, live.telemetry));
    } else {
      void activity.stop();
    }
  }, [activity, prefs, live.rideSession, live.telemetry]);
  useEffect(() => () => { void activity.stop(); }, [activity]);

  useEffect(() => {
    let active = true;
    storage.load(defaults).then(saved => {
      if (active) setPrefs(saved);
    }).catch(error => console.warn('Preference load failed', error)).finally(() => {
      if (active) setReady(true);
    });
    return () => { active = false; };
  }, [storage]);
  useEffect(() => {
    if (ready) storage.save(prefs)
      .catch(error => console.warn('Preference save failed', error));
  }, [ready, prefs, storage]);

  const updatePrefs = useCallback((changes: Partial<Preferences>) => {
    setPrefs(prev => ({ ...prev, ...changes }));
  }, []);

  const lastPacket = useRef(0);
  const channels = useRef(VCH_PRESETS.foc);
  const signals = useRef<Partial<Record<SignalKey, number>>>({});
  const packetHz = useRef(0);
  const tasks = useRef<Partial<Tasks>>({});
  const [demo] = useState(() => new DemoConsole());
  const faultLog = useRef<string[]>([]);
  const previousFaults = useRef<string[]>([]);
  const connection = useRef(0);
  const socketOpen = useRef(false);
  const scopeCustomChannels = useRef(false);
  const pendingGear = useRef<AssistMode | null>(null);
  const lastAppGearCtrlAt = useRef(0);
  const lastAppLightCtrlAt = useRef(0);
  const gearBusy = useRef(false);
  const lightBusy = useRef(false);
  const diagnosticBusy = useRef(false);
  const syncBusy = useRef(false);
  const statRead = useRef(false);
  const nextChannelAttempt = useRef(0);
  const lastCtrl = useRef(0);
  const blockers = useRef<Tasks['probe']['blockers']>([]);
  const markScopeChannelOverride = useCallback((active: boolean) => {
    scopeCustomChannels.current = active;
  }, []);

  const acceptController = useCallback((ctrl: Tasks['ctrl']) => {
    const current = tasks.current.ctrl;
    // A display event may have arrived before an older HTTP response completed.
    if (current && (current.updated_at ?? 0) > (ctrl.updated_at ?? 0)) return current;
    if (current?.updated_at !== ctrl.updated_at) lastCtrl.current = Date.now();
    tasks.current = { ...tasks.current, ctrl };
    return ctrl;
  }, []);

  const refreshController = useCallback(async () => {
    const epoch = connection.current;
    const { ctrl } = await (api ?? demo).ctrlStat();
    if (epoch === connection.current && ctrl) acceptController(ctrl);
  }, [api, demo, acceptController]);

  const online = useCallback(() => socketOpen.current &&
    (!!tasks.current.status?.esp_connected || Date.now() - lastPacket.current < 1500), []);

  const applyAssistMode = useCallback(async (mode: AssistMode): Promise<Feedback> => {
    if (gearBusy.current) return { ok: false, message: '正在切换档位' };
    const epoch = connection.current;
    const count = resolveGearCount(tasks.current.ctrl, tasks.current.limits, !!api);
    const level = gearLevelForMode(mode, count);
    const target = modeForGearLevel(level, count) ?? mode;
    updatePrefs({ assistMode: target });
    if (api && !online()) {
      pendingGear.current = target;
      return { ok: true, message: '已暂存档位，连接车辆后生效' };
    }
    gearBusy.current = true;
    pendingGear.current = null;
    const previous = modeForGearLevel(tasks.current.ctrl?.gear, count) ?? assistMode;
    try {
      const { ctrl } = await (api ?? demo).ctrlGear(level);
      if (epoch !== connection.current) throw new Error();
      lastAppGearCtrlAt.current = ctrl.updated_at ?? 0;
      const latest = acceptController(ctrl);
      const actual = modeForGearLevel(latest.gear, resolveGearCount(latest, tasks.current.limits, !!api));
      if (ctrl.owned_by_display || latest.owned_by_display) {
        updatePrefs({ assistMode: actual ?? previous });
        return { ok: false, ownedByDisplay: true, message: '实体仪表在线，档位由仪表控制' };
      }
      const confirmed = actual ?? target;
      if (confirmed !== target) updatePrefs({ assistMode: confirmed });
      const prefix = api && !latest.display_online ? '实车已切至 ' : '已切至 ';
      return { ok: true, message: prefix + confirmed + ' (' + modeFor(confirmed).level + ')' };
    } catch {
      if (epoch === connection.current) updatePrefs({ assistMode: previous });
      return { ok: false, message: '档位切换失败，请检查车辆连接' };
    } finally {
      if (epoch === connection.current) gearBusy.current = false;
    }
  }, [api, demo, online, updatePrefs, acceptController, assistMode]);

  const toggleHeadlight = useCallback(async (): Promise<Feedback> => {
    if (api && !online()) return { ok: false, message: '请先连接车辆' };
    if (lightBusy.current) return { ok: false, message: '正在切换大灯' };
    const epoch = connection.current;
    const next = !(tasks.current.ctrl?.light ?? headlightOn);
    lightBusy.current = true;
    try {
      const { ctrl } = await (api ?? demo).ctrlLight(next);
      if (epoch !== connection.current) throw new Error();
      lastAppLightCtrlAt.current = ctrl.updated_at ?? 0;
      const latest = acceptController(ctrl);
      const on = latest.light ?? next;
      updatePrefs({ headlightOn: on });
      return { ok: on === next, message: on ? '大灯已开启' : '大灯已关闭' };
    } catch {
      return { ok: false, message: '大灯切换失败，请检查车辆连接' };
    } finally {
      if (epoch === connection.current) lightBusy.current = false;
    }
  }, [api, demo, online, updatePrefs, acceptController, headlightOn]);

  // The bridge serializes stat and channel changes on the same port.
  const syncController = useCallback(async (now: number) => {
    if (!api || !online() || syncBusy.current || diagnosticBusy.current || gearBusy.current ||
        lightBusy.current || blockers.current.length) return;
    const epoch = connection.current;
    const { status, vch } = tasks.current;
    syncBusy.current = true;
    try {
      if (!statRead.current && status?.esp_connected) {
        statRead.current = true;
        await refreshController();
      } else if (pendingGear.current && statRead.current) {
        await applyAssistMode(pendingGear.current);
      } else if (vch?.supported && !scopeCustomChannels.current && now >= nextChannelAttempt.current &&
          (!vch.channels.includes(16) || (session.current && CONSUMER_RIDE_CHANNELS.some(id => !vch.channels.includes(id))))) {
        nextChannelAttempt.current = now + 15000;
        await api.vchSet(CONSUMER_RIDE_CHANNELS);
      }
    } catch {
      // Older bridges can still stream samples without supporting stat.
    } finally {
      if (epoch === connection.current) syncBusy.current = false;
    }
  }, [api, online, refreshController, applyAssistMode]);

  const refreshDiagnostics = useCallback(async () => {
    const epoch = connection.current;
    const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
    if (!api) { await delay(900); await refreshController(); return; }
    const check = () => {
      if (epoch !== connection.current || !socketOpen.current) throw new Error('连接已改变，请重新读取');
    };
    // Each command temporarily owns the serial port. HTTP success only means queued.
    const waitForPort = async () => {
      for (let retry = 0; retry < 60; retry++) {
        await delay(200);
        check();
        const state = await api.probeStatus();
        check();
        if (!state.blockers.length) return;
      }
      throw new Error('控制器仍在忙，请稍后重试');
    };
    diagnosticBusy.current = true;
    try {
      await waitForPort();
      await api.fwDetect();
      await waitForPort();
      const fw = await api.fwStatus();
      check();
      await api.calRead();
      await waitForPort();
      const cal = await api.calStatus();
      check();
      await api.limitsRead();
      await waitForPort();
      const [limits, {diag}] = await Promise.all([api.limitsStatus(), api.diagStatus()]);
      check();
      tasks.current = { ...tasks.current, fw, cal, limits, diag };
      await refreshController();
      check();
      if (!cal.snap || !limits.snap || cal.stage === 'error' || limits.stage === 'error')
        throw new Error('车辆信息不完整');
    } finally {
      if (epoch === connection.current) diagnosticBusy.current = false;
    }
  }, [api, refreshController]);

  useEffect(() => {
    if (!ready || api) return;
    const level = gearLevelForMode(assistMode, resolveGearCount(demo.data.ctrl, demo.data.limits, false));
    if (demo.data.ctrl.gear !== level) void demo.ctrlGear(level);
    if (demo.data.ctrl.light !== headlightOn) void demo.ctrlLight(headlightOn);
  }, [ready, api, demo, assistMode, headlightOn]);

  const syncControlPrefs = useEffectEvent(() => {
    const { ctrl, limits } = tasks.current;
    const changes = controllerChanges(prefs, ctrl, resolveGearCount(ctrl, limits, !!api), {
      gearBusy: gearBusy.current, pendingGear: pendingGear.current, lastAppGearCtrlAt: lastAppGearCtrlAt.current,
      lightBusy: lightBusy.current, lastAppLightCtrlAt: lastAppLightCtrlAt.current,
    });
    if (changes) updatePrefs(changes);
  });

  useEffect(() => {
    let closed = false;
    let lastFrame = 0;
    let ws: WebSocket | undefined;
    let timer: ReturnType<typeof setTimeout>;
    function resetController() {
      connection.current++;
      statRead.current = syncBusy.current = diagnosticBusy.current = false;
      lightBusy.current = gearBusy.current = false;
      lastCtrl.current = nextChannelAttempt.current = 0;
      lastAppGearCtrlAt.current = lastAppLightCtrlAt.current = 0;
      blockers.current = [];
      lastPacket.current = 0;
      signals.current = {};
      ring.clear();
    }
    function reset() {
      resetController();
      socketOpen.current = false;
      channels.current = VCH_PRESETS.foc;
      tasks.current = {};
    }
    reset();
    scopeCustomChannels.current = false;
    pendingGear.current = null;
    faultLog.current = [];
    previousFaults.current = [];
    if (!ready || !api) return;
    const url = api.baseUrl.replace(/^http/i, 'ws') + '/ws';
    function connect() {
      if (closed) return;
      try {
        ws = new WebSocket(url);
      } catch {
        timer = setTimeout(connect, 1500);
        return;
      }
      const socket = ws;
      socket.binaryType = 'arraybuffer';
      socket.onopen = () => {
        if (closed || socket !== ws) return;
        socketOpen.current = true;
        lastFrame = Date.now();
      };
      socket.onmessage = ({ data }) => {
        if (closed || socket !== ws) return;
        lastFrame = Date.now();
        if (typeof data === 'string') {
          try {
            const frame = JSON.parse(data);
            if (!taskNames.includes(frame.type) || !frame.data || typeof frame.data !== 'object') return;
            if (frame.type === 'vch') {
              const ids = frame.data.channels;
              if (!validChannels(ids)) return;
              if (ids.some((id, i) => id !== channels.current[i])) {
                ring.clear();
                signals.current = {};
                lastPacket.current = 0;
              }
              channels.current = ids;
            }
            if (frame.type === 'status' && !frame.data.esp_connected &&
                (tasks.current.status?.esp_connected || lastPacket.current)) {
              resetController();
              tasks.current = {};
            }
            if (frame.type === 'ctrl') {
              const before = tasks.current.ctrl;
              const ctrl = acceptController(frame.data);
              if (ctrl.gear !== before?.gear || ctrl.light !== before?.light || ctrl.gear_count !== before?.gear_count) {
                syncControlPrefs();
              }
            } else tasks.current = { ...tasks.current, [frame.type]: frame.data };
            if (Array.isArray(frame.blockers)) blockers.current = frame.blockers;
            else if (Array.isArray(frame.data.blockers)) blockers.current = frame.data.blockers;
            if (frame.type !== 'probe' && Array.isArray(frame.blockers) && tasks.current.probe) {
              tasks.current.probe = { ...tasks.current.probe, blockers: frame.blockers };
            }
            if (['probe','fw','cal','ctrl'].includes(frame.type)) {
              const faults = currentFaults(tasks.current);
              for (const issue of faults) {
                if (!previousFaults.current.includes(issue))
                  faultLog.current = [new Date().toLocaleTimeString() + '  ' + riderFault(issue), ...faultLog.current].slice(0,50);
              }
              previousFaults.current = faults;
            }
          } catch { /* Ignore malformed JSON without interrupting the stream. */ }
          return;
        }
        if (!(data instanceof ArrayBuffer)) return;
        const packet = decodeEbwsPacket(data, channels.current, ring);
        if (!packet) return;
        const ids = packet.fmt === 1 ? channels.current : VCH_PRESETS.foc;
        const values: Partial<Record<SignalKey, number>> = {};
        for (let i = 0; i < 8; i++) {
          if (packet.fmt === 2 && (packet.nch === 4 ? i === 3 || i > 4 : i >= packet.nch)) continue;
          if (Number.isFinite(packet.latest[i])) values[SIGNAL_CATALOG[ids[i]].key] = packet.latest[i];
        }
        signals.current = values;
        packetHz.current = packet.hz;
        lastPacket.current = Date.now();
      };
      socket.onerror = () => socket.close();
      socket.onclose = () => {
        if (closed || socket !== ws) return;
        ws = undefined;
        reset();
        timer = setTimeout(connect, 1500);
      };
    }
    connect();
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active' || (ws?.readyState === WebSocket.OPEN && Date.now() - lastFrame <= 4000)) return;
      clearTimeout(timer);
      const stale = ws;
      ws = undefined;
      stale?.close();
      reset();
      connect();
    });
    return () => {
      subscription.remove();
      socketOpen.current = false;
      closed = true;
      clearTimeout(timer);
      ws?.close();
    };
  }, [api, ready, ring, acceptController]);

  // Only discrete control changes bypass the 100 ms telemetry cadence.
  useEffect(() => {
    if (!ready) return;
    let previous = Date.now();
    let lastTasks: Partial<Tasks> | undefined;
    let lastActive = false;
    const tick = (sample?: GpsSample) => {
      const now = Date.now();
      const dt = Math.max(0, (now - previous) / 1000);
      previous = now;
      const ride = session.current;
      if (!api) {
        demo.tick(now);
        tasks.current = demo.data;
      }
      const streaming = !!api && now - lastPacket.current < 1500;
      const connected = !api || online();
      if (api && connected) void syncController(now);
      // Also reconcile HTTP replies, changed limits and frames deferred during a command.
      syncControlPrefs();
      // An old stat must never keep adding distance after telemetry stops.
      const freshStat = connected && now - lastCtrl.current < 4000;
      const active = !!ride || streaming || freshStat;
      // No repeated home-screen renders while the simulator or socket is idle.
      if (!active && !lastActive && lastTasks === tasks.current) return false;
      lastTasks = tasks.current;
      lastActive = active;
      let telemetry = idle;
      if (api && connected) {
        const s = streaming ? signals.current : {};
        const ctrl = tasks.current.ctrl;
        const resolved = resolveLiveSpeed(s, freshStat ? ctrl : undefined, wheelCircMm, motorGearRatio);
        const vbus = s.vbus ?? ctrl?.vbus_v ?? 0;
        telemetry = reading({
          speed: resolved.speed, hasWheel: resolved.hasSpeed,
          vbus, iq: s.iq ?? 0, power: vbus * (s.ibus_est ?? ctrl?.ibus_a ?? 0),
          temp: s.temp_c ?? null, cadence: s.cadence ?? 0, hz: streaming ? packetHz.current : 0, source: 'live',
        }, assistMode);
      } else if (!api) {
        telemetry = sim.sample(assistMode, ride?.paused ? 0 : Math.min(dt, 0.5), !!ride);
      }
      let accepted = false;
      if (ride) {
        const wheelStreaming = connected && streaming && Number.isFinite(signals.current.wheel_kmh);
        const controllerReading = telemetry;
        if (api && prefs.gpsEnabled) telemetry = withGpsSpeed(controllerReading, ride, wheelStreaming, now);
        advanceRide(ride, telemetry, assistMode, ride.gps ? dt : Math.min(0.5, dt));
        if (sample && recordGpsSample(ride, sample, assistMode)) {
          accepted = true;
          telemetry = withGpsSpeed(controllerReading, ride, wheelStreaming, now);
          ride.maxSpeed = Math.max(ride.maxSpeed, telemetry.speed);
          if (AppState.currentState === 'background') publishBackground(ride, telemetry);
        }
      }
      const speed = ride?.paused ? 0 : telemetry.speed;
      liveSpeedShared.set(reduceMotion || !speed ? speed : withTiming(speed, { duration: 100, easing: Easing.linear }));
      setLive({ ...tasks.current, telemetry, rideSession: snapshot(ride),
        gpsStatus: gpsStatus.current, liveActivityActive: activity.isActive,
        faultLog: faultLog.current, samples: streaming ? signals.current : undefined,
        connected, streaming });
      return accepted;
    };
    tick();
    refreshTick.current = tick;
    const timer = setInterval(tick, 100);
    return () => { refreshTick.current = null; clearInterval(timer); };
  }, [api, assistMode, demo, liveSpeedShared, ready, reduceMotion, sim, syncController, online,
    wheelCircMm, motorGearRatio, prefs.gpsEnabled, activity]);

  const startRide = useCallback(() => {
    if (scopeCustomChannels.current) nextChannelAttempt.current = 0;
    scopeCustomChannels.current = false;
    session.current ??= newRide(!api);
    void syncController(Date.now());
    const current = snapshot(session.current);
    setLive(prev => ({ ...prev, rideSession: current }));
  }, [api, syncController]);
  const togglePause = useCallback(() => {
    const ride = session.current;
    if (!ride) return;
    ride.paused = !ride.paused;
    const current = snapshot(ride);
    setLive(prev => ({ ...prev, rideSession: current }));
  }, []);
  const endRide = useCallback(() => {
    const ride = snapshot(session.current);
    if (!ride) return;
    session.current = null;
    finishRide(ride);
    void activity.stop();
    setLive(prev => ({ ...prev, rideSession: null, gpsStatus: 'off', liveActivityActive: false }));
    setPrefs(prev => ({
      ...prev, totalOdoKm: prev.totalOdoKm + (ride.simulated ? 0 : ride.distance),
      rideHistory: [ride, ...prev.rideHistory].slice(0, 50),
    }));
  }, [activity]);

  const controls = useMemo(() => ({
    prefs, ready, theme: dark ? darkTheme : lightTheme, dark, reduceMotion, updatePrefs,
    ringRef, liveSpeedShared, api, controller: api ?? demo, refreshDiagnostics, startRide, togglePause, endRide,
    applyAssistMode, toggleHeadlight, markScopeChannelOverride, refreshController,
  }), [prefs, ready, dark, reduceMotion, updatePrefs, liveSpeedShared, api, demo, refreshDiagnostics, startRide,
    togglePause, endRide, applyAssistMode, toggleHeadlight, markScopeChannelOverride, refreshController]);
  return (
    <ControlsContext.Provider value={controls}>
      <LiveContext.Provider value={live}>{children}</LiveContext.Provider>
    </ControlsContext.Provider>
  );
}
