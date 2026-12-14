import { useState, useEffect, useRef, useCallback } from 'react';
import { GPSPoint } from '../types/telemetry';

export interface GForceData {
  lateralG: number; // Negative = Left, Positive = Right
  longitudinalG: number; // Negative = Braking, Positive = Acceleration
  totalG: number; // Combined Euclidean magnitude
  peakAccelG: number;
  peakBrakeG: number;
  peakLeftG: number;
  peakRightG: number;
  maxTotalG: number;
  sensorMode: 'hardware' | 'gps';
  isPermissionNeeded: boolean;
  trail: Array<{ x: number; y: number; id: number }>;
}

const GRAVITY = 9.80665;
const SMOOTHING_FACTOR = 0.22; // Low-pass filter for road/engine vibration
const MAX_TRAIL_LENGTH = 24;

export function useDeviceMotionGForce(currentPoint: GPSPoint | null, isPaused: boolean = false) {
  const [data, setData] = useState<GForceData>({
    lateralG: 0,
    longitudinalG: 0,
    totalG: 0,
    peakAccelG: 0,
    peakBrakeG: 0,
    peakLeftG: 0,
    peakRightG: 0,
    maxTotalG: 0,
    sensorMode: 'gps',
    isPermissionNeeded: false,
    trail: [],
  });

  // Calibration zero-offsets (Tare)
  const calibrationOffset = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Filtered values
  const currentFiltered = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lastHardwareEventTime = useRef<number>(0);
  const hardwareAvailable = useRef<boolean>(false);

  // Peak tracking refs
  const peaks = useRef({
    peakAccel: 0,
    peakBrake: 0,
    peakLeft: 0,
    peakRight: 0,
    maxTotal: 0,
  });

  // Trail buffer ref
  const trailRef = useRef<Array<{ x: number; y: number; id: number }>>([]);
  const trailCounter = useRef<number>(0);

  // GPS derivative state
  const lastGpsPoint = useRef<GPSPoint | null>(null);
  const gpsDerived = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  // Check iOS permission requirement
  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      typeof (DeviceMotionEvent as any) !== 'undefined' &&
      typeof (DeviceMotionEvent as any).requestPermission === 'function'
    ) {
      setData((prev) => ({ ...prev, isPermissionNeeded: true }));
    }
  }, []);

  // Tare / Zero G calibration
  const calibrateZero = useCallback(() => {
    calibrationOffset.current = {
      x: currentFiltered.current.x,
      y: currentFiltered.current.y,
    };
  }, []);

  // Reset Peak G recordings
  const resetPeaks = useCallback(() => {
    peaks.current = {
      peakAccel: 0,
      peakBrake: 0,
      peakLeft: 0,
      peakRight: 0,
      maxTotal: 0,
    };
    setData((prev) => ({
      ...prev,
      peakAccelG: 0,
      peakBrakeG: 0,
      peakLeftG: 0,
      peakRightG: 0,
      maxTotalG: 0,
    }));
  }, []);

  // Request iOS permission if needed
  const requestSensorPermission = useCallback(async () => {
    if (
      typeof window !== 'undefined' &&
      typeof (DeviceMotionEvent as any) !== 'undefined' &&
      typeof (DeviceMotionEvent as any).requestPermission === 'function'
    ) {
      try {
        const response = await (DeviceMotionEvent as any).requestPermission();
        if (response === 'granted') {
          setData((prev) => ({ ...prev, isPermissionNeeded: false }));
        }
      } catch (err) {
        console.warn('Device motion permission request failed', err);
      }
    }
  }, []);

  // Listen to hardware DeviceMotionEvent
  useEffect(() => {
    if (typeof window === 'undefined' || isPaused) return;

    const handleDeviceMotion = (event: DeviceMotionEvent) => {
      const now = Date.now();
      lastHardwareEventTime.current = now;

      // Prefer linear acceleration (gravity-subtracted by sensor fusion), fallback to accelerationIncludingGravity
      const acc = event.acceleration || event.accelerationIncludingGravity;
      if (!acc) return;

      const rawX = acc.x;
      const rawY = acc.y;

      // Verify that hardware actually reports numbers
      if (rawX === null || rawY === null || (rawX === 0 && rawY === 0 && !hardwareAvailable.current)) {
        return;
      }

      hardwareAvailable.current = true;

      // Convert m/s^2 to G
      // Phone portrait orientation in car dash mount:
      // X = lateral force (positive = vehicle turning/swaying right)
      // Y = longitudinal force (positive = accelerating forward, negative = braking)
      const rawGx = rawX / GRAVITY;
      const rawGy = rawY / GRAVITY;

      // Apply Tare calibration
      const taredGx = rawGx - calibrationOffset.current.x;
      const taredGy = rawGy - calibrationOffset.current.y;

      // Low-pass Exponential Moving Average
      currentFiltered.current.x =
        currentFiltered.current.x * (1 - SMOOTHING_FACTOR) + taredGx * SMOOTHING_FACTOR;
      currentFiltered.current.y =
        currentFiltered.current.y * (1 - SMOOTHING_FACTOR) + taredGy * SMOOTHING_FACTOR;

      // Clamp to reasonable road automotive boundaries (-2.0G to +2.0G)
      const clampedX = Math.max(-2.0, Math.min(2.0, currentFiltered.current.x));
      const clampedY = Math.max(-2.0, Math.min(2.0, currentFiltered.current.y));

      const total = Math.sqrt(clampedX * clampedX + clampedY * clampedY);

      // Update peaks
      if (clampedY > peaks.current.peakAccel) peaks.current.peakAccel = Number(clampedY.toFixed(2));
      if (clampedY < 0 && Math.abs(clampedY) > peaks.current.peakBrake) {
        peaks.current.peakBrake = Number(Math.abs(clampedY).toFixed(2));
      }
      if (clampedX < 0 && Math.abs(clampedX) > peaks.current.peakLeft) {
        peaks.current.peakLeft = Number(Math.abs(clampedX).toFixed(2));
      }
      if (clampedX > peaks.current.peakRight) {
        peaks.current.peakRight = Number(clampedX.toFixed(2));
      }
      if (total > peaks.current.maxTotal) {
        peaks.current.maxTotal = Number(total.toFixed(2));
      }

      // Append to trail (subsampled every 2 updates for smooth trace)
      trailCounter.current++;
      if (trailCounter.current % 2 === 0) {
        trailRef.current.push({ x: clampedX, y: clampedY, id: trailCounter.current });
        if (trailRef.current.length > MAX_TRAIL_LENGTH) {
          trailRef.current.shift();
        }
      }

      setData({
        lateralG: Number(clampedX.toFixed(2)),
        longitudinalG: Number(clampedY.toFixed(2)),
        totalG: Number(total.toFixed(2)),
        peakAccelG: peaks.current.peakAccel,
        peakBrakeG: peaks.current.peakBrake,
        peakLeftG: peaks.current.peakLeft,
        peakRightG: peaks.current.peakRight,
        maxTotalG: peaks.current.maxTotal,
        sensorMode: 'hardware',
        isPermissionNeeded: false,
        trail: [...trailRef.current],
      });
    };

    window.addEventListener('devicemotion', handleDeviceMotion, { passive: true });

    return () => {
      window.removeEventListener('devicemotion', handleDeviceMotion);
    };
  }, [isPaused]);

  // GPS Fallback Engine: when hardware accelerometer is absent (desktop, simulator, or unsupported device)
  useEffect(() => {
    if (isPaused) return;

    // Check if hardware events are actively flowing (within last 1.2s)
    const isHardwareActive = Date.now() - lastHardwareEventTime.current < 1200;
    if (isHardwareActive) return;

    if (!currentPoint) return;

    const prev = lastGpsPoint.current;
    lastGpsPoint.current = currentPoint;

    if (!prev) return;

    const dtSeconds = Math.max(0.2, (currentPoint.timestamp - prev.timestamp) / 1000);
    if (dtSeconds > 10) return; // Discontinuity

    // Speed in m/s
    const speedCurrMps = (currentPoint.speedKmh || 0) / 3.6;
    const speedPrevMps = (prev.speedKmh || 0) / 3.6;

    // 1. Longitudinal acceleration: a = dv / dt
    const aLongMps2 = (speedCurrMps - speedPrevMps) / dtSeconds;
    const gLong = aLongMps2 / GRAVITY;

    // 2. Lateral cornering force:
    // If heading changes, a_lat = v * dTheta / dt
    let gLat = 0;
    if (
      currentPoint.heading !== null &&
      prev.heading !== null &&
      !isNaN(currentPoint.heading) &&
      !isNaN(prev.heading) &&
      speedCurrMps > 1.5 // only when vehicle has velocity
    ) {
      let deltaHeading = currentPoint.heading - prev.heading;
      // Normalize angle to [-180, 180]
      while (deltaHeading > 180) deltaHeading -= 360;
      while (deltaHeading < -180) deltaHeading += 360;

      const angularVelRadPerSec = ((deltaHeading * Math.PI) / 180) / dtSeconds;
      // a_lat = v * omega
      const aLatMps2 = speedCurrMps * angularVelRadPerSec;
      gLat = aLatMps2 / GRAVITY;
    }

    // Blend gently
    gpsDerived.current.x = gpsDerived.current.x * 0.4 + gLat * 0.6;
    gpsDerived.current.y = gpsDerived.current.y * 0.4 + gLong * 0.6;

    // If car is virtually stopped (< 1.5 km/h), smoothly decay G force to zero
    if (currentPoint.speedKmh < 1.5) {
      gpsDerived.current.x *= 0.2;
      gpsDerived.current.y *= 0.2;
    }

    const clampedX = Math.max(-1.8, Math.min(1.8, gpsDerived.current.x));
    const clampedY = Math.max(-1.8, Math.min(1.8, gpsDerived.current.y));
    const total = Math.sqrt(clampedX * clampedX + clampedY * clampedY);

    // Update peaks
    if (clampedY > peaks.current.peakAccel) peaks.current.peakAccel = Number(clampedY.toFixed(2));
    if (clampedY < 0 && Math.abs(clampedY) > peaks.current.peakBrake) {
      peaks.current.peakBrake = Number(Math.abs(clampedY).toFixed(2));
    }
    if (clampedX < 0 && Math.abs(clampedX) > peaks.current.peakLeft) {
      peaks.current.peakLeft = Number(Math.abs(clampedX).toFixed(2));
    }
    if (clampedX > peaks.current.peakRight) {
      peaks.current.peakRight = Number(clampedX.toFixed(2));
    }
    if (total > peaks.current.maxTotal) {
      peaks.current.maxTotal = Number(total.toFixed(2));
    }

    trailCounter.current++;
    trailRef.current.push({ x: clampedX, y: clampedY, id: trailCounter.current });
    if (trailRef.current.length > MAX_TRAIL_LENGTH) {
      trailRef.current.shift();
    }

    setData((prev) => ({
      ...prev,
      lateralG: Number(clampedX.toFixed(2)),
      longitudinalG: Number(clampedY.toFixed(2)),
      totalG: Number(total.toFixed(2)),
      peakAccelG: peaks.current.peakAccel,
      peakBrakeG: peaks.current.peakBrake,
      peakLeftG: peaks.current.peakLeft,
      peakRightG: peaks.current.peakRight,
      maxTotalG: peaks.current.maxTotal,
      sensorMode: 'gps',
      trail: [...trailRef.current],
    }));
  }, [currentPoint, isPaused]);

  return {
    ...data,
    calibrateZero,
    resetPeaks,
    requestSensorPermission,
  };
}
