import type { RideSession } from './ride';

const preferencesKey = '@motinova/preferences/v1';
const trackKey = (id: number) => '@motinova/track/' + id;
type StoredRide = RideSession & { separateTrack?: true };
type PreferencesWithHistory = { rideHistory: RideSession[] };
interface Storage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, data: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

// Large GPS traces would overflow a single Android SQLite CursorWindow. Keep
// v1 inline records readable and write each long, immutable trace only once.
export class RideStorage {
  private saved = new Set<number>();
  private queue = Promise.resolve();

  constructor(private storage: Storage) {}

  async load<T extends PreferencesWithHistory>(defaults: T): Promise<T> {
    const raw = await this.storage.getItem(preferencesKey);
    if (!raw) return defaults;
    const prefs = { ...defaults, ...JSON.parse(raw) as Partial<T> };
    const stored: StoredRide[] = prefs.rideHistory;
    prefs.rideHistory = await Promise.all(stored.map(async ({ separateTrack, ...ride }) => {
      if (separateTrack) {
        const data = await this.storage.getItem(trackKey(ride.startedAt));
        if (data) {
          ride.track = JSON.parse(data);
          this.saved.add(ride.startedAt);
        }
      }
      return ride;
    }));
    return prefs;
  }

  save(prefs: PreferencesWithHistory) {
    const writing = this.queue.then(async () => {
      const next = new Set<number>();
      const rideHistory: StoredRide[] = [];
      for (const ride of prefs.rideHistory) {
        if (ride.track.length <= 100) {
          rideHistory.push(ride);
          continue;
        }
        next.add(ride.startedAt);
        if (!this.saved.has(ride.startedAt)) {
          await this.storage.setItem(trackKey(ride.startedAt), JSON.stringify(ride.track));
        }
        rideHistory.push({ ...ride, track: [], separateTrack: true });
      }
      // Update the index only after every referenced trace has been written.
      await this.storage.setItem(preferencesKey, JSON.stringify({ ...prefs, rideHistory }));
      const expired = [...this.saved].filter(id => !next.has(id));
      this.saved = next;
      for (const id of expired) await this.storage.removeItem(trackKey(id));
    });
    this.queue = writing.catch(() => {});
    return writing;
  }
}
