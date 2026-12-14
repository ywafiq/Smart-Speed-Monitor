import { GPSPoint, Trip, getAccuracyLevel, GPSAccuracyLevel } from '../types/telemetry';
import { calculateHaversineDistance, calculateTripStatistics, STOP_SPEED_THRESHOLD_KMH } from './analytics';
import { dbService } from './db';
import { backgroundKeepAlive } from './backgroundKeepAlive';

export interface GPSStatus {
  isAvailable: boolean;
  permissionState: 'prompt' | 'granted' | 'denied' | 'unknown';
  currentAccuracyM: number | null;
  accuracyLevel: GPSAccuracyLevel;
  lastFixTimestamp: number | null;
  errorMessage: string | null;
  isSimulated: boolean;
}

export type GPSUpdateCallback = (point: GPSPoint, trip: Trip | null) => void;
export type GPSStatusCallback = (status: GPSStatus) => void;

class GPSService {
  private watchId: number | null = null;
  private simIntervalId: any = null;
  private watchdogIntervalId: any = null;
  private activeTrip: Trip | null = null;
  private isRecording = false;
  private isPaused = false;
  private lastPoint: GPSPoint | null = null;
  private wakeLock: any = null;
  private consecutiveTimeouts = 0;
  private lastPositionReceivedAt: number = 0;
  private lifecycleListenersRegistered = false;

  // Auto-finish trip on inactivity settings
  private autoStopEnabled: boolean = true;
  private autoStopMinutes: number = 3;
  private stationarySinceTimestamp: number | null = null;
  private stationaryAnchor: { lat: number; lng: number; timestamp: number } | null = null;
  private isAutoStopping: boolean = false;

  // Listeners
  private updateCallbacks: Set<GPSUpdateCallback> = new Set();
  private statusCallbacks: Set<GPSStatusCallback> = new Set();

  private currentStatus: GPSStatus = {
    isAvailable: typeof navigator !== 'undefined' && 'geolocation' in navigator,
    permissionState: 'unknown',
    currentAccuracyM: null,
    accuracyLevel: 'unknown',
    lastFixTimestamp: null,
    errorMessage: null,
    isSimulated: false,
  };

  constructor() {
    this.checkInitialPermission();
    this.setupLifecycleListeners();
  }

  /**
   * Register mobile & browser visibility listeners to detect sleep/wake and backgrounding
   */
  private setupLifecycleListeners() {
    if (this.lifecycleListenersRegistered || typeof document === 'undefined') return;
    this.lifecycleListenersRegistered = true;

    // Visibility change: fires when user minimizes app, locks screen, or returns
    document.addEventListener('visibilitychange', () => {
      this.handleAppResume();
    });

    // Window focus/pageshow: fires when returning to tab
    window.addEventListener('pageshow', () => {
      this.handleAppResume();
    });

    window.addEventListener('focus', () => {
      this.handleAppResume();
    });

    // Before unload / pagehide: flush active trip to localStorage immediately
    const flushSnapshot = () => {
      if (this.activeTrip && (this.isRecording || this.isPaused)) {
        dbService.saveActiveTripBackup(this.activeTrip);
      }
    };

    window.addEventListener('beforeunload', flushSnapshot);
    window.addEventListener('pagehide', flushSnapshot);
  }

  /**
   * Triggered when the browser/phone switches back to the foreground
   */
  public handleAppResume() {
    if (!this.isRecording || this.isPaused) return;

    if (document.visibilityState === 'visible') {
      console.log('[GPSService] App returned to foreground. Re-arming GPS, wakeLock & keepalive...');

      const now = Date.now();

      // Check immediately if auto-stop threshold was reached while phone was in pocket/asleep
      if (this.autoStopEnabled && !this.isAutoStopping) {
        const thresholdMs = this.autoStopMinutes * 60 * 1000;
        if (this.stationarySinceTimestamp !== null && (now - this.stationarySinceTimestamp) >= thresholdMs) {
          console.log('[GPSService] handleAppResume: Vehicle stillness threshold reached. Auto-completing trip...');
          this.handleAutoStop();
          return;
        }
        if (this.lastPositionReceivedAt > 0 && (now - this.lastPositionReceivedAt) >= thresholdMs) {
          console.log('[GPSService] handleAppResume: Complete GPS signal inactivity reached. Auto-completing trip...');
          this.handleAutoStop();
          return;
        }
      }

      // 1. Re-acquire screen wake lock
      this.acquireWakeLock().catch(() => {});

      // 2. Ensure background keepalive is active
      backgroundKeepAlive.start().catch(() => {});

      // 3. Check if GPS fix is stale (> 4 seconds) or watchId dropped
      const elapsedSinceLastPoint = now - this.lastPositionReceivedAt;

      if (!this.currentStatus.isSimulated) {
        if (elapsedSinceLastPoint > 4000 || this.watchId === null) {
          console.log(`[GPSService] Waking hardware GPS sensor (last fix ${Math.round(elapsedSinceLastPoint / 1000)}s ago)`);
          
          // Force instant GPS hardware ping
          if ('geolocation' in navigator) {
            navigator.geolocation.getCurrentPosition(
              (pos) => this.processGeolocationPosition(pos),
              () => {},
              { enableHighAccuracy: true, timeout: 6000, maximumAge: 1000 }
            );
          }

          // Restart watchPosition to ensure active OS subscription
          this.restartHardwareGPS();
        }
      }
    }
  }

  private async checkInitialPermission() {
    if ('permissions' in navigator) {
      try {
        const status = await navigator.permissions.query({ name: 'geolocation' as any });
        this.currentStatus.permissionState = status.state;
        this.notifyStatus();

        status.onchange = () => {
          this.currentStatus.permissionState = status.state;
          this.notifyStatus();
        };
      } catch (e) {
        // Ignored if not supported in iframe/browser
      }
    }
  }

  public subscribeUpdates(cb: GPSUpdateCallback): () => void {
    this.updateCallbacks.add(cb);
    return () => this.updateCallbacks.delete(cb);
  }

  public subscribeStatus(cb: GPSStatusCallback): () => void {
    this.statusCallbacks.add(cb);
    cb(this.currentStatus);
    return () => this.statusCallbacks.delete(cb);
  }

  public getStatus(): GPSStatus {
    return { ...this.currentStatus };
  }

  public getActiveTrip(): Trip | null {
    return this.activeTrip;
  }

  public isTripActive(): boolean {
    return this.isRecording;
  }

  public configureAutoStop(enabled: boolean, minutes: number = 3) {
    this.autoStopEnabled = enabled;
    this.autoStopMinutes = Math.max(1, minutes);
  }

  public resetStationaryTimer() {
    this.stationarySinceTimestamp = Date.now();
  }

  public getStationaryInfo(): {
    isStationary: boolean;
    stationarySeconds: number;
    remainingSeconds: number;
    thresholdSeconds: number;
  } {
    if (
      !this.isRecording ||
      this.isPaused ||
      !this.autoStopEnabled ||
      !this.stationarySinceTimestamp
    ) {
      return {
        isStationary: false,
        stationarySeconds: 0,
        remainingSeconds: 0,
        thresholdSeconds: this.autoStopMinutes * 60,
      };
    }
    const elapsedSec = Math.floor((Date.now() - this.stationarySinceTimestamp) / 1000);
    const thresholdSec = this.autoStopMinutes * 60;
    const remainingSec = Math.max(0, thresholdSec - elapsedSec);
    return {
      isStationary: true,
      stationarySeconds: elapsedSec,
      remainingSeconds: remainingSec,
      thresholdSeconds: thresholdSec,
    };
  }

  public triggerManualAutoStop() {
    return this.handleAutoStop();
  }

  private notifyStatus() {
    for (const cb of this.statusCallbacks) {
      cb({ ...this.currentStatus });
    }
  }

  private notifyUpdate(point: GPSPoint) {
    for (const cb of this.updateCallbacks) {
      cb(point, this.activeTrip);
    }
  }

  /**
   * Request screen wakelock so the screen doesn't go black while driving
   */
  private async acquireWakeLock() {
    try {
      if ('wakeLock' in navigator) {
        if (!this.wakeLock || this.wakeLock.released) {
          this.wakeLock = await (navigator as any).wakeLock.request('screen');
          this.wakeLock.addEventListener('release', () => {
            this.wakeLock = null;
            // Auto re-acquire if still recording and document is visible
            if (this.isRecording && !this.isPaused && document.visibilityState === 'visible') {
              this.acquireWakeLock().catch(() => {});
            }
          });
        }
      }
    } catch {
      // Screen wake lock might fail in some battery saver modes or headless contexts
    }
  }

  private releaseWakeLock() {
    try {
      if (this.wakeLock) {
        this.wakeLock.release().catch(() => {});
        this.wakeLock = null;
      }
    } catch {}
  }

  /**
   * Start live GPS tracking and trip recording
   */
  public async startTrip(tripName?: string, useSimulation = false): Promise<Trip> {
    // Prime background keepalive audio immediately inside user gesture
    backgroundKeepAlive.prepareSync();

    if (this.isRecording && this.activeTrip) {
      return this.activeTrip;
    }

    const tripId = `trip-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const now = Date.now();

    const newTrip: Trip = {
      id: tripId,
      name: tripName || `رحلة ${new Date(now).toLocaleDateString()} - ${new Date(now).toLocaleTimeString()}`,
      startTime: now,
      endTime: null,
      status: 'recording',
      points: [],
      statistics: {
        durationSeconds: 0,
        movingDurationSeconds: 0,
        stoppedDurationSeconds: 0,
        totalDistanceKm: 0,
        maxSpeedKmh: 0,
        minSpeedKmh: 0,
        avgMovingSpeedKmh: 0,
        avgOverallSpeedKmh: 0,
        stopsCount: 0,
        avgAccuracyM: 0,
        pointsCount: 0,
      },
      deviceInfo: navigator.userAgent,
      isDemo: useSimulation,
    };

    this.activeTrip = newTrip;
    this.isRecording = true;
    this.isPaused = false;
    this.lastPoint = null;
    this.currentStatus.isSimulated = useSimulation;
    this.lastPositionReceivedAt = Date.now();
    this.consecutiveTimeouts = 0;
    this.stationaryAnchor = null;
    this.stationarySinceTimestamp = null;
    this.isAutoStopping = false;

    await this.acquireWakeLock();
    backgroundKeepAlive.start().catch(() => {});

    if (useSimulation) {
      this.startSimulatedGPS();
    } else {
      this.startHardwareGPS();
      this.startGPSWatchdog();
    }

    // Save initial trip synchronously to localStorage & to IndexedDB
    dbService.saveActiveTripBackup(newTrip);
    await dbService.saveTrip(newTrip);
    await dbService.setSetting('active_trip_id', newTrip.id);
    return newTrip;
  }

  /**
   * Hardware GPS via Geolocation API with robust self-healing & automatic recovery
   */
  private startHardwareGPS() {
    if (!('geolocation' in navigator)) {
      this.currentStatus.isAvailable = false;
      this.currentStatus.errorMessage = 'Geolocation API is not available on this browser/device.';
      this.notifyStatus();
      return;
    }

    // Clear previous watch if restarting
    if (this.watchId !== null) {
      try {
        navigator.geolocation.clearWatch(this.watchId);
      } catch {}
      this.watchId = null;
    }

    // On mobile devices, timeout should be reasonably balanced (e.g. 15s)
    // and maximumAge set to 2000ms so mobile OS can use warm cached hardware fixes
    // rather than stalling completely when signal fluctuates.
    const options: PositionOptions = {
      enableHighAccuracy: true,
      maximumAge: 2000,
      timeout: 15000,
    };

    try {
      this.watchId = navigator.geolocation.watchPosition(
        (position: GeolocationPosition) => {
          this.consecutiveTimeouts = 0;
          this.lastPositionReceivedAt = Date.now();
          this.processGeolocationPosition(position);
        },
        (error: GeolocationPositionError) => {
          let msg = error.message;
          if (error.code === error.PERMISSION_DENIED) {
            this.currentStatus.permissionState = 'denied';
            msg = 'Permission denied for location access.';
          } else if (error.code === error.POSITION_UNAVAILABLE) {
            msg = 'GPS signal lost momentarily. Searching for satellites...';
          } else if (error.code === error.TIMEOUT) {
            this.consecutiveTimeouts++;
            msg = 'GPS signal searching...';
          }
          this.currentStatus.errorMessage = msg;
          this.notifyStatus();

          // If mobile browser watchdog hits 2 consecutive timeouts or position unavailable,
          // automatically cycle watchPosition so Android doesn't abandon the location sensor
          if (this.isRecording && !this.isPaused && (error.code === error.TIMEOUT || error.code === error.POSITION_UNAVAILABLE)) {
            if (this.consecutiveTimeouts >= 2) {
              console.warn('[GPSService] Auto-recovering GPS sensor after timeout/unavailable');
              setTimeout(() => {
                if (this.isRecording && !this.isPaused) {
                  this.restartHardwareGPS();
                }
              }, 1200);
            }
          }
        },
        options
      );
    } catch (e) {
      console.error('[GPSService] Error calling watchPosition', e);
    }
  }

  /**
   * Restarts the hardware GPS listener seamlessly without ending the trip
   */
  public restartHardwareGPS() {
    if (!this.isRecording || this.currentStatus.isSimulated) return;
    this.consecutiveTimeouts = 0;
    this.startHardwareGPS();
  }

  /**
   * Continuous watchdog timer to detect if mobile OS paused/froze the GPS updates
   */
  private startGPSWatchdog() {
    if (this.watchdogIntervalId) {
      clearInterval(this.watchdogIntervalId);
    }

    this.watchdogIntervalId = setInterval(() => {
      if (!this.isRecording || this.isPaused || this.currentStatus.isSimulated) {
        return;
      }

      const now = Date.now();
      const elapsedSinceLastPoint = now - this.lastPositionReceivedAt;

      // If no GPS fix has arrived for 20 seconds, re-kick the GPS sensor
      if (this.lastPositionReceivedAt > 0 && elapsedSinceLastPoint > 20000) {
        console.warn(`[GPSService] GPS watchdog: No fix received for ${Math.round(elapsedSinceLastPoint / 1000)}s. Re-binding sensor...`);
        this.lastPositionReceivedAt = now; // prevent rapid re-trigger
        this.restartHardwareGPS();

        // Also query single position to wake hardware
        if ('geolocation' in navigator) {
          navigator.geolocation.getCurrentPosition(
            (pos) => this.processGeolocationPosition(pos),
            () => {},
            { enableHighAccuracy: true, timeout: 8000, maximumAge: 5000 }
          );
        }
      }

      // Check auto-stop in watchdog timer (e.g. phone left stationary or signal halted)
      if (this.isRecording && !this.isPaused && this.autoStopEnabled && !this.isAutoStopping) {
        const thresholdMs = this.autoStopMinutes * 60 * 1000;
        if (this.stationarySinceTimestamp !== null) {
          const stationaryMs = now - this.stationarySinceTimestamp;
          if (stationaryMs >= thresholdMs) {
            console.log(`[GPSService] Auto-stopping trip after ${this.autoStopMinutes} min of vehicle stillness`);
            this.handleAutoStop();
            return;
          }
        } else if (this.lastPositionReceivedAt > 0 && (now - this.lastPositionReceivedAt) >= thresholdMs) {
          console.log(`[GPSService] Auto-stopping trip after ${this.autoStopMinutes} min of complete signal inactivity`);
          this.handleAutoStop();
          return;
        }
      }
    }, 8000);
  }

  /**
   * Automatically finishes and finalizes an abandoned/forgotten trip
   */
  private async handleAutoStop() {
    if (this.isAutoStopping) return;
    this.isAutoStopping = true;

    try {
      console.log('[GPSService] Automatically completing idle trip...');
      const finished = await this.stopTrip();
      if (finished && typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('gps_trip_autostopped', {
            detail: {
              trip: finished,
              minutes: this.autoStopMinutes,
            },
          })
        );
      }
    } catch (err) {
      console.error('[GPSService] Error in handleAutoStop', err);
    } finally {
      this.isAutoStopping = false;
      this.stationarySinceTimestamp = null;
    }
  }

  /**
   * Process raw hardware GPS position
   */
  private processGeolocationPosition(pos: GeolocationPosition) {
    const coords = pos.coords;
    const timestamp = pos.timestamp || Date.now();

    // Data validation: discard invalid coords
    if (isNaN(coords.latitude) || isNaN(coords.longitude)) {
      return;
    }

    const accuracy = coords.accuracy || 20;
    let isPoorAccuracy = accuracy > 35; // flagged as poor accuracy

    this.currentStatus.currentAccuracyM = Number(accuracy.toFixed(1));
    this.currentStatus.accuracyLevel = getAccuracyLevel(accuracy);
    this.currentStatus.lastFixTimestamp = timestamp;
    this.currentStatus.permissionState = 'granted';
    this.currentStatus.errorMessage = null;
    this.notifyStatus();

    // Calculate distance from previous point
    let distDeltaM = 0;
    let cumulativeDistM = 0;
    let calculatedSpeedKmh = 0;
    let isCalculatedSpeed = false;

    if (this.lastPoint) {
      distDeltaM = calculateHaversineDistance(
        this.lastPoint.latitude,
        this.lastPoint.longitude,
        coords.latitude,
        coords.longitude
      );

      // Distance threshold: ignore micro GPS jitter when stopped (< 1.2m)
      if (distDeltaM < 1.2 && (coords.speed === null || coords.speed < 0.5)) {
        distDeltaM = 0;
      }

      cumulativeDistM = this.lastPoint.cumulativeDistanceM + distDeltaM;

      const timeDeltaSec = (timestamp - this.lastPoint.timestamp) / 1000;
      if (timeDeltaSec > 0.2) {
        calculatedSpeedKmh = (distDeltaM / timeDeltaSec) * 3.6;
      }
    }

    // Determine speed: GPS hardware speed is preferred
    let finalSpeedMps: number | null = null;
    let finalSpeedKmh = 0;

    if (coords.speed !== null && !isNaN(coords.speed) && coords.speed >= 0) {
      finalSpeedMps = coords.speed;
      finalSpeedKmh = coords.speed * 3.6;
      isCalculatedSpeed = false;
    } else {
      // GPS speed unavailable -> calculate estimated speed
      finalSpeedKmh = calculatedSpeedKmh;
      finalSpeedMps = calculatedSpeedKmh / 3.6;
      isCalculatedSpeed = true;
    }

    // Acceleration filter: prevent absurd GPS teleport jumps (e.g. > 230 km/h)
    if (finalSpeedKmh > 230) {
      finalSpeedKmh = this.lastPoint ? this.lastPoint.speedKmh : 0;
      isPoorAccuracy = true;
    }

    // Robust Stationary Detection & Anchor System
    // Prevents GPS multipath drift (1-5m) from calculating false speed and canceling the stop timer
    let isVehicleStopped = false;

    if (this.stationaryAnchor !== null) {
      const distFromAnchor = calculateHaversineDistance(
        this.stationaryAnchor.lat,
        this.stationaryAnchor.lng,
        coords.latitude,
        coords.longitude
      );

      // If phone remains within 45m of anchor and speed is below 12 km/h (not highway/driving):
      // The car is STILL stationary at that exact parking spot, garage, or room!
      if (distFromAnchor < 45 && finalSpeedKmh < 12) {
        isVehicleStopped = true;
        // Suppress jitter speed to clean 0 km/h so gauge doesn't jump
        finalSpeedKmh = 0;
        finalSpeedMps = 0;
        distDeltaM = 0;
      } else if (distFromAnchor >= 45 && finalSpeedKmh >= 10) {
        // Genuine vehicle departure on the road: user actually drove away!
        this.stationaryAnchor = null;
        this.stationarySinceTimestamp = null;
      }
    } else {
      // No active anchor yet: check if vehicle slowed down to a stop (< 4.5 km/h)
      if (finalSpeedKmh < 4.5) {
        isVehicleStopped = true;
        this.stationaryAnchor = {
          lat: coords.latitude,
          lng: coords.longitude,
          timestamp,
        };
        this.stationarySinceTimestamp = timestamp;
        finalSpeedKmh = 0;
        finalSpeedMps = 0;
        distDeltaM = 0;
      }
    }

    if (isVehicleStopped) {
      if (this.stationarySinceTimestamp === null) {
        this.stationarySinceTimestamp = timestamp;
      }
    }

    const point: GPSPoint = {
      timestamp,
      isoTime: new Date(timestamp).toISOString(),
      latitude: coords.latitude,
      longitude: coords.longitude,
      speedMps: finalSpeedMps !== null ? Number(finalSpeedMps.toFixed(2)) : null,
      speedKmh: Number(finalSpeedKmh.toFixed(1)),
      isCalculatedSpeed,
      heading: coords.heading !== null && !isNaN(coords.heading) ? Number(coords.heading.toFixed(1)) : null,
      accuracy: Number(accuracy.toFixed(1)),
      altitude: coords.altitude !== null && !isNaN(coords.altitude) ? Number(coords.altitude.toFixed(1)) : null,
      distanceFromPrevM: Number(distDeltaM.toFixed(1)),
      cumulativeDistanceM: Number(cumulativeDistM.toFixed(1)),
      isPoorAccuracy,
      isStop: isVehicleStopped || finalSpeedKmh < STOP_SPEED_THRESHOLD_KMH,
    };

    this.lastPoint = point;

    // Check for prolonged inactivity / zero vehicle speed to automatically finish trip
    if (this.isRecording && !this.isPaused && this.autoStopEnabled && !this.isAutoStopping) {
      if (this.stationarySinceTimestamp !== null) {
        const stationaryMs = timestamp - this.stationarySinceTimestamp;
        const thresholdMs = this.autoStopMinutes * 60 * 1000;
        if (stationaryMs >= thresholdMs) {
          console.log(`[GPSService] Auto-stopping trip after ${this.autoStopMinutes} min of vehicle stillness`);
          this.handleAutoStop();
          return;
        }
      }
    }

    if (this.isRecording && this.activeTrip && !this.isPaused) {
      this.activeTrip.points.push(point);
      this.activeTrip.statistics = calculateTripStatistics(this.activeTrip.points);

      // Save every single point synchronously to localStorage backup immediately
      dbService.saveActiveTripBackup(this.activeTrip);

      // Save every 2 points or immediately upon stops/starts to guarantee no telemetry loss
      if (this.activeTrip.points.length % 2 === 0 || this.activeTrip.points.length <= 5 || point.isStop) {
        dbService.saveTrip(this.activeTrip).catch(() => {});
      }
    }

    this.notifyUpdate(point);
  }

  /**
   * Simulated GPS for testing the driving HUD & live map in browser preview
   */
  private startSimulatedGPS() {
    let lat = 24.7136;
    let lng = 46.6753;
    let speed = 25.0;
    let heading = 65;
    let step = 0;

    this.simIntervalId = setInterval(() => {
      if (this.isPaused) return;

      step++;
      // Realistic simulation: speed fluctuations, occasional red light
      if (step % 55 < 8) {
        speed = Math.max(0, speed - 8); // Red light stop
      } else {
        speed = Math.min(105, Math.max(20, speed + (Math.random() - 0.45) * 6));
      }

      heading = (heading + (Math.random() - 0.5) * 8 + 360) % 360;
      const speedMps = speed / 3.6;
      const distM = speedMps * 1.0;
      const rad = (heading * Math.PI) / 180;

      lat += (distM * Math.cos(rad)) / 111000;
      lng += (distM * Math.sin(rad)) / (111000 * Math.cos((lat * Math.PI) / 180));

      const fakePos: any = {
        coords: {
          latitude: lat,
          longitude: lng,
          speed: speedMps,
          heading,
          accuracy: 4.5 + Math.random() * 3,
          altitude: 615 + Math.sin(step * 0.1) * 6,
        },
        timestamp: Date.now(),
      };

      this.processGeolocationPosition(fakePos);
    }, 1000);
  }

  /**
   * Restore an in-progress trip after browser background freeze, page reload, or accidental closure.
   * Checks both synchronous localStorage and asynchronous IndexedDB to ensure 100% data recovery.
   */
  public async restoreOngoingTrip(): Promise<Trip | null> {
    try {
      // 1. Check synchronous localStorage snapshot first (fastest and most up-to-date)
      const localBackup = dbService.getActiveTripBackup();

      // 2. Check IndexedDB active_trip_id
      const activeTripId =
        (await dbService.getSetting<string | null>('active_trip_id', null)) ||
        (localBackup ? localBackup.id : null);

      let dbTrip: Trip | undefined = undefined;
      if (activeTripId) {
        dbTrip = await dbService.getTrip(activeTripId);
      }

      // 3. Fallback: check if any uncompleted trip exists in the database
      if (!dbTrip && !localBackup) {
        const allTrips = await dbService.getAllTrips();
        const incomplete = allTrips.find((t) => t.status === 'recording' || t.status === 'paused');
        if (incomplete) {
          dbTrip = incomplete;
        }
      }

      // Pick the version that has the most recorded points
      let candidate: Trip | null = null;
      if (localBackup && dbTrip) {
        candidate = localBackup.points.length >= dbTrip.points.length ? localBackup : dbTrip;
      } else {
        candidate = localBackup || dbTrip || null;
      }

      if (!candidate || candidate.status === 'completed') {
        await dbService.setSetting('active_trip_id', null);
        dbService.clearActiveTripBackup();
        return null;
      }

      // Stale check: only auto-complete if abandoned for over 48 hours
      const lastPointTimestamp =
        candidate.points.length > 0
          ? candidate.points[candidate.points.length - 1].timestamp
          : candidate.startTime;
      const hoursSinceLastPoint = (Date.now() - lastPointTimestamp) / (1000 * 3600);

      if (hoursSinceLastPoint > 48) {
        candidate.status = 'completed';
        candidate.endTime = lastPointTimestamp;
        await dbService.saveTrip(candidate);
        await dbService.setSetting('active_trip_id', null);
        dbService.clearActiveTripBackup();
        return null;
      }

      console.log(`[GPSService] Restoring active trip "${candidate.name}" with ${candidate.points.length} points`);

      this.activeTrip = candidate;
      this.isRecording = true;
      this.isPaused = candidate.status === 'paused';
      this.lastPoint =
        candidate.points.length > 0 ? candidate.points[candidate.points.length - 1] : null;
      this.currentStatus.isSimulated = Boolean(candidate.isDemo);
      this.lastPositionReceivedAt = Date.now();
      this.consecutiveTimeouts = 0;

      // Re-engage screen wake lock
      await this.acquireWakeLock();

      // Engage background keepalive if not paused
      if (!this.isPaused) {
        backgroundKeepAlive.start().catch(() => {});
      }

      // Resume GPS stream
      if (candidate.isDemo) {
        this.startSimulatedGPS();
      } else {
        this.startHardwareGPS();
        this.startGPSWatchdog();
      }

      this.notifyStatus();
      if (this.lastPoint) {
        this.notifyUpdate(this.lastPoint);
      }

      return candidate;
    } catch (err) {
      console.error('[GPSService] Error in restoreOngoingTrip', err);
      return null;
    }
  }

  /**
   * Discard / Cancel active trip completely without saving it to database
   * (e.g. accidental start or trip without real value)
   */
  public async cancelActiveTrip(): Promise<void> {
    const tripToDiscard = this.activeTrip;

    if (this.watchId !== null) {
      try {
        navigator.geolocation.clearWatch(this.watchId);
      } catch {}
      this.watchId = null;
    }
    if (this.simIntervalId !== null) {
      clearInterval(this.simIntervalId);
      this.simIntervalId = null;
    }
    if (this.watchdogIntervalId !== null) {
      clearInterval(this.watchdogIntervalId);
      this.watchdogIntervalId = null;
    }

    this.releaseWakeLock();
    backgroundKeepAlive.stop();
    this.isRecording = false;
    this.isPaused = false;
    this.stationaryAnchor = null;
    this.stationarySinceTimestamp = null;
    this.isAutoStopping = false;

    // Delete incomplete draft from database and clear local backup
    dbService.clearActiveTripBackup();
    if (tripToDiscard) {
      try {
        await dbService.deleteTrip(tripToDiscard.id);
      } catch {}
    }
    await dbService.setSetting('active_trip_id', null);

    this.activeTrip = null;
    this.lastPoint = null;
  }

  /**
   * Stop active trip
   */
  public async stopTrip(): Promise<Trip | null> {
    if (this.watchId !== null) {
      try {
        navigator.geolocation.clearWatch(this.watchId);
      } catch {}
      this.watchId = null;
    }
    if (this.simIntervalId !== null) {
      clearInterval(this.simIntervalId);
      this.simIntervalId = null;
    }
    if (this.watchdogIntervalId !== null) {
      clearInterval(this.watchdogIntervalId);
      this.watchdogIntervalId = null;
    }

    this.releaseWakeLock();
    backgroundKeepAlive.stop();
    this.isRecording = false;
    this.isPaused = false;
    this.stationaryAnchor = null;
    this.stationarySinceTimestamp = null;
    this.isAutoStopping = false;

    if (!this.activeTrip) {
      await dbService.setSetting('active_trip_id', null);
      dbService.clearActiveTripBackup();
      return null;
    }

    const finishedTrip = this.activeTrip;
    finishedTrip.endTime = Date.now();
    finishedTrip.status = 'completed';
    finishedTrip.statistics = calculateTripStatistics(finishedTrip.points);

    await dbService.saveTrip(finishedTrip);
    await dbService.setSetting('active_trip_id', null);
    dbService.clearActiveTripBackup();

    this.activeTrip = null;
    this.lastPoint = null;

    return finishedTrip;
  }

  public pauseTrip() {
    this.isPaused = true;
    backgroundKeepAlive.stop();
    if (this.activeTrip) {
      this.activeTrip.status = 'paused';
      dbService.saveActiveTripBackup(this.activeTrip);
      dbService.saveTrip(this.activeTrip).catch(() => {});
    }
  }

  public resumeTrip() {
    this.isPaused = false;
    backgroundKeepAlive.start().catch(() => {});
    this.acquireWakeLock().catch(() => {});
    if (this.activeTrip) {
      this.activeTrip.status = 'recording';
      dbService.saveActiveTripBackup(this.activeTrip);
      dbService.saveTrip(this.activeTrip).catch(() => {});
    }
  }
}

export const gpsService = new GPSService();
