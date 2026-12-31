import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import type { GpsSample } from './ride';

export type GpsStatus = 'off' | 'searching' | 'locked' | 'denied' | 'unavailable';
type Receiver = (sample: GpsSample) => boolean | void;
type Stop = () => Promise<void>;
const noop: Stop = async () => {};

const task = 'motinova.ride.location';
let receive: ((fix: Location.LocationObject) => void) | undefined;
// TaskManager registration persists across restarts. Serialize registration
// and removal so a late stop cannot tear down the next ride's subscription.
let pending = Promise.resolve();
function enqueue(job: Stop) {
  pending = pending.then(job).catch(() => { /* Foreground watch remains available. */ });
  return pending;
}

if (Platform.OS !== 'web') {
  TaskManager.defineTask<{ locations: Location.LocationObject[] }>(task, async ({ data }) => {
    if (!receive) {
      await enqueue(async () => {
        if (!receive && await Location.hasStartedLocationUpdatesAsync(task)) {
          await Location.stopLocationUpdatesAsync(task);
        }
      });
      return;
    }
    for (const fix of data?.locations ?? []) receive(fix);
  });
  // Sessions only live in memory, so never revive a previous ride on launch.
  void enqueue(async () => {
    if (await Location.hasStartedLocationUpdatesAsync(task)) await Location.stopLocationUpdatesAsync(task);
  });
}

export async function startGpsWatch(onSample: Receiver, onStatus: (s: GpsStatus) => void,
  signal?: AbortSignal): Promise<Stop> {
  let stopped = false;
  let remove: (() => void) | undefined;
  const active = () => !stopped && !signal?.aborted;
  const status = (s: GpsStatus) => { if (active()) onStatus(s); };
  const deliver = ({ coords, timestamp }: Pick<Location.LocationObject, 'coords' | 'timestamp'>) => {
    if (!active()) return;
    const { latitude: lat, longitude: lon, altitude: alt, accuracy, speed: speedMs } = coords;
    if (onSample({ lat, lon, alt, accuracy, speedMs, timestamp }) !== false) status('locked');
  };
  const stop: Stop = async () => {
    if (stopped) return;
    stopped = true;
    try { remove?.(); } catch { /* Subscription was already released. */ }
    if (receive === deliver) {
      receive = undefined;
      await enqueue(() => Location.stopLocationUpdatesAsync(task));
    }
  };

  status('searching');
  try {
    if (Platform.OS === 'web') {
      const geo = typeof navigator !== 'undefined' && navigator.geolocation;
      if (!geo) { status('unavailable'); return noop; }
      const id = geo.watchPosition(deliver, error => status(error.code === 1 ? 'denied' : 'unavailable'),
        { enableHighAccuracy: true, maximumAge: 0 });
      remove = () => geo.clearWatch(id);
      return stop;
    }

    const { granted } = await Location.requestForegroundPermissionsAsync();
    if (!active()) return noop;
    if (!granted) { status('denied'); return noop; }
    const options = { accuracy: Location.Accuracy.BestForNavigation, timeInterval: 1000, distanceInterval: 3 };
    const watch = await Location.watchPositionAsync(options, deliver, () => status('unavailable'));
    remove = () => watch.remove();
    if (!active()) { await stop(); return noop; }
    // Hand off to the ride-scoped task for lock-screen recording. No Always
    // permission is requested. Unsupported runtimes keep the foreground watch.
    void enqueue(async () => {
      if (!await TaskManager.isAvailableAsync() || !active()) return;
      receive = deliver;
      await Location.startLocationUpdatesAsync(task, {
        ...options, activityType: Location.ActivityType.Fitness, pausesUpdatesAutomatically: false,
        showsBackgroundLocationIndicator: true,
        ...(Platform.OS === 'android' && { foregroundService: {
          notificationTitle: '正在记录骑行', notificationBody: '返回骑行页面可暂停或结束记录',
          notificationColor: '#2563EB', killServiceOnDestroy: true,
        } }),
      });
      if (active()) { remove?.(); remove = undefined; }
    });
    return stop;
  } catch {
    status('unavailable');
    await stop();
    return noop;
  }
}
