import { GPSPoint, Trip, TripStatistics, SpeedInterval, DailyReport, TripStopEvent } from '../types/telemetry';

export const STOP_SPEED_THRESHOLD_KMH = 2.0; // Speeds below 2.0 km/h are considered stationary
export const RESUME_SPEED_THRESHOLD_KMH = 3.5; // Speed required to confirm vehicular departure
export const MIN_STOP_DURATION_SECONDS = 30; // A stop requires staying below 2.0 km/h for more than 30 seconds

/**
 * Calculates the great-circle distance between two points in meters using Haversine formula
 */
export function calculateHaversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000; // Earth radius in meters
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Detects legitimate vehicular stops (traffic lights, intersections, parking pauses)
 * based on actual GPS points: speed below 2.0 km/h for more than 30 seconds,
 * with noise-tolerant hysteresis filtering and departure validation.
 */
export function detectTripStops(points: GPSPoint[]): TripStopEvent[] {
  if (points.length < 3) return [];

  // Identify when vehicle first showed motion (speed >= 3.0 km/h or moved >= 15m)
  const firstDriveIndex = points.findIndex(
    (p) => p.speedKmh >= 3.0 || (p.cumulativeDistanceM && p.cumulativeDistanceM >= 15)
  );
  if (firstDriveIndex === -1) {
    return []; // No active movement recorded
  }

  // 2. Identify the last point of genuine vehicular motion before destination parking
  let lastDriveIndex = points.length - 1;
  for (let i = points.length - 1; i >= firstDriveIndex; i--) {
    if (points[i].speedKmh >= 5.0 || points[i].distanceFromPrevM >= 3.0) {
      lastDriveIndex = i;
      break;
    }
  }

  const rawStops: TripStopEvent[] = [];
  let isInsideStop = false;
  let stopStartPoint: GPSPoint | null = null;
  let stopStartIndex = -1;
  let stopStartTime = 0;
  let movingStreak = 0;
  let displacementInStop = 0;

  for (let i = firstDriveIndex; i <= lastDriveIndex; i++) {
    const pt = points[i];
    const speed = pt.speedKmh;
    const distDelta = pt.distanceFromPrevM || 0;

    if (!isInsideStop) {
      // Candidate stop starts if speed drops below threshold and minimal movement
      if (speed < STOP_SPEED_THRESHOLD_KMH && distDelta < 3.0) {
        isInsideStop = true;
        stopStartPoint = pt;
        stopStartIndex = i;
        stopStartTime = pt.timestamp;
        movingStreak = 0;
        displacementInStop = 0;
      }
    } else {
      displacementInStop += distDelta;

      // Check if point shows active movement
      if (speed >= RESUME_SPEED_THRESHOLD_KMH || distDelta >= 6.0) {
        movingStreak++;
      } else {
        movingStreak = 0;
      }

      // Hysteresis release condition: 2 consecutive moving points OR cumulative displacement > 12m
      if (movingStreak >= 2 || displacementInStop >= 12.0) {
        const stopEndIndex = Math.max(stopStartIndex, i - movingStreak);
        const stopEndTime = points[stopEndIndex].timestamp;
        const durationSec = Math.max(1, Math.round((stopEndTime - stopStartTime) / 1000));

        if (durationSec >= MIN_STOP_DURATION_SECONDS) {
          rawStops.push({
            id: `stop-${rawStops.length + 1}`,
            startTime: stopStartTime,
            endTime: stopEndTime,
            durationSeconds: durationSec,
            latitude: stopStartPoint!.latitude,
            longitude: stopStartPoint!.longitude,
            pointIndex: stopStartIndex,
          });
        }

        // Reset state
        isInsideStop = false;
        stopStartPoint = null;
        stopStartIndex = -1;
        movingStreak = 0;
        displacementInStop = 0;
      }
    }
  }

  // Check if an ongoing intermediate stop was reached before lastDriveIndex
  if (isInsideStop && stopStartPoint && stopStartIndex < lastDriveIndex) {
    const stopEndTime = points[lastDriveIndex].timestamp;
    const durationSec = Math.max(1, Math.round((stopEndTime - stopStartTime) / 1000));
    if (durationSec >= MIN_STOP_DURATION_SECONDS) {
      rawStops.push({
        id: `stop-${rawStops.length + 1}`,
        startTime: stopStartTime,
        endTime: stopEndTime,
        durationSeconds: durationSec,
        latitude: stopStartPoint.latitude,
        longitude: stopStartPoint.longitude,
        pointIndex: stopStartIndex,
      });
    }
  }

  // 3. Merge adjacent micro-stops (e.g. car creeping forward 1 meter at a red light and stopping again)
  if (rawStops.length > 1) {
    const merged: TripStopEvent[] = [];
    for (let i = 0; i < rawStops.length; i++) {
      if (merged.length === 0) {
        merged.push(rawStops[i]);
      } else {
        const prev = merged[merged.length - 1];
        const current = rawStops[i];
        const gapSeconds = (current.startTime - prev.endTime) / 1000;
        const distanceBetweenStops = calculateHaversineDistance(
          prev.latitude,
          prev.longitude,
          current.latitude,
          current.longitude
        );

        // If stopped again within 6 seconds and less than 15 meters away: merge as one traffic stop
        if (gapSeconds <= 6 && distanceBetweenStops < 15) {
          prev.endTime = current.endTime;
          prev.durationSeconds = Math.round((current.endTime - prev.startTime) / 1000);
        } else {
          merged.push({
            ...current,
            id: `stop-${merged.length + 1}`,
          });
        }
      }
    }
    return merged;
  }

  return rawStops;
}

/**
 * Recalculates full statistics for a list of GPS points
 */
export function calculateTripStatistics(points: GPSPoint[]): TripStatistics {
  if (points.length === 0) {
    return {
      durationSeconds: 0,
      movingDurationSeconds: 0,
      stoppedDurationSeconds: 0,
      totalDistanceKm: 0,
      maxSpeedKmh: 0,
      minSpeedKmh: 0,
      avgMovingSpeedKmh: 0,
      avgOverallSpeedKmh: 0,
      stopsCount: 0,
      stops: [],
      avgAccuracyM: 0,
      pointsCount: 0,
    };
  }

  const firstPoint = points[0];
  const lastPoint = points[points.length - 1];
  const durationSeconds = Math.max(1, Math.round((lastPoint.timestamp - firstPoint.timestamp) / 1000));

  let maxSpeedKmh = 0;
  let minMovingSpeedKmh = Infinity;
  let totalStoppedSeconds = 0;
  let movingSpeedSum = 0;
  let movingPointsCount = 0;
  let accuracySum = 0;

  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    const speed = pt.speedKmh;
    accuracySum += pt.accuracy;

    if (speed > maxSpeedKmh) {
      maxSpeedKmh = speed;
    }

    const dt = i > 0 ? (pt.timestamp - points[i - 1].timestamp) / 1000 : 1;
    const safeDt = Math.min(Math.max(dt, 0.5), 3600);

    if (speed >= STOP_SPEED_THRESHOLD_KMH) {
      movingSpeedSum += speed;
      movingPointsCount++;
      if (speed < minMovingSpeedKmh) {
        minMovingSpeedKmh = speed;
      }
    } else {
      totalStoppedSeconds += safeDt;
    }
  }

  // Detect legitimate, noise-filtered vehicle stops
  const detectedStops = detectTripStops(points);

  // Mark isStop flag on GPS points belonging to detected stops (safe against frozen / read-only objects)
  if (detectedStops.length > 0) {
    const stopRanges = detectedStops.map((s) => ({ start: s.startTime, end: s.endTime }));
    for (let i = 0; i < points.length; i++) {
      const pt = points[i];
      try {
        if (pt && !Object.isFrozen(pt)) {
          pt.isStop = stopRanges.some((r) => pt.timestamp >= r.start && pt.timestamp <= r.end);
        }
      } catch {
        // Safe guard against read-only or frozen properties
      }
    }
  } else {
    for (let i = 0; i < points.length; i++) {
      const pt = points[i];
      try {
        if (pt && !Object.isFrozen(pt)) {
          pt.isStop = false;
        }
      } catch {
        // Safe guard against read-only or frozen properties
      }
    }
  }

  const lastCumulativeDistanceM = lastPoint.cumulativeDistanceM || 0;
  const totalDistanceKm = Number((lastCumulativeDistanceM / 1000).toFixed(3));
  const avgMovingSpeedKmh = movingPointsCount > 0 ? Number((movingSpeedSum / movingPointsCount).toFixed(1)) : 0;
  const avgOverallSpeedKmh = durationSeconds > 0 ? Number(((totalDistanceKm / (durationSeconds / 3600))).toFixed(1)) : 0;

  const stoppedDurationClamped = Math.min(Math.round(totalStoppedSeconds), durationSeconds);
  const movingDurationSeconds = Math.max(0, durationSeconds - stoppedDurationClamped);

  return {
    durationSeconds,
    movingDurationSeconds,
    stoppedDurationSeconds: stoppedDurationClamped,
    totalDistanceKm,
    maxSpeedKmh: Number(maxSpeedKmh.toFixed(1)),
    minSpeedKmh: minMovingSpeedKmh === Infinity ? 0 : Number(minMovingSpeedKmh.toFixed(1)),
    avgMovingSpeedKmh,
    avgOverallSpeedKmh: isNaN(avgOverallSpeedKmh) ? 0 : avgOverallSpeedKmh,
    stopsCount: detectedStops.length,
    stops: detectedStops,
    avgAccuracyM: Number((accuracySum / points.length).toFixed(1)),
    pointsCount: points.length,
  };
}

export interface TripCalibrationResult {
  calibratedTrip: Trip;
  wasModified: boolean;
  originalDurationSeconds: number;
  calibratedDurationSeconds: number;
  trimmedSeconds: number;
  actualArrivalTimestamp: number;
  originalEndTimestamp: number;
}

/**
 * Accurately determines when a trip ACTUALLY concluded based on vehicle movement telemetry,
 * trims trailing idle/parking hours from forgetting to finish the trip,
 * closes the trip at the true destination arrival time, and recalculates all statistics.
 */
export function calibrateAndTrimTrip(trip: Trip): TripCalibrationResult {
  const originalEndTimestamp =
    trip.endTime ||
    (trip.points && trip.points.length > 0
      ? trip.points[trip.points.length - 1].timestamp
      : trip.startTime);
  const originalDurationSeconds =
    trip.statistics.durationSeconds ||
    Math.max(1, Math.round((originalEndTimestamp - trip.startTime) / 1000));

  if (!trip.points || trip.points.length < 2) {
    return {
      calibratedTrip: trip,
      wasModified: false,
      originalDurationSeconds,
      calibratedDurationSeconds: originalDurationSeconds,
      trimmedSeconds: 0,
      actualArrivalTimestamp: originalEndTimestamp,
      originalEndTimestamp,
    };
  }

  const points = trip.points.map((p) => ({ ...p }));

  // 1. Locate the last point of genuine vehicular motion (speed >= 3.5 km/h or progressive displacement >= 4.0m)
  let lastMovementIndex = -1;
  for (let i = points.length - 1; i >= 0; i--) {
    const pt = points[i];
    if (pt.speedKmh >= 3.5 || (pt.distanceFromPrevM && pt.distanceFromPrevM >= 4.0)) {
      lastMovementIndex = i;
      break;
    }
  }

  // Fallback: check for any motion point >= 1.5 km/h
  if (lastMovementIndex === -1) {
    for (let i = points.length - 1; i >= 0; i--) {
      if (points[i].speedKmh >= 1.5) {
        lastMovementIndex = i;
        break;
      }
    }
  }

  // If still not found, keep all points
  if (lastMovementIndex === -1) {
    lastMovementIndex = points.length - 1;
  }

  const lastMovementPt = points[lastMovementIndex];
  const lastMovementTime = lastMovementPt.timestamp;

  // Check how long the trip lingered at the end after the last movement
  const lastPt = points[points.length - 1];
  const trailingPointIdleMs = lastPt.timestamp - lastMovementTime;
  const trailingEndTimeIdleMs = (trip.endTime ? trip.endTime : lastPt.timestamp) - lastMovementTime;
  const maxTrailingIdleMs = Math.max(trailingPointIdleMs, trailingEndTimeIdleMs);

  // We identify it as an abnormal forgotten tail if idle duration at destination > 4 minutes (240,000 ms)
  const IDLE_TAIL_THRESHOLD_MS = 4 * 60 * 1000;

  if (maxTrailingIdleMs < IDLE_TAIL_THRESHOLD_MS) {
    return {
      calibratedTrip: trip,
      wasModified: false,
      originalDurationSeconds,
      calibratedDurationSeconds: originalDurationSeconds,
      trimmedSeconds: 0,
      actualArrivalTimestamp: originalEndTimestamp,
      originalEndTimestamp,
    };
  }

  // Allow a standard 60-second parking/arrival cooldown after the last movement point
  const PARKING_COOLDOWN_MS = 60 * 1000;
  const actualArrivalTimestamp = Math.min(
    lastMovementTime + PARKING_COOLDOWN_MS,
    originalEndTimestamp
  );

  // Trim trailing points that occurred after destination arrival
  const trimmedPoints = points.filter(
    (pt) => pt.timestamp <= actualArrivalTimestamp + 30000
  );

  const finalPoints = (
    trimmedPoints.length >= 2 ? trimmedPoints : points.slice(0, Math.max(2, lastMovementIndex + 1))
  ).map((p) => ({ ...p }));

  // Recalculate complete statistics for the trimmed points
  const updatedStats = calculateTripStatistics(finalPoints);

  // Strictly enforce the calibrated duration
  const calibratedDurationSeconds = Math.max(
    1,
    Math.round((actualArrivalTimestamp - trip.startTime) / 1000)
  );
  updatedStats.durationSeconds = calibratedDurationSeconds;

  // Recalculate overall speed using the true calibrated duration
  if (calibratedDurationSeconds > 0) {
    updatedStats.avgOverallSpeedKmh = Number(
      (updatedStats.totalDistanceKm / (calibratedDurationSeconds / 3600)).toFixed(1)
    );
  }

  // Clamp stopped duration
  updatedStats.stoppedDurationSeconds = Math.min(
    updatedStats.stoppedDurationSeconds,
    Math.max(0, calibratedDurationSeconds - updatedStats.movingDurationSeconds)
  );

  const calibratedTrip: Trip = {
    ...trip,
    endTime: actualArrivalTimestamp,
    points: finalPoints,
    statistics: updatedStats,
    status: 'completed',
  };

  const trimmedSeconds = Math.max(0, originalDurationSeconds - calibratedDurationSeconds);

  return {
    calibratedTrip,
    wasModified: trimmedSeconds > 120, // Modified if more than 2 minutes were trimmed
    originalDurationSeconds,
    calibratedDurationSeconds,
    trimmedSeconds,
    actualArrivalTimestamp,
    originalEndTimestamp,
  };
}

/**
 * Extracts and calculates interval statistics for a chosen time window [startTime, endTime]
 */
export function calculateIntervalStatistics(
  points: GPSPoint[],
  startTime: number,
  endTime: number
): SpeedInterval {
  const windowPoints = points.filter(
    (p) => p.timestamp >= startTime && p.timestamp <= endTime
  );

  if (windowPoints.length === 0) {
    return {
      startTime,
      endTime,
      maxSpeedKmh: 0,
      minSpeedKmh: 0,
      avgSpeedKmh: 0,
      avgMovingSpeedKmh: 0,
      distanceKm: 0,
      stopsCount: 0,
      pointsCount: 0,
      points: [],
    };
  }

  let maxSpeed = 0;
  let minSpeed = Infinity;
  let movingSpeedSum = 0;
  let movingCount = 0;
  let speedSum = 0;
  let distanceMeters = 0;
  let stopsCount = 0;
  let inStop = false;
  let stopStart = 0;

  for (let i = 0; i < windowPoints.length; i++) {
    const pt = windowPoints[i];
    const s = pt.speedKmh;
    speedSum += s;

    if (s > maxSpeed) maxSpeed = s;
    if (s < minSpeed) minSpeed = s;

    if (i > 0) {
      distanceMeters += pt.distanceFromPrevM;
    }

    if (s >= STOP_SPEED_THRESHOLD_KMH) {
      movingSpeedSum += s;
      movingCount++;
    }
  }

  // Use unified robust stop detection
  const intervalStops = detectTripStops(windowPoints);
  stopsCount = intervalStops.length;

  return {
    startTime,
    endTime,
    maxSpeedKmh: Number(maxSpeed.toFixed(1)),
    minSpeedKmh: minSpeed === Infinity ? 0 : Number(minSpeed.toFixed(1)),
    avgSpeedKmh: Number((speedSum / windowPoints.length).toFixed(1)),
    avgMovingSpeedKmh: movingCount > 0 ? Number((movingSpeedSum / movingCount).toFixed(1)) : 0,
    distanceKm: Number((distanceMeters / 1000).toFixed(3)),
    stopsCount,
    pointsCount: windowPoints.length,
    points: windowPoints,
  };
}

/**
 * Returns YYYY-MM-DD string according to user's local calendar time
 */
export function getTripLocalDateKey(timestamp: number): string {
  const d = new Date(timestamp);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Groups trips into daily aggregated reports using consistent local date keys
 */
export function generateDailyReports(trips: Trip[]): DailyReport[] {
  const map = new Map<string, Trip[]>();

  for (const trip of trips) {
    const dateStr = getTripLocalDateKey(trip.startTime);
    const list = map.get(dateStr) || [];
    list.push(trip);
    map.set(dateStr, list);
  }

  const reports: DailyReport[] = [];

  for (const [dateString, dateTrips] of map.entries()) {
    let totalDist = 0;
    let totalDur = 0;
    let totalMoving = 0;
    let maxSpeed = 0;
    let stops = 0;

    for (const t of dateTrips) {
      totalDist += t.statistics.totalDistanceKm;
      totalDur += t.statistics.durationSeconds;
      totalMoving += t.statistics.movingDurationSeconds;
      stops += t.statistics.stopsCount;
      if (t.statistics.maxSpeedKmh > maxSpeed) {
        maxSpeed = t.statistics.maxSpeedKmh;
      }
    }

    const avgSpeed = totalDur > 0 ? Number((totalDist / (totalDur / 3600)).toFixed(1)) : 0;

    reports.push({
      dateString,
      totalTrips: dateTrips.length,
      totalDistanceKm: Number(totalDist.toFixed(2)),
      totalDurationSeconds: totalDur,
      totalMovingSeconds: totalMoving,
      maxSpeedKmh: Number(maxSpeed.toFixed(1)),
      avgSpeedKmh: isNaN(avgSpeed) ? 0 : avgSpeed,
      stopsCount: stops,
      trips: dateTrips,
    });
  }

  // Sort by date descending
  return reports.sort((a, b) => b.dateString.localeCompare(a.dateString));
}

/**
 * Formats duration in seconds into readable "01h 24m 10s" or "05m 12s"
 */
export function formatDuration(seconds: number, isArabic = false): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  if (isArabic) {
    if (hrs > 0) {
      return `${hrs} س ${mins} د ${secs} ث`;
    }
    return `${mins} د ${secs} ث`;
  }

  const pad = (n: number) => n.toString().padStart(2, '0');
  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

/**
 * Formats timestamp to local time HH:mm:ss
 */
export function formatTime(timestamp: number): string {
  const d = new Date(timestamp);
  return d.toTimeString().split(' ')[0];
}

/**
 * Formats timestamp to full date string with localized month and day
 */
export function formatDate(timestamp: number, isArabic = false): string {
  const d = new Date(timestamp);
  const dateKey = getTripLocalDateKey(timestamp);
  try {
    const formatted = d.toLocaleDateString(isArabic ? 'ar-EG' : 'en-US', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    return `${dateKey} (${formatted})`;
  } catch {
    return dateKey;
  }
}

/**
 * Determines whether a trip has negligible or zero value
 * (e.g. accidental starts, duration < 25s, distance < 50m, or no movement recorded)
 */
export function isZeroValueTrip(trip: Trip): boolean {
  const stats = trip.statistics;
  const dist = stats.totalDistanceKm || 0;
  const duration = stats.durationSeconds || 0;
  const maxSpeed = stats.maxSpeedKmh || 0;
  const ptsCount = trip.points?.length || stats.pointsCount || 0;

  // Accidental start: fewer than 3 GPS points
  if (ptsCount < 3) return true;

  // Zero movement: distance under 60 meters (0.06 km) and maximum speed under 5 km/h
  if (dist < 0.06 && maxSpeed < 5) return true;

  // Ultra-short trip: under 20 seconds with negligible distance (< 100m)
  if (duration < 20 && dist < 0.1) return true;

  return false;
}

/**
 * Filters all zero-value or negligible trips from a list
 */
export function getZeroValueTrips(trips: Trip[]): Trip[] {
  return trips.filter(isZeroValueTrip);
}
