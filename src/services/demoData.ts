import { Trip, GPSPoint } from '../types/telemetry';
import { calculateHaversineDistance, calculateTripStatistics, STOP_SPEED_THRESHOLD_KMH } from './analytics';

export function generateRealisticDemoTrip(
  id: string,
  name: string,
  startEpochMs: number,
  startLat: number,
  startLng: number,
  tripProfile: 'highway' | 'city' | 'express'
): Trip {
  const points: GPSPoint[] = [];
  let currentLat = startLat;
  let currentLng = startLng;
  let cumulativeDistM = 0;
  let currentSpeedKmh = 0;
  let altitude = 612; // meters baseline (e.g. Riyadh plateau)

  // Profile configuration
  const pointCount = tripProfile === 'highway' ? 360 : tripProfile === 'express' ? 420 : 280;
  const maxTargetSpeed = tripProfile === 'highway' ? 114 : tripProfile === 'express' ? 120 : 62;

  // We simulate continuous segments: accelerate -> cruise -> brake -> stop -> resume
  let simTime = startEpochMs;
  let heading = 45; // NE direction
  let stopTimer = 0;

  for (let i = 0; i < pointCount; i++) {
    const timeDeltaSec = 1 + (Math.random() > 0.85 ? 1 : 0); // 1 to 2 sec sampling
    simTime += timeDeltaSec * 1000;

    // Determine target speed based on progress phase
    const progress = i / pointCount;

    if (stopTimer > 0) {
      currentSpeedKmh = Math.max(0, currentSpeedKmh - 12 * timeDeltaSec);
      stopTimer -= timeDeltaSec;
    } else {
      // Occasional traffic lights or slowdowns (> 30s threshold)
      if (tripProfile === 'city' && (i === 60 || i === 150)) {
        stopTimer = 35; // 35 sec real stop
      } else if (tripProfile === 'highway' && i === 160) {
        stopTimer = 34; // 34 sec toll booth / rest stop
      } else {
        // Normal driving dynamic
        let targetSpeed = maxTargetSpeed;
        if (progress < 0.1) {
          // Warm up acceleration
          targetSpeed = maxTargetSpeed * (progress / 0.1);
        } else if (progress > 0.9) {
          // Slowing down to destination
          targetSpeed = maxTargetSpeed * (1 - (progress - 0.9) / 0.1);
        } else {
          // Cruise with minor realistic fluctuations (+- 3 km/h)
          targetSpeed = maxTargetSpeed - 5 + Math.sin(i * 0.15) * 8;
        }

        // Accelerate/decelerate towards target smoothly
        if (currentSpeedKmh < targetSpeed) {
          currentSpeedKmh = Math.min(targetSpeed, currentSpeedKmh + (2.8 + Math.random()) * timeDeltaSec * 3.6);
        } else {
          currentSpeedKmh = Math.max(targetSpeed, currentSpeedKmh - (2.2 + Math.random()) * timeDeltaSec * 3.6);
        }
      }
    }

    currentSpeedKmh = Math.max(0, currentSpeedKmh);
    const speedMps = currentSpeedKmh / 3.6;

    // Movement calculation
    const distDeltaM = speedMps * timeDeltaSec;
    cumulativeDistM += distDeltaM;

    // Heading variation (winding road or lane changes)
    heading = (heading + Math.sin(i * 0.08) * 4 + 360) % 360;
    const radHeading = (heading * Math.PI) / 180;

    // Coordinate offset: 1 deg lat ~ 111,000m, 1 deg lon ~ 111,000 * cos(lat)
    const dLat = (distDeltaM * Math.cos(radHeading)) / 111000;
    const dLon = (distDeltaM * Math.sin(radHeading)) / (111000 * Math.cos((currentLat * Math.PI) / 180));

    currentLat += dLat;
    currentLng += dLon;

    // Slight altitude variation
    altitude += (Math.sin(i * 0.05) * 0.4) * timeDeltaSec;

    // Realistic GPS accuracy: mostly 3.5m - 9m, occasional dip
    let accuracy = 4.2 + Math.random() * 4.5;
    if (i > 100 && i < 115) {
      accuracy = 24.0 + Math.random() * 12; // underpass or flyover bridge simulation
    }

    const isPoorAccuracy = accuracy > 30;
    const isCalculatedSpeed = Math.random() < 0.12; // occasionally speed is computed from coords

    points.push({
      timestamp: simTime,
      isoTime: new Date(simTime).toISOString(),
      latitude: Number(currentLat.toFixed(7)),
      longitude: Number(currentLng.toFixed(7)),
      speedMps: Number(speedMps.toFixed(2)),
      speedKmh: Number(currentSpeedKmh.toFixed(1)),
      isCalculatedSpeed,
      heading: Number(heading.toFixed(1)),
      accuracy: Number(accuracy.toFixed(1)),
      altitude: Number(altitude.toFixed(1)),
      distanceFromPrevM: Number(distDeltaM.toFixed(1)),
      cumulativeDistanceM: Number(cumulativeDistM.toFixed(1)),
      isPoorAccuracy,
      isStop: currentSpeedKmh < STOP_SPEED_THRESHOLD_KMH,
    });
  }

  const stats = calculateTripStatistics(points);

  return {
    id,
    name,
    startTime: startEpochMs,
    endTime: points[points.length - 1].timestamp,
    status: 'completed',
    points,
    statistics: stats,
    deviceInfo: 'GPS Telemetry Simulator v2.4 (High Accuracy Mode)',
    isDemo: true,
  };
}

export function createDefaultDemoTrips(): Trip[] {
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;

  // Trip 1: Today morning highway commute (Riyadh / King Fahd Rd)
  const trip1 = generateRealisticDemoTrip(
    'demo-trip-1',
    'رحلة طريق الملك فهد السريع / King Fahd Expressway',
    now - 3 * 3600 * 1000, // 3 hours ago today
    24.7136,
    46.6753,
    'highway'
  );

  // Trip 2: Yesterday city centre errands
  const trip2 = generateRealisticDemoTrip(
    'demo-trip-2',
    'جولة داخل المدينة / City Centre Route',
    now - dayMs - 5 * 3600 * 1000, // yesterday
    24.6920,
    46.7020,
    'city'
  );

  // Trip 3: 4 days ago Ring Road express drive
  const trip3 = generateRealisticDemoTrip(
    'demo-trip-3',
    'رحلة الطريق الدائري المسائية / Evening Ring Road',
    now - 4 * dayMs - 2 * 3600 * 1000, // 4 days ago
    24.7740,
    46.6380,
    'express'
  );

  return [trip1, trip2, trip3];
}
