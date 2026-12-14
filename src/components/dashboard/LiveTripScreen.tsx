import React, { useState, useEffect } from 'react';
import { Trip, GPSPoint, getAccuracyLevel, SpeedSettings } from '../../types/telemetry';
import { Language, translations } from '../../services/i18n';
import { gpsService, GPSStatus } from '../../services/gpsService';
import { audioAlertService } from '../../services/audioAlert';
import { useScreenWakeLock } from '../../hooks/useScreenWakeLock';
import { SpeedGauge } from './SpeedGauge';
import { GForceMeter } from './GForceMeter';
import { TripMap } from '../map/TripMap';
import { formatDuration } from '../../services/analytics';
import { radarService } from '../../services/radarService';
import { RadarAlert } from '../../types/radar';
import {
  Square,
  Play,
  Pause,
  AlertTriangle,
  Clock,
  Navigation,
  Gauge,
  Radio,
  ShieldAlert,
  AlertOctagon,
  Sun,
  Lock,
  Unlock,
  Map,
  Eye,
  EyeOff,
} from 'lucide-react';

interface Props {
  trip: Trip;
  language: Language;
  onStopTrip: () => void;
  onCancelTrip?: () => void;
  speedSettings?: SpeedSettings;
  onOpenSettings?: () => void;
}

export const LiveTripScreen: React.FC<Props> = ({
  trip,
  language,
  onStopTrip,
  onCancelTrip,
  speedSettings,
  onOpenSettings,
}) => {
  const [liveTrip, setLiveTrip] = useState<Trip>(trip);
  const [currentPoint, setCurrentPoint] = useState<GPSPoint | null>(
    trip.points.length > 0 ? trip.points[trip.points.length - 1] : null
  );
  const [points, setPoints] = useState<GPSPoint[]>(trip.points);
  const [isPaused, setIsPaused] = useState(trip.status === 'paused');
  const [elapsedSeconds, setElapsedSeconds] = useState(trip.statistics.durationSeconds);
  const [stationaryInfo, setStationaryInfo] = useState(() => gpsService.getStationaryInfo());
  const [showConfirmStop, setShowConfirmStop] = useState(false);
  const [showConfirmDiscard, setShowConfirmDiscard] = useState(false);
  const [gpsStatus, setGpsStatus] = useState<GPSStatus>(gpsService.getStatus());

  // Driving mode preference: default to clean Speed Focus mode (without map) unless user explicitly opens it
  const [showMap, setShowMap] = useState<boolean>(() => {
    try {
      const stored = localStorage.getItem('gps_show_live_map');
      return stored === 'true'; // Defaults to false as user requested
    } catch {
      return false;
    }
  });

  const toggleMapVisibility = () => {
    const next = !showMap;
    setShowMap(next);
    try {
      localStorage.setItem('gps_show_live_map', String(next));
    } catch {}
  };

  // Re-sync with incoming prop changes
  useEffect(() => {
    setLiveTrip(trip);
    setPoints(trip.points);
    setIsPaused(trip.status === 'paused');
  }, [trip]);

  // Screen Wake Lock API hook: active as long as the trip is recording and not paused
  const wakeLock = useScreenWakeLock(!isPaused);

  const t = translations[language];
  const isRtl = language === 'ar';

  // Listen to GPS updates
  useEffect(() => {
    const unsubGPS = gpsService.subscribeUpdates((point, activeTrip) => {
      setCurrentPoint(point);
      if (activeTrip) {
        setLiveTrip({ ...activeTrip });
        setPoints([...activeTrip.points]);
      }

      // Check speed limit alert
      if (
        speedSettings?.speedAlertEnabled &&
        point.speedKmh > (speedSettings?.speedLimitKmh || 120) &&
        speedSettings.soundAlertEnabled
      ) {
        audioAlertService.playSubtleChime();
      }
    });

    const unsubStatus = gpsService.subscribeStatus((status) => {
      setGpsStatus(status);
    });

    return () => {
      unsubGPS();
      unsubStatus();
    };
  }, [speedSettings]);

  // Live timer tick and stationary auto-stop state polling
  useEffect(() => {
    if (isPaused) return;

    const timer = setInterval(() => {
      const now = Date.now();
      const secs = Math.max(0, Math.floor((now - liveTrip.startTime) / 1000));
      setElapsedSeconds(secs);
      setStationaryInfo(gpsService.getStationaryInfo());
    }, 1000);

    return () => clearInterval(timer);
  }, [liveTrip.startTime, isPaused]);

  // Instantly re-sync all live telemetry state whenever phone is unlocked or app returns to foreground
  useEffect(() => {
    const handleSyncOnResume = () => {
      if (document.visibilityState === 'visible') {
        const active = gpsService.getActiveTrip();
        if (active) {
          setLiveTrip({ ...active });
          setPoints([...active.points]);
          if (active.points.length > 0) {
            setCurrentPoint(active.points[active.points.length - 1]);
          }
          const now = Date.now();
          const secs = Math.max(0, Math.floor((now - active.startTime) / 1000));
          setElapsedSeconds(secs);
        }
      }
    };

    document.addEventListener('visibilitychange', handleSyncOnResume);
    window.addEventListener('pageshow', handleSyncOnResume);
    window.addEventListener('focus', handleSyncOnResume);

    return () => {
      document.removeEventListener('visibilitychange', handleSyncOnResume);
      window.removeEventListener('pageshow', handleSyncOnResume);
      window.removeEventListener('focus', handleSyncOnResume);
    };
  }, []);

  const handlePauseResume = () => {
    if (isPaused) {
      gpsService.resumeTrip();
      setIsPaused(false);
    } else {
      gpsService.pauseTrip();
      setIsPaused(true);
    }
  };

  const currentSpeed = currentPoint ? currentPoint.speedKmh : 0;
  const maxSpeed = liveTrip.statistics.maxSpeedKmh;
  const distanceKm = liveTrip.statistics.totalDistanceKm;
  const accuracy = currentPoint ? currentPoint.accuracy : gpsStatus.currentAccuracyM;
  const accuracyLevel = currentPoint ? getAccuracyLevel(currentPoint.accuracy) : gpsStatus.accuracyLevel;
  const isPoorAccuracy = accuracyLevel === 'poor';

  const isSpeedExceeded =
    Boolean(speedSettings?.speedAlertEnabled) &&
    currentSpeed > (speedSettings?.speedLimitKmh || 120);

  // Proximity Radar Check
  const radarAlert = currentPoint
    ? radarService.checkUpcomingRadars(
        currentPoint.latitude,
        currentPoint.longitude,
        currentSpeed,
        currentPoint.heading
      )
    : null;

  // Sound chime when entering radar warning zone
  useEffect(() => {
    if (radarAlert && radarService.shouldTriggerAudio(radarAlert)) {
      if (radarAlert.isExceedingSpeed) {
        audioAlertService.playRadarOverspeedChime();
      } else {
        audioAlertService.playRadarWarningChime();
      }
    }
  }, [radarAlert?.radar.id, radarAlert?.isExceedingSpeed]);

  return (
    <div className="space-y-4 pb-36 sm:pb-40 animate-in fade-in relative">
      {/* Subtle Screen Flash Overlay if speed limit exceeded and full_flash or border_pulse selected */}
      {isSpeedExceeded && speedSettings?.alertVisualType === 'full_flash' && (
        <div className="fixed inset-0 pointer-events-none z-30 bg-rose-600 animate-subtle-screen-flash" />
      )}

      {/* GPS Error / Reconnecting Banner */}
      {gpsStatus.errorMessage && (
        <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-amber-600/20 border border-amber-500/50 text-amber-300 text-xs font-semibold shadow-lg">
          <div className="flex items-center gap-2">
            <Radio className="w-5 h-5 flex-shrink-0 text-amber-400 animate-pulse" />
            <div className="flex flex-col">
              <span className="font-bold">{language === 'ar' ? 'جاري إعادة الاتصال بمستشعر الـ GPS...' : 'Re-syncing GPS sensor...'}</span>
              <span className="text-[11px] opacity-80">{gpsStatus.errorMessage}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => gpsService.restartHardwareGPS()}
            className="px-2.5 py-1 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-200 hover:bg-amber-500/30 text-[11px] font-bold transition active:scale-95 flex-shrink-0"
          >
            {language === 'ar' ? 'إعادة المحاولة' : 'Retry'}
          </button>
        </div>
      )}

      {/* Top Warning Banner for Poor GPS Accuracy */}
      {isPoorAccuracy && (
        <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-rose-600/20 border border-rose-500/50 text-rose-300 text-xs font-semibold animate-pulse shadow-lg">
          <AlertTriangle className="w-5 h-5 flex-shrink-0 text-rose-400" />
          <div className="flex-1">
            <span className="font-bold block">{t.accWarningTitle}</span>
            <span className="text-[11px] opacity-90">{t.accWarningMsg}</span>
          </div>
        </div>
      )}

      {/* Main Speedometer Gauge HUD */}
      <SpeedGauge
        currentSpeedKmh={currentSpeed}
        maxSpeedKmh={maxSpeed}
        accuracy={accuracy}
        accuracyLevel={accuracyLevel}
        heading={currentPoint ? currentPoint.heading : null}
        altitude={currentPoint ? currentPoint.altitude : null}
        isCalculatedSpeed={currentPoint ? currentPoint.isCalculatedSpeed : false}
        language={language}
        speedSettings={speedSettings}
        onOpenSettings={onOpenSettings}
        radarAlert={radarAlert}
      />

      {/* Screen Wake Lock Status Banner */}
      <div
        className={`flex items-center justify-between px-3.5 py-2.5 rounded-2xl border text-xs shadow-md transition-all ${
          wakeLock.isActive
            ? 'bg-amber-950/40 border-amber-500/50 text-amber-300'
            : wakeLock.isSupported
            ? 'bg-slate-900 border-slate-700 text-slate-300'
            : 'bg-slate-900/60 border-slate-800 text-slate-400'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <div className="relative flex items-center justify-center">
            <Sun
              className={`w-4 h-4 flex-shrink-0 ${
                wakeLock.isActive ? 'text-amber-400 animate-spin-slow fill-amber-400/30' : 'text-slate-400'
              }`}
            />
            {wakeLock.isActive && (
              <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            )}
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="font-bold">
                {wakeLock.isActive
                  ? t.wakeLockActive
                  : wakeLock.isSupported
                  ? t.wakeLockInactive
                  : t.wakeLockUnsupported}
              </span>
              {wakeLock.isActive && (
                <span className="px-1.5 py-0.2 rounded-md bg-amber-500/20 text-amber-300 text-[9px] font-mono uppercase tracking-wider border border-amber-500/30">
                  {wakeLock.mode === 'native' ? 'WakeLock API' : 'Keep-Alive Fallback'}
                </span>
              )}
            </div>
            <span className="text-[10px] opacity-80">{t.wakeLockHelp}</span>
          </div>
        </div>

        {!isPaused && (
          <button
            type="button"
            onClick={() => wakeLock.requestWakeLock()}
            className={`flex-shrink-0 px-2.5 py-1 rounded-xl text-[11px] font-bold transition active:scale-95 border ${
              wakeLock.isActive
                ? 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-300/80 border-amber-500/30'
                : 'bg-amber-500 text-slate-950 border-amber-400 hover:bg-amber-400 font-extrabold shadow-md'
            }`}
          >
            {wakeLock.isActive
              ? (language === 'ar' ? 'تجديد القفل' : 'Re-acquire')
              : (language === 'ar' ? 'إبقاء الشاشة مضاءة' : 'Keep Awake')}
          </button>
        )}
      </div>

      {/* Real-Time Vehicle Stationary Detection & Auto-Finish Countdown Banner */}
      {stationaryInfo.isStationary && !isPaused && (
        <div className="p-3.5 rounded-2xl bg-gradient-to-r from-amber-950/90 via-slate-900 to-amber-950/80 border border-amber-500/60 text-amber-200 shadow-xl shadow-amber-950/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in">
          <div className="flex items-center gap-2.5">
            <div className="relative flex items-center justify-center flex-shrink-0">
              <span className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center border border-amber-500/40">
                <Clock className="w-5 h-5 animate-pulse" />
              </span>
              <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-black text-xs sm:text-sm text-white">
                  {t.vehicleStoppedNotice}
                </span>
                <span className="px-2 py-0.5 rounded-lg bg-amber-500 text-slate-950 font-black font-mono text-xs shadow">
                  {Math.floor(stationaryInfo.remainingSeconds / 60)}:
                  {(stationaryInfo.remainingSeconds % 60) < 10 ? '0' : ''}
                  {stationaryInfo.remainingSeconds % 60}
                </span>
              </div>
              <p className="text-[11px] text-amber-300/80 mt-0.5">
                {t.autoStopCountdownMsg}{' '}
                <span className="font-mono font-bold text-amber-200">
                  {Math.floor(stationaryInfo.remainingSeconds / 60)}:
                  {(stationaryInfo.remainingSeconds % 60) < 10 ? '0' : ''}
                  {stationaryInfo.remainingSeconds % 60}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-center flex-shrink-0">
            {/* End Trip Immediately */}
            <button
              type="button"
              onClick={() => setShowConfirmStop(true)}
              className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs shadow-md transition active:scale-95"
            >
              {t.autoStopFinishNow}
            </button>

            {/* Cancel Timer / Keep Driving */}
            <button
              type="button"
              onClick={() => {
                gpsService.resetStationaryTimer();
                setStationaryInfo(gpsService.getStationaryInfo());
              }}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs border border-slate-700 transition active:scale-95"
            >
              {t.autoStopCancelTimer}
            </button>
          </div>
        </div>
      )}

      {/* Quick Live Stats Ticker */}
      <div className="grid grid-cols-3 gap-2.5">
        {/* Elapsed Time */}
        <div className="bg-[var(--hud-bg-card,#0f172a)] border border-[var(--hud-border-card,#1e293b)] p-3 rounded-2xl flex flex-col items-center justify-center text-center shadow-lg transition-colors">
          <span className="text-[10px] text-slate-400 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-indigo-400" />
            {t.duration}
          </span>
          <span className="text-base sm:text-lg font-black text-white font-mono-numbers mt-1">
            {formatDuration(elapsedSeconds, isRtl)}
          </span>
        </div>

        {/* Distance Travelled */}
        <div className="bg-[var(--hud-bg-card,#0f172a)] border border-[var(--hud-border-card,#1e293b)] p-3 rounded-2xl flex flex-col items-center justify-center text-center shadow-lg transition-colors">
          <span className="text-[10px] text-slate-400 flex items-center gap-1">
            <Navigation className="w-3.5 h-3.5 text-[var(--hud-primary,#06b6d4)]" />
            {t.distance}
          </span>
          <span className="text-base sm:text-lg font-black text-[var(--hud-primary,#06b6d4)] font-mono-numbers mt-1">
            {distanceKm} <span className="text-[10px] font-normal">{t.km}</span>
          </span>
        </div>

        {/* Max Speed */}
        <div className="bg-[var(--hud-bg-card,#0f172a)] border border-[var(--hud-border-card,#1e293b)] p-3 rounded-2xl flex flex-col items-center justify-center text-center shadow-lg transition-colors">
          <span className="text-[10px] text-slate-400 flex items-center gap-1">
            <Gauge className="w-3.5 h-3.5 text-rose-400" />
            {t.maxSpeed}
          </span>
          <span className="text-base sm:text-lg font-black text-rose-400 font-mono-numbers mt-1">
            {maxSpeed.toFixed(0)} <span className="text-[10px] font-normal">{t.kmh}</span>
          </span>
        </div>
      </div>

      {/* Primary Trip Controls (STOP & PAUSE) - POSITIONED DIRECTLY BELOW HUD STATS (NEVER OBSCURED BY MAP) */}
      <div className="relative z-30 space-y-2.5 pt-1">
        <div className="grid grid-cols-2 gap-3">
          {/* Pause/Resume Button */}
          <button
            onClick={handlePauseResume}
            className={`flex items-center justify-center gap-2 py-4 px-4 rounded-2xl font-bold text-sm transition shadow-lg active:scale-95 border ${
              isPaused
                ? 'bg-amber-600 hover:bg-amber-500 text-white border-amber-400/40 shadow-amber-950/50'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
            }`}
          >
            {isPaused ? <Play className="w-5 h-5 fill-current" /> : <Pause className="w-5 h-5" />}
            <span>{isPaused ? t.resumeTrip : t.pauseTrip}</span>
          </button>

          {/* STOP TRIP BUTTON - Large, high-visibility, always on top */}
          <button
            onClick={() => setShowConfirmStop(true)}
            className="flex items-center justify-center gap-2 py-4 px-4 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white font-black text-sm tracking-wide shadow-xl shadow-rose-950/60 transition active:scale-95 border border-rose-400/40"
          >
            <Square className="w-5 h-5 fill-current" />
            <span>{t.stopTrip}</span>
          </button>
        </div>

        {/* Discard / Cancel Zero-Value Trip Button */}
        {onCancelTrip && (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setShowConfirmDiscard(true)}
              className="flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-slate-900/80 hover:bg-rose-950/40 border border-slate-800 hover:border-rose-900/50 text-slate-400 hover:text-rose-400 text-xs font-semibold transition active:scale-95"
            >
              <AlertOctagon className="w-3.5 h-3.5" />
              <span>{t.discardTrip}</span>
            </button>
          </div>
        )}
      </div>

      {/* Real-Time G-Force Meter & Friction Dynamics (Accelerometer / GPS Fusion) */}
      <GForceMeter
        currentPoint={currentPoint}
        language={language}
        isPaused={isPaused}
      />

      {/* Optional Route Map Section (With Speed Focus Toggle) */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2">
            <Map className="w-4 h-4 text-cyan-400" />
            <span className="text-xs font-bold text-slate-300">
              {language === 'ar' ? 'خريطة مسار القيادة' : 'Route Map'}
            </span>
            {showMap && (
              <span className="text-[10px] text-slate-400 font-mono">
                ({points.length} {t.pointsRecorded})
              </span>
            )}
          </div>

          {/* Toggle Map Switch */}
          <button
            type="button"
            onClick={toggleMapVisibility}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition active:scale-95 ${
              showMap
                ? 'bg-slate-900 border-slate-700 text-slate-300 hover:bg-slate-800'
                : 'bg-cyan-950/60 border-cyan-800 text-cyan-300 hover:bg-cyan-900/60'
            }`}
          >
            {showMap ? <EyeOff className="w-3.5 h-3.5 text-cyan-400" /> : <Eye className="w-3.5 h-3.5 text-cyan-400" />}
            <span>{showMap ? t.hideMap : t.showMap}</span>
          </button>
        </div>

        {/* When map is hidden: Show clean distraction-free Speed Focus Card */}
        {!showMap ? (
          <div className="flex items-center justify-between p-4 rounded-3xl bg-slate-900/80 border border-slate-800 text-slate-300 text-xs shadow-lg">
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-2xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center border border-cyan-500/20 flex-shrink-0">
                <Gauge className="w-5 h-5" />
              </span>
              <div>
                <span className="font-bold text-white block">
                  {language === 'ar' ? 'وضع التركيز على السرعة نشط' : 'Speed Focus Mode Active'}
                </span>
                <span className="text-[11px] text-slate-400 leading-relaxed block mt-0.5">
                  {t.speedFocusNotice}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={toggleMapVisibility}
              className="flex-shrink-0 ml-2 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 font-bold text-xs border border-slate-700 transition"
            >
              {t.showMap}
            </button>
          </div>
        ) : (
          <div className="relative z-10 rounded-3xl overflow-hidden border border-slate-800 shadow-xl">
            <TripMap
              points={points}
              isLive={true}
              language={language}
              className="h-72 sm:h-80 w-full"
            />
          </div>
        )}
      </div>

      {/* Safety Notice Banner */}
      <div className="p-3 rounded-2xl bg-slate-900/60 border border-slate-800 text-[11px] text-slate-400 leading-relaxed text-center">
        {t.ecuDisclaimer}
      </div>

      {/* Discard Valueless Trip Confirmation Dialog */}
      {showConfirmDiscard && onCancelTrip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-in fade-in">
          <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-slate-700 p-6 shadow-2xl text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center mx-auto border border-amber-500/40">
              <AlertOctagon className="w-7 h-7" />
            </div>

            <div>
              <h3 className="text-lg font-black text-white">{t.discardTripConfirmTitle}</h3>
              <p className="mt-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
                {t.discardTripConfirmMsg}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                onClick={() => setShowConfirmDiscard(false)}
                className="py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs sm:text-sm font-bold transition"
              >
                {t.cancel}
              </button>
              <button
                onClick={() => {
                  setShowConfirmDiscard(false);
                  onCancelTrip();
                }}
                className="py-3 rounded-2xl bg-amber-600 hover:bg-amber-500 text-slate-950 font-black text-xs sm:text-sm shadow-lg shadow-amber-950/60 transition"
              >
                {language === 'ar' ? 'نعم، ألغِ الرحلة' : 'Yes, Discard'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Accidental Stop Confirmation Dialog */}
      {showConfirmStop && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-in fade-in">
          <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-slate-700 p-6 shadow-2xl text-center space-y-4">
            <div className="w-14 h-14 rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center mx-auto border border-rose-500/40">
              <ShieldAlert className="w-7 h-7" />
            </div>

            <div>
              <h3 className="text-lg font-black text-white">{t.confirmStopTitle}</h3>
              <p className="mt-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
                {t.confirmStopMsg}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                onClick={() => setShowConfirmStop(false)}
                className="py-3 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs sm:text-sm font-bold transition"
              >
                {t.cancel}
              </button>
              <button
                onClick={() => {
                  setShowConfirmStop(false);
                  onStopTrip();
                }}
                className="py-3 rounded-2xl bg-rose-600 hover:bg-rose-500 text-white text-xs sm:text-sm font-black shadow-lg shadow-rose-950/60 transition"
              >
                {t.confirmStopYes}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
