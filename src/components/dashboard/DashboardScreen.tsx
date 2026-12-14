import React, { useState, useEffect } from 'react';
import { Trip, GPSPoint, getAccuracyLevel, SpeedSettings } from '../../types/telemetry';
import { Language, translations } from '../../services/i18n';
import { gpsService, GPSStatus } from '../../services/gpsService';
import { SpeedGauge } from './SpeedGauge';
import { formatDuration, formatTime, formatDate } from '../../services/analytics';
import {
  Play,
  Square,
  Sparkles,
  MapPin,
  Clock,
  Navigation,
  Gauge,
  Activity,
  AlertCircle,
  Radio,
  ChevronRight,
  ChevronLeft,
  Car,
  Shield,
  Smartphone,
  Sliders,
  AlertOctagon,
  Search,
  Scissors,
} from 'lucide-react';

interface Props {
  activeTrip: Trip | null;
  lastTrip: Trip | null;
  language: Language;
  onStartTrip: (useSimulation?: boolean) => void;
  onStopTrip: () => void;
  onOpenLiveView: () => void;
  onSelectTrip: (trip: Trip) => void;
  onResumeTrip?: () => void;
  incompleteTrip?: Trip | null;
  speedSettings?: SpeedSettings;
  onOpenSettings?: () => void;
  onOpenVerification?: () => void;
}

export const DashboardScreen: React.FC<Props> = ({
  activeTrip,
  lastTrip,
  language,
  onStartTrip,
  onStopTrip,
  onOpenLiveView,
  onSelectTrip,
  onResumeTrip,
  incompleteTrip,
  speedSettings,
  onOpenSettings,
  onOpenVerification,
}) => {
  const [gpsStatus, setGpsStatus] = useState<GPSStatus>(gpsService.getStatus());
  const [currentPoint, setCurrentPoint] = useState<GPSPoint | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);

  const t = translations[language];
  const isRtl = language === 'ar';
  const isRecording = !!activeTrip;

  useEffect(() => {
    const unsubStatus = gpsService.subscribeStatus((status) => {
      setGpsStatus(status);
    });

    const unsubGPS = gpsService.subscribeUpdates((point) => {
      setCurrentPoint(point);
    });

    return () => {
      unsubStatus();
      unsubGPS();
    };
  }, []);

  useEffect(() => {
    if (!activeTrip) {
      setElapsedSec(0);
      return;
    }

    const timer = setInterval(() => {
      const now = Date.now();
      setElapsedSec(Math.max(0, Math.floor((now - activeTrip.startTime) / 1000)));
    }, 1000);

    return () => clearInterval(timer);
  }, [activeTrip]);

  const currentSpeed = currentPoint ? currentPoint.speedKmh : 0;
  const maxSpeed = activeTrip
    ? activeTrip.statistics.maxSpeedKmh
    : lastTrip
    ? lastTrip.statistics.maxSpeedKmh
    : 0;
  const accuracy = currentPoint ? currentPoint.accuracy : gpsStatus.currentAccuracyM;
  const accuracyLevel = currentPoint
    ? getAccuracyLevel(currentPoint.accuracy)
    : gpsStatus.accuracyLevel;

  return (
    <div className="space-y-5 pb-28 sm:pb-32 animate-in fade-in">
      {/* Active Trip Banner if Recording */}
      {isRecording && (
        <div
          onClick={onOpenLiveView}
          className="flex items-center justify-between p-4 rounded-3xl bg-gradient-to-r from-cyan-900/60 to-blue-900/60 border border-cyan-500/50 shadow-xl cursor-pointer hover:border-cyan-400 transition"
        >
          <div className="flex items-center gap-3">
            <span className="relative flex h-3.5 w-3.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-cyan-500"></span>
            </span>
            <div>
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <span>{t.recordingTripBanner}</span>
                {activeTrip.isDemo && (
                  <span className="px-2 py-0.2 rounded-full bg-cyan-950 text-[10px] text-cyan-300 border border-cyan-800">
                    {language === 'ar' ? 'وضع المحاكاة' : 'Simulated'}
                  </span>
                )}
              </div>
              <div className="text-[11px] text-cyan-200 mt-0.5 font-mono-numbers">
                {activeTrip.statistics.totalDistanceKm} {t.km} • {formatDuration(elapsedSec, isRtl)}
              </div>
            </div>
          </div>

          <span className="text-xs font-bold text-cyan-300 flex items-center gap-1">
            <span>{t.liveTrip}</span>
            {isRtl ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
          </span>
        </div>
      )}

      {/* Unfinished / Interrupted Trip Banner if not recording */}
      {!isRecording && incompleteTrip && onResumeTrip && (
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-3xl bg-gradient-to-r from-amber-950/70 via-slate-900 to-amber-950/40 border border-amber-500/60 shadow-xl animate-in slide-in-from-top duration-300">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center border border-amber-500/40 flex-shrink-0">
              <Activity className="w-5 h-5 animate-pulse" />
            </span>
            <div>
              <div className="text-xs font-bold text-white flex items-center gap-2">
                <span>{language === 'ar' ? 'توجد رحلة غير مكتملة محفوظة' : 'Unfinished Saved Trip Found'}</span>
                <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-bold border border-amber-500/40">
                  {language === 'ar' ? 'جاهزة للاستئناف' : 'Ready to Resume'}
                </span>
              </div>
              <div className="text-[11px] text-slate-300 mt-0.5 font-mono-numbers">
                {incompleteTrip.name} • {incompleteTrip.statistics.totalDistanceKm} {t.km} • {incompleteTrip.points.length} {t.pointsRecorded}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onResumeTrip}
            className="flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-black text-xs shadow-lg shadow-amber-950/40 transition active:scale-95"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>{language === 'ar' ? 'استئناف متابعة الرحلة' : 'Resume Trip Recording'}</span>
          </button>
        </div>
      )}

      {/* GPS Permission Warning if Denied */}
      {gpsStatus.permissionState === 'denied' && (
        <div className="p-4 rounded-3xl bg-rose-950/40 border border-rose-800 text-rose-300 text-xs flex items-start gap-3 shadow-lg">
          <AlertCircle className="w-5 h-5 flex-shrink-0 text-rose-400 mt-0.5" />
          <div>
            <span className="font-bold block text-sm mb-1">{language === 'ar' ? 'إذن الموقع مرفوض' : 'Location Permission Denied'}</span>
            <p className="opacity-90 leading-relaxed">{t.permissionDeniedMsg}</p>
          </div>
        </div>
      )}

      {/* High-Contrast Speedometer HUD */}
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
      />

      {/* 4 Telemetry Metrics Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {/* Current Location Coordinates */}
        <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-3xl shadow-lg">
          <span className="text-[10px] text-slate-400 flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-cyan-400" />
            {t.currentLocation}
          </span>
          <div className="text-xs font-mono font-bold text-white mt-1.5 truncate">
            {currentPoint
              ? `${currentPoint.latitude.toFixed(4)}, ${currentPoint.longitude.toFixed(4)}`
              : language === 'ar' ? 'في انتظار الإشارة...' : 'Waiting for GPS...'}
          </div>
        </div>

        {/* Trip Duration */}
        <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-3xl shadow-lg">
          <span className="text-[10px] text-slate-400 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-indigo-400" />
            {t.duration}
          </span>
          <div className="text-base font-black text-white font-mono-numbers mt-1">
            {isRecording
              ? formatDuration(elapsedSec, isRtl)
              : lastTrip
              ? formatDuration(lastTrip.statistics.durationSeconds, isRtl)
              : '00:00'}
          </div>
        </div>

        {/* Distance */}
        <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-3xl shadow-lg">
          <span className="text-[10px] text-slate-400 flex items-center gap-1">
            <Navigation className="w-3.5 h-3.5 text-emerald-400" />
            {t.distance}
          </span>
          <div className="text-base font-black text-emerald-400 font-mono-numbers mt-1">
            {isRecording
              ? `${activeTrip.statistics.totalDistanceKm} ${t.km}`
              : lastTrip
              ? `${lastTrip.statistics.totalDistanceKm} ${t.km}`
              : `0.00 ${t.km}`}
          </div>
        </div>

        {/* Max Speed */}
        <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-3xl shadow-lg">
          <span className="text-[10px] text-slate-400 flex items-center gap-1">
            <Gauge className="w-3.5 h-3.5 text-rose-400" />
            {t.maxSpeed}
          </span>
          <div className="text-base font-black text-rose-400 font-mono-numbers mt-1">
            {maxSpeed.toFixed(0)} <span className="text-xs font-normal">{t.kmh}</span>
          </div>
        </div>
      </div>

      {/* Primary Trip Action Buttons */}
      <div className="space-y-2.5">
        {!isRecording ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Primary Large START TRIP Button */}
            <button
              onClick={() => onStartTrip(false)}
              className="sm:col-span-2 group flex items-center justify-center gap-3 py-5 px-6 rounded-3xl bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 hover:from-emerald-500 hover:to-cyan-500 text-white font-black text-lg tracking-wider shadow-2xl shadow-emerald-950/60 transition active:scale-95 border border-emerald-400/30"
            >
              <div className="w-9 h-9 rounded-2xl bg-white/20 flex items-center justify-center group-hover:scale-110 transition-transform">
                <Play className="w-5 h-5 fill-current" />
              </div>
              <span>{t.startTrip}</span>
            </button>

            {/* Test Simulation Drive Button */}
            <button
              onClick={() => onStartTrip(true)}
              className="flex items-center justify-center gap-2 py-4 px-4 rounded-3xl bg-slate-900 hover:bg-slate-800 text-cyan-300 font-bold text-xs border border-cyan-800/60 shadow-lg transition active:scale-95"
            >
              <Sparkles className="w-4 h-4 text-cyan-400" />
              <div className="text-center">
                <span>{language === 'ar' ? 'بدء قيادة تجريبية (محاكاة)' : 'Test Drive Simulation'}</span>
                <span className="block text-[10px] text-slate-400 font-normal mt-0.5">
                  {language === 'ar' ? 'للتجربة دون الحاجة لقيادة فعلية' : 'Test HUD without driving'}
                </span>
              </div>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* STOP TRIP BUTTON */}
            <button
              onClick={onStopTrip}
              className="flex items-center justify-center gap-3 py-5 px-6 rounded-3xl bg-rose-600 hover:bg-rose-500 text-white font-black text-lg tracking-wider shadow-2xl shadow-rose-950/60 transition active:scale-95 border border-rose-400/40"
            >
              <Square className="w-6 h-6 fill-current" />
              <span>{t.stopTrip}</span>
            </button>

            {/* View Live Trip Map */}
            <button
              onClick={onOpenLiveView}
              className="flex items-center justify-center gap-2 py-5 px-6 rounded-3xl bg-cyan-600 hover:bg-cyan-500 text-white font-black text-base shadow-2xl shadow-cyan-950/60 transition active:scale-95 border border-cyan-400/30"
            >
              <Navigation className="w-5 h-5" />
              <span>{t.liveTrip}</span>
            </button>
          </div>
        )}
      </div>

      {/* Date & Time Verification Quick Tool Card */}
      {onOpenVerification && !isRecording && (
        <div
          onClick={onOpenVerification}
          className="flex items-center justify-between p-4 rounded-3xl bg-slate-900 border border-slate-800 hover:border-cyan-500/50 cursor-pointer shadow-lg transition group"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center border border-cyan-500/20 group-hover:scale-105 transition-transform flex-shrink-0">
              <Search className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs sm:text-sm font-bold text-white group-hover:text-cyan-300 transition">
                {t.verifyDateTime}
              </h4>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                {t.verifyDateTimeDesc}
              </p>
            </div>
          </div>
          <span className="flex-shrink-0 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-400 text-xs font-bold border border-slate-700 transition">
            {language === 'ar' ? 'فحص الآن' : 'Verify'}
          </span>
        </div>
      )}

      {/* Last Recorded Trip Quick Preview Card */}
      {lastTrip && !isRecording && (
        <div
          onClick={() => onSelectTrip(lastTrip)}
          className="bg-slate-900 border border-slate-800 hover:border-cyan-500/50 p-4 rounded-3xl shadow-xl cursor-pointer transition space-y-2"
        >
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400 font-bold uppercase tracking-wider flex items-center gap-1.5">
              <Car className="w-4 h-4 text-cyan-400" />
              {language === 'ar' ? 'آخر رحلة مكتملة' : 'Last Completed Trip'}
            </span>
            <span className="text-cyan-400 font-bold flex items-center gap-1 text-[11px]">
              <span>{t.viewDetails}</span>
              {isRtl ? <ChevronLeft className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
            </span>
          </div>

          <div className="flex items-center justify-between pt-1">
            <h4 className="text-sm font-bold text-white">{lastTrip.name}</h4>
            <div className="text-xs text-slate-400 font-mono-numbers">
              {formatDate(lastTrip.startTime)}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800/80 text-xs">
            <div>
              <span className="text-[10px] text-slate-500">{t.distance}</span>
              <div className="font-bold text-white font-mono-numbers">
                {lastTrip.statistics.totalDistanceKm} {t.km}
              </div>
            </div>
            <div>
              <span className="text-[10px] text-slate-500">{t.duration}</span>
              <div className="font-bold text-white font-mono-numbers">
                {formatDuration(lastTrip.statistics.durationSeconds, isRtl)}
              </div>
            </div>
            <div>
              <span className="text-[10px] text-slate-500">{t.maxSpeed}</span>
              <div className="font-bold text-rose-400 font-mono-numbers">
                {lastTrip.statistics.maxSpeedKmh} {t.kmh}
              </div>
            </div>
          </div>

          {/* Quick Calibrate & Fix Button */}
          <div className="pt-2 flex items-center justify-between border-t border-slate-800/80">
            <span className="text-[11px] text-slate-400">
              {language === 'ar' ? 'ساعات توقف زائدة؟' : 'Excess idle hours?'}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectTrip(lastTrip);
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-md transition active:scale-95"
            >
              <Scissors className="w-3.5 h-3.5" />
              <span>{language === 'ar' ? 'معايرة وإصلاح الآن' : 'Calibrate & Fix Now'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Disclaimers & Background Tracking Technical Info */}
      <div className="space-y-2 pt-2">
        <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800 text-[11px] text-slate-400 leading-relaxed space-y-1.5">
          <div className="flex items-center gap-1.5 font-bold text-slate-300">
            <Shield className="w-3.5 h-3.5 text-amber-400" />
            <span>{language === 'ar' ? 'إخلاء مسؤولية السرعة وسلامة القيادة' : 'Speed & Driving Disclaimer'}</span>
          </div>
          <p>{t.ecuDisclaimer}</p>
        </div>

        <div className="p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800 text-[11px] text-slate-400 leading-relaxed space-y-1.5">
          <div className="flex items-center gap-1.5 font-bold text-slate-300">
            <Smartphone className="w-3.5 h-3.5 text-cyan-400" />
            <span>{language === 'ar' ? 'متطلبات التسجيل في الخلفية على أندرويد' : 'Android Background Location Note'}</span>
          </div>
          <p>{t.backgroundDisclaimer}</p>
        </div>
      </div>
    </div>
  );
};
