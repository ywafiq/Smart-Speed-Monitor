import { Trip } from '../types/telemetry';

const DB_NAME = 'GPSTripLoggerDB';
const DB_VERSION = 1;
const TRIPS_STORE = 'trips';
const SETTINGS_STORE = 'settings';
const ACTIVE_TRIP_STORAGE_KEY = 'gps_active_trip_v2';
const ACTIVE_TRIP_ID_KEY = 'gps_active_trip_id_v2';

class TelemetryDatabase {
  private dbPromise: Promise<IDBDatabase> | null = null;

  private openDB(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve, reject) => {
      try {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = (event: IDBVersionChangeEvent) => {
          const db = (event.target as IDBOpenDBRequest).result;

          if (!db.objectStoreNames.contains(TRIPS_STORE)) {
            const tripStore = db.createObjectStore(TRIPS_STORE, { keyPath: 'id' });
            tripStore.createIndex('startTime', 'startTime', { unique: false });
            tripStore.createIndex('status', 'status', { unique: false });
          }

          if (!db.objectStoreNames.contains(SETTINGS_STORE)) {
            db.createObjectStore(SETTINGS_STORE, { keyPath: 'key' });
          }
        };

        request.onsuccess = () => {
          resolve(request.result);
        };

        request.onerror = () => {
          this.dbPromise = null; // Always reset so subsequent attempts can retry
          reject(request.error);
        };

        request.onblocked = () => {
          console.warn('[DB] IndexedDB open blocked by another tab');
        };
      } catch (err) {
        this.dbPromise = null;
        reject(err);
      }
    });

    return this.dbPromise;
  }

  /**
   * Save active trip snapshot synchronously to localStorage for zero-loss recovery
   */
  saveActiveTripBackup(trip: Trip): void {
    try {
      localStorage.setItem(ACTIVE_TRIP_STORAGE_KEY, JSON.stringify(trip));
      localStorage.setItem(ACTIVE_TRIP_ID_KEY, trip.id);
    } catch (e) {
      // quota exceeded or blocked
    }
  }

  /**
   * Retrieve active trip snapshot from localStorage
   */
  getActiveTripBackup(): Trip | null {
    try {
      const raw = localStorage.getItem(ACTIVE_TRIP_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.id && Array.isArray(parsed.points)) {
          return parsed as Trip;
        }
      }
    } catch {}
    return null;
  }

  /**
   * Clear active trip snapshot
   */
  clearActiveTripBackup(): void {
    try {
      localStorage.removeItem(ACTIVE_TRIP_STORAGE_KEY);
      localStorage.removeItem(ACTIVE_TRIP_ID_KEY);
    } catch {}
  }

  async saveTrip(trip: Trip): Promise<void> {
    // If trip is currently recording or paused, mirror to localStorage immediately
    if (trip.status === 'recording' || trip.status === 'paused') {
      this.saveActiveTripBackup(trip);
    }

    try {
      const db = await this.openDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction([TRIPS_STORE], 'readwrite');
        const store = tx.objectStore(TRIPS_STORE);
        const req = store.put(trip);

        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch (err) {
      console.warn('[DB] Failed writing trip to IndexedDB, fallback stored in localStorage', err);
    }
  }

  async getTrip(id: string): Promise<Trip | undefined> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([TRIPS_STORE], 'readonly');
      const store = tx.objectStore(TRIPS_STORE);
      const req = store.get(id);

      req.onsuccess = () => {
        if (!req.result) {
          resolve(undefined);
          return;
        }
        const t: Trip = req.result;
        resolve({
          ...t,
          points: t.points ? t.points.map((p) => ({ ...p })) : [],
          statistics: { ...t.statistics },
        });
      };
      req.onerror = () => reject(req.error);
    });
  }

  async getAllTrips(): Promise<Trip[]> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([TRIPS_STORE], 'readonly');
      const store = tx.objectStore(TRIPS_STORE);
      const req = store.getAll();

      req.onsuccess = () => {
        const rawTrips: Trip[] = req.result || [];
        const trips: Trip[] = rawTrips.map((t) => ({
          ...t,
          points: t.points ? t.points.map((p) => ({ ...p })) : [],
          statistics: { ...t.statistics },
        }));
        // Sort descending by startTime
        trips.sort((a, b) => b.startTime - a.startTime);
        resolve(trips);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async deleteTrip(id: string): Promise<void> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([TRIPS_STORE], 'readwrite');
      const store = tx.objectStore(TRIPS_STORE);
      const req = store.delete(id);

      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  async clearAllTrips(): Promise<void> {
    const db = await this.openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([TRIPS_STORE], 'readwrite');
      const store = tx.objectStore(TRIPS_STORE);
      const req = store.clear();

      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  async getSetting<T>(key: string, defaultValue: T): Promise<T> {
    try {
      const db = await this.openDB();
      return new Promise((resolve) => {
        const tx = db.transaction([SETTINGS_STORE], 'readonly');
        const store = tx.objectStore(SETTINGS_STORE);
        const req = store.get(key);

        req.onsuccess = () => {
          if (req.result && req.result.value !== undefined) {
            resolve(req.result.value as T);
          } else {
            resolve(defaultValue);
          }
        };
        req.onerror = () => resolve(defaultValue);
      });
    } catch {
      return defaultValue;
    }
  }

  async setSetting<T>(key: string, value: T): Promise<void> {
    try {
      const db = await this.openDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction([SETTINGS_STORE], 'readwrite');
        const store = tx.objectStore(SETTINGS_STORE);
        const req = store.put({ key, value });

        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch (e) {
      console.warn('Failed to set setting in IndexedDB', e);
    }
  }
}

export const dbService = new TelemetryDatabase();
