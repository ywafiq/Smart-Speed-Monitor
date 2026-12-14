export interface GPSPoint {
  timestamp: number; // epoch milliseconds
  isoTime: string; // ISO 8601 string
  latitude: number;
  longitude: number;
  speedMps: number | null; // direct GPS speed in meters per second
  speedKmh: number; // speed in km/h
  isCalculatedSpeed: boolean; // true if estimated from lat/lng/dt, false if direct from GPS sensor
  heading: number | null; // degrees (0-360)
  accuracy: number; // meters
  altitude: number | null; // meters
  distanceFromPrevM: number; // meters
  cumulativeDistanceM: number; // meters
  isPoorAccuracy: boolean; // flagged if accuracy > threshold (e.g. 30m)
  isStop?: boolean; // detected stop event
}

export interface TripStopEvent {
  id: string;
  startTime: number;
  endTime: number;
  durationSeconds: number;
  latitude: number;
  longitude: number;
  pointIndex: number;
}

export interface TripStatistics {
  durationSeconds: number;
  movingDurationSeconds: number;
  stoppedDurationSeconds: number;
  totalDistanceKm: number;
  maxSpeedKmh: number;
  minSpeedKmh: number;
  avgMovingSpeedKmh: number;
  avgOverallSpeedKmh: number;
  stopsCount: number;
  stops?: TripStopEvent[];
  startLocationName?: string;
  endLocationName?: string;
  avgAccuracyM: number;
  pointsCount: number;
}

export interface Trip {
  id: string;
  name: string;
  startTime: number;
  endTime: number | null;
  status: 'recording' | 'completed' | 'paused';
  points: GPSPoint[];
  statistics: TripStatistics;
  deviceInfo?: string;
  isDemo?: boolean;
}

export interface SpeedInterval {
  startTime: number;
  endTime: number;
  maxSpeedKmh: number;
  minSpeedKmh: number;
  avgSpeedKmh: number;
  avgMovingSpeedKmh: number;
  distanceKm: number;
  stopsCount: number;
  pointsCount: number;
  points: GPSPoint[];
}

export interface DailyReport {
  dateString: string; // YYYY-MM-DD
  totalTrips: number;
  totalDistanceKm: number;
  totalDurationSeconds: number;
  totalMovingSeconds: number;
  maxSpeedKmh: number;
  avgSpeedKmh: number;
  stopsCount: number;
  trips: Trip[];
}

export type HUDTheme = 'default' | 'racing' | 'night' | 'cyber';

export interface SpeedSettings {
  speedAlertEnabled: boolean;
  speedLimitKmh: number; // e.g. 80, 100, 120 km/h
  alertVisualType: 'border_pulse' | 'gauge_glow' | 'full_flash'; // subtle visual alert styles
  soundAlertEnabled: boolean;
  hudTheme?: HUDTheme; // Visual theme for HUD and global styling
  autoStopEnabled?: boolean; // Automatically finish trip on prolonged stillness
  autoStopMinutes?: number; // Inactivity duration before auto-finish (e.g. 5, 10, 15, 20 min)
}

export type GPSAccuracyLevel = 'excellent' | 'good' | 'moderate' | 'poor' | 'unknown';

export function getAccuracyLevel(accuracyMeters: number | null | undefined): GPSAccuracyLevel {
  if (accuracyMeters === null || accuracyMeters === undefined || accuracyMeters <= 0) return 'unknown';
  if (accuracyMeters <= 8) return 'excellent';
  if (accuracyMeters <= 20) return 'good';
  if (accuracyMeters <= 35) return 'moderate';
  return 'poor';
}

export type AppScreen = 'dashboard' | 'live' | 'history' | 'trip-details' | 'reports' | 'settings';
