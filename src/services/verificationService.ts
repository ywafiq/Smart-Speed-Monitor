import { Trip, GPSPoint } from '../types/telemetry';
import { SpeedRadar } from '../types/radar';
import { radarService } from './radarService';
import { calculateHaversineDistance, detectTripStops } from './analytics';

export interface VerificationResult {
  found: boolean;
  targetTimestamp: number;
  matchedTrip?: Trip;
  matchedPoint?: GPSPoint;
  timeDifferenceSeconds?: number;
  isStopped?: boolean;
  stopDetails?: {
    durationSeconds: number;
    startTime: number;
    endTime: number;
  };
  nearestRadar?: SpeedRadar;
  radarDistanceM?: number;
  isSpeedingNearRadar?: boolean;
  nearestTripBefore?: Trip;
  nearestTripAfter?: Trip;
}

/**
 * Searches trips and GPS telemetry points to verify vehicle speed and status at a specific Date & Time.
 */
export function verifyTelemetryAtDateTime(
  targetDate: string, // YYYY-MM-DD
  targetTime: string, // HH:MM or HH:MM:SS
  trips: Trip[]
): VerificationResult {
  const [year, month, day] = targetDate.split('-').map(Number);
  const timeParts = targetTime.split(':').map(Number);
  const hours = timeParts[0] || 0;
  const minutes = timeParts[1] || 0;
  const seconds = timeParts[2] || 0;

  const targetDateObj = new Date(year, month - 1, day, hours, minutes, seconds);
  const targetTimestamp = targetDateObj.getTime();

  // 1. Check if any trip was recording/active at this timestamp
  let matchedTrip: Trip | undefined;
  for (const trip of trips) {
    const end = trip.endTime || (trip.points.length > 0 ? trip.points[trip.points.length - 1].timestamp : trip.startTime);
    // Allow small 2-minute margin
    if (trip.startTime - 60000 <= targetTimestamp && end + 60000 >= targetTimestamp) {
      matchedTrip = trip;
      break;
    }
  }

  if (matchedTrip && matchedTrip.points.length > 0) {
    // Find closest recorded GPS point
    let closestPoint: GPSPoint = matchedTrip.points[0];
    let minDiffMs = Math.abs(closestPoint.timestamp - targetTimestamp);

    for (const pt of matchedTrip.points) {
      const diff = Math.abs(pt.timestamp - targetTimestamp);
      if (diff < minDiffMs) {
        minDiffMs = diff;
        closestPoint = pt;
      }
    }

    const timeDiffSec = Math.round(minDiffMs / 1000);

    // Verify if vehicle was stopped at this timestamp
    const stops = matchedTrip.statistics.stops || detectTripStops(matchedTrip.points);
    const activeStop = stops.find(
      (s) => targetTimestamp >= s.startTime && targetTimestamp <= s.endTime
    );

    // Check closest radar to this point's coordinates
    const allRadars = radarService.getAllRadars();
    let nearestRadar: SpeedRadar | undefined;
    let minRadarDistM = Infinity;

    for (const radar of allRadars) {
      const dist = calculateHaversineDistance(
        closestPoint.latitude,
        closestPoint.longitude,
        radar.latitude,
        radar.longitude
      );
      if (dist < minRadarDistM) {
        minRadarDistM = dist;
        nearestRadar = radar;
      }
    }

    return {
      found: true,
      targetTimestamp,
      matchedTrip,
      matchedPoint: closestPoint,
      timeDifferenceSeconds: timeDiffSec,
      isStopped: Boolean(activeStop) || closestPoint.speedKmh < 2.0,
      stopDetails: activeStop
        ? {
            durationSeconds: activeStop.durationSeconds,
            startTime: activeStop.startTime,
            endTime: activeStop.endTime,
          }
        : undefined,
      nearestRadar,
      radarDistanceM: nearestRadar ? Math.round(minRadarDistM) : undefined,
      isSpeedingNearRadar:
        nearestRadar && minRadarDistM <= 1200
          ? closestPoint.speedKmh > nearestRadar.speedLimitKmh
          : false,
    };
  }

  // If not found, find nearest trips before and after
  let nearestBefore: Trip | undefined;
  let nearestAfter: Trip | undefined;
  let minBeforeDiff = Infinity;
  let minAfterDiff = Infinity;

  for (const trip of trips) {
    if (trip.startTime < targetTimestamp) {
      const diff = targetTimestamp - trip.startTime;
      if (diff < minBeforeDiff) {
        minBeforeDiff = diff;
        nearestBefore = trip;
      }
    } else {
      const diff = trip.startTime - targetTimestamp;
      if (diff < minAfterDiff) {
        minAfterDiff = diff;
        nearestAfter = trip;
      }
    }
  }

  return {
    found: false,
    targetTimestamp,
    nearestTripBefore: nearestBefore,
    nearestTripAfter: nearestAfter,
  };
}
