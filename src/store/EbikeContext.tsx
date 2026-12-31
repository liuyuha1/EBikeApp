import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren, type RefObject } from 'react';
import { useColorScheme } from 'react-native';
import { useReducedMotion, useSharedValue, withTiming, Easing, type SharedValue } from 'react-native-reanimated';
import {
  decodeEbwsPacket, EbikeApiClient, SIGNAL_CATALOG, TelemetryRingBuffer, validChannels,
  VCH_PRESETS, type SignalKey, type Tasks,
} from '../protocol/ebikeProtocol';
import { darkTheme, lightTheme, type AssistMode, type Theme } from '../theme/tokens';
import { currentFaults } from '../protocol/engineering';
import { DemoConsole } from './demoConsole';
import { advanceRide, idle, newRide, reading, Simulator, type Reading, type RideSession } from './ride';

export interface Preferences {
  connectionMode: 'lan' | 'cloud' | 'demo';
  lanUrl: string;
  cloudUrl: string;
  themeMode: 'system' | 'light' | 'dark';
  unit: 'km' | 'mi';
  airflowEnabled: boolean;
  sceneryEnabled: boolean;
  reducedMotion: boolean;
  vehicleName: string;
  assistMode: AssistMode;
  totalOdoKm: number;
  rideHistory: RideSession[];
}

const defaults: Preferences = {
  connectionMode: 'demo', lanUrl: 'http://192.168.0.135:18082', cloudUrl: 'http://156.233.233.7',
  themeMode: 'system', unit: 'km', airflowEnabled: true, sceneryEnabled: true, reducedMotion: false,
  vehicleName: 'EBike V3.4', assistMode: 'SPORT', totalOdoKm: 1235, rideHistory: [],
};
const storageKey = '@motinova/preferences/v1';
const taskNames = ['status', 'fw', 'vch', 'limits', 'cal', 'probe', 'paramid', 'ota', 'diag', 'webtest'];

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
  refreshDiagnostics: () => Promise<void>;
  startRide: () => void;
  togglePause: () => void;
  endRide: () => void;
}
interface LiveState extends Partial<Tasks> {
  samples?: Partial<Record<SignalKey, number>>;
  faultLog?: string[];
  telemetry: Reading;
  rideSession: RideSession | null;
  connected: boolean;
  streaming: boolean;
}

const ControlsContext = createContext<Controls | null>(null);
const LiveContext = createContext<LiveState>({ telemetry: idle, rideSession: null, connected: false, streaming: false });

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
  const [ready, setReady] = useState(false);
  const [live, setLive] = useState<LiveState>({ telemetry: idle, rideSession: null, connected: false, streaming: false });
  const [ring] = useState(() => new TelemetryRingBuffer());
  const ringRef = useRef(ring);
  const session = useRef<RideSession | null>(null);
  const [sim] = useState(() => new Simulator());
  const liveSpeedShared = useSharedValue(0);
  const system = useColorScheme();
  const dark = (prefs.themeMode === 'system' ? system : prefs.themeMode) === 'dark';
  const reduceMotion = useReducedMotion() || prefs.reducedMotion;
  const { connectionMode, lanUrl, cloudUrl, assistMode } = prefs;
  const api = useMemo(() => connectionMode === 'demo' ? null :
    new EbikeApiClient(connectionMode === 'lan' ? lanUrl : cloudUrl), [connectionMode, lanUrl, cloudUrl]);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(storageKey).then(raw => {
      if (active && raw) setPrefs({ ...defaults, ...JSON.parse(raw) });
    }).catch(error => console.warn('Preference load failed', error)).finally(() => {
      if (active) setReady(true);
    });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (ready) AsyncStorage.setItem(storageKey, JSON.stringify(prefs))
      .catch(error => console.warn('Preference save failed', error));
  }, [ready, prefs]);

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
  const refreshDiagnostics = useCallback(async () => {
    const epoch = connection.current;
    const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
    if (!api) { await delay(1200); return; }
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
    check();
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
    if (!cal.snap || !limits.snap || cal.stage === 'error' || limits.stage === 'error')
      throw new Error('快照不完整，请检查车端状态');
  }, [api]);

  useEffect(() => {
    let closed = false;
    let ws: WebSocket | undefined;
    let timer: ReturnType<typeof setTimeout>;
    function reset() {
      connection.current++;
      socketOpen.current = false;
      lastPacket.current = 0;
      channels.current = VCH_PRESETS.foc;
      signals.current = {};
      tasks.current = {};
      ring.clear();
    }
    reset();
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
      socket.onopen = () => { if (!closed) socketOpen.current = true; };
      socket.onmessage = ({ data }) => {
        if (closed) return;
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
            if (frame.type === 'status' && !frame.data.esp_connected) lastPacket.current = 0;
            tasks.current = { ...tasks.current, [frame.type]: frame.data };
            if (frame.type !== 'probe' && Array.isArray(frame.blockers) && tasks.current.probe) {
              tasks.current.probe = { ...tasks.current.probe, blockers: frame.blockers };
            }
            if (['probe','fw','cal'].includes(frame.type)) {
              const faults = currentFaults(tasks.current);
              for (const issue of faults) {
                if (!previousFaults.current.includes(issue))
                  faultLog.current = [new Date().toLocaleTimeString() + '  ' + issue, ...faultLog.current].slice(0,50);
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
        if (closed) return;
        reset();
        timer = setTimeout(connect, 1500);
      };
    }
    connect();
    return () => {
      socketOpen.current = false;
      closed = true;
      clearTimeout(timer);
      ws?.close();
    };
  }, [api, ready, ring]);

  // Publish only at UI cadence. No React updates occur inside the socket handlers.
  useEffect(() => {
    if (!ready) return;
    let previous = Date.now();
    let lastTasks: Partial<Tasks> | undefined;
    let lastActive = false;
    const tick = () => {
      const now = Date.now();
      const dt = Math.min(0.5, Math.max(0, (now - previous) / 1000));
      previous = now;
      const ride = session.current;
      if (!api) {
        demo.tick(now);
        tasks.current = demo.data;
      }
      const streaming = !!api && now - lastPacket.current < 1500;
      const active = !!ride || streaming;
      // No repeated home-screen renders while the simulator or socket is idle.
      if (!active && !lastActive && lastTasks === tasks.current) return;
      lastTasks = tasks.current;
      lastActive = active;
      const preview = !api || (ride?.simulated && !streaming);
      let telemetry = idle;
      if (streaming) {
        const s = signals.current;
        const vbus = s.vbus ?? 0;
        telemetry = reading({
          speed: Math.max(0, s.wheel_kmh ?? 0), hasWheel: s.wheel_kmh != null,
          vbus, iq: s.iq ?? 0, power: vbus * (s.ibus_est ?? s.iq ?? 0),
          temp: s.temp_c ?? null, cadence: s.cadence ?? 0, hz: packetHz.current, source: 'live',
        }, assistMode);
        // Start a clean measurement when the controller takes over from preview.
        if (ride?.simulated) Object.assign(ride, newRide(false), { paused: ride.paused });
      } else if (preview) {
        telemetry = sim.sample(assistMode, ride?.paused ? 0 : dt, !!ride);
      }
      if (ride) advanceRide(ride, telemetry, assistMode, dt);
      const speed = ride?.paused ? 0 : telemetry.speed;
      liveSpeedShared.set(reduceMotion || !speed ? speed : withTiming(speed, { duration: 100, easing: Easing.linear }));
      setLive({ ...tasks.current, telemetry, rideSession: snapshot(ride),
        faultLog: faultLog.current, samples: streaming ? signals.current : undefined,
        connected: !api || streaming || (socketOpen.current && !!tasks.current.status?.esp_connected),
        streaming });
    };
    tick();
    const timer = setInterval(tick, 100);
    return () => clearInterval(timer);
  }, [api, assistMode, demo, liveSpeedShared, ready, reduceMotion, sim]);

  const startRide = useCallback(() => {
    if (session.current) return;
    session.current = newRide(!api || Date.now() - lastPacket.current >= 1500);
    const current = snapshot(session.current);
    setLive(prev => ({ ...prev, rideSession: current }));
  }, [api]);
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
    setLive(prev => ({ ...prev, rideSession: null }));
    setPrefs(prev => ({
      ...prev, totalOdoKm: prev.totalOdoKm + (ride.simulated ? 0 : ride.distance),
      rideHistory: [ride, ...prev.rideHistory].slice(0, 50),
    }));
  }, []);

  const controls = useMemo(() => ({
    prefs, ready, theme: dark ? darkTheme : lightTheme, dark, reduceMotion, updatePrefs,
    ringRef, liveSpeedShared, api, controller: api ?? demo, refreshDiagnostics, startRide, togglePause, endRide,
  }), [prefs, ready, dark, reduceMotion, updatePrefs, liveSpeedShared, api, demo, refreshDiagnostics, startRide, togglePause, endRide]);
  return (
    <ControlsContext.Provider value={controls}>
      <LiveContext.Provider value={live}>{children}</LiveContext.Provider>
    </ControlsContext.Provider>
  );
}
