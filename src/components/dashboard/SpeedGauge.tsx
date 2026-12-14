import React, { useState } from 'react';
import { GPSPoint, GPSAccuracyLevel, SpeedSettings } from '../../types/telemetry';
import { RadarAlert } from '../../types/radar';
import { Language, translations } from '../../services/i18n';
import { Signal, AlertTriangle, Compass, Mountain, CheckCircle2, AlertOctagon, Zap, Info, X, Camera } from 'lucide-react';

interface Props {
  currentSpeedKmh: number;
  maxSpeedKmh: number;
  accuracy: number | null;
  accuracyLevel: GPSAccuracyLevel;
  heading: number | null;
  altitude: number | null;
  isCalculatedSpeed: boolean;
  language: Language;
  speedSettings?: SpeedSettings;
  onOpenSettings?: () => void;
  radarAlert?: RadarAlert | null;
}

export const SpeedGauge: React.FC<Props> = ({
  currentSpeedKmh,
  maxSpeedKmh,
  accuracy,
  accuracyLevel,
  heading,
  altitude,
  isCalculatedSpeed,
  language,
  speedSettings,
  onOpenSettings,
  radarAlert,
}) => {
  const [showAltitudeModal, setShowAltitudeModal] = useState(false);
  const t = translations[language];

  // Check if current speed exceeds user limit
  const isSpeedExceeded =
    Boolean(speedSettings?.speedAlertEnabled) &&
    currentSpeedKmh > (speedSettings?.speedLimitKmh || 120);

  const visualType = speedSettings?.alertVisualType || 'gauge_glow';

  // Calculate gauge angle (-120deg to +120deg for 0 to 180 km/h)
  const maxGaugeSpeed = 180;
  const speedClamped = Math.min(Math.max(currentSpeedKmh, 0), maxGaugeSpeed);
  const rotationDegrees = -120 + (speedClamped / maxGaugeSpeed) * 240;

  // Accuracy badge styling
  const getAccBadge = () => {
    switch (accuracyLevel) {
      case 'excellent':
        return {
          text: t.accExcellent,
          bg: 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400',
          dot: 'bg-emerald-400',
        };
      case 'good':
        return {
          text: t.accGood,
          bg: 'bg-cyan-500/20 border-cyan-500/50 text-cyan-400',
          dot: 'bg-cyan-400',
        };
      case 'moderate':
        return {
          text: t.accModerate,
          bg: 'bg-amber-500/20 border-amber-500/50 text-amber-400',
          dot: 'bg-amber-400',
        };
      case 'poor':
      default:
        return {
          text: t.accPoor,
          bg: 'bg-rose-500/20 border-rose-500/50 text-rose-400',
          dot: 'bg-rose-400 animate-ping',
        };
    }
  };

  const accBadge = getAccBadge();

  return (
    <div
      className={`relative flex flex-col items-center justify-center p-6 rounded-3xl border transition-all duration-300 shadow-2xl overflow-hidden ${
        isSpeedExceeded
          ? 'border-rose-500/80 animate-subtle-border-glow ring-2 ring-rose-500/40 bg-[#120508]'
          : 'border-[var(--hud-border-card,#1e293b)] bg-[var(--hud-bg-card,#0f172a)]'
      }`}
    >
      {/* Background radial ambient glow based on speed & speed alert & active HUD Theme */}
      <div
        className="absolute inset-0 pointer-events-none transition-all duration-500 blur-3xl"
        style={{
          background: isSpeedExceeded
            ? 'radial-gradient(circle, rgba(244,63,94,0.55) 0%, transparent 70%)'
            : currentSpeedKmh > 105
            ? 'radial-gradient(circle, rgba(239,68,68,0.45) 0%, transparent 70%)'
            : currentSpeedKmh > 70
            ? 'radial-gradient(circle, rgba(245,158,11,0.35) 0%, transparent 70%)'
            : 'var(--hud-ambient, radial-gradient(circle, rgba(6,182,212,0.35) 0%, transparent 70%))',
          opacity: isSpeedExceeded ? 0.45 : 0.28,
        }}
      />

      {/* Top Header: GPS Accuracy & Source indicator & Speed Limit Badge */}
      <div className="w-full flex flex-wrap items-center justify-between gap-2 z-10 mb-4">
        {/* GPS Accuracy Pill */}
        <div
          className={`flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-semibold backdrop-blur-md ${accBadge.bg}`}
        >
          <span className={`w-2 h-2 rounded-full ${accBadge.dot}`} />
          <Signal className="w-3.5 h-3.5" />
          <span>
            {t.gpsAccuracy}: {accuracy !== null ? `±${accuracy.toFixed(1)}${t.meter}` : '--'}
          </span>
          <span className="text-[10px] opacity-80">({accBadge.text})</span>
        </div>

        <div className="flex items-center gap-2">
          {/* Configured Speed Limit Pill */}
          {speedSettings?.speedAlertEnabled && (
            <button
              onClick={onOpenSettings}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-full border text-[10px] font-bold transition active:scale-95 ${
                isSpeedExceeded
                  ? 'bg-rose-950/80 border-rose-500 text-rose-300 animate-pulse'
                  : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:border-slate-600'
              }`}
              title={t.speedLimitHelp}
            >
              <AlertOctagon
                className={`w-3.5 h-3.5 ${
                  isSpeedExceeded ? 'text-rose-400 fill-rose-500/20' : 'text-amber-400'
                }`}
              />
              <span>
                {speedSettings.speedLimitKmh} {t.kmh}
              </span>
            </button>
          )}

          {/* Speed derivation badge */}
          <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-800/80 border border-slate-700 text-[10px] text-slate-300 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
            <span>{isCalculatedSpeed ? t.calculatedSpeedSource : t.gpsSpeedSource}</span>
          </div>
        </div>
      </div>

      {/* Speedometer Arc SVG Dial */}
      <div className="relative w-64 h-64 sm:w-72 sm:h-72 flex items-center justify-center">
        <svg className="w-full h-full transform -rotate-90" viewBox="0 0 240 240">
          {/* Gauge Background Track */}
          <circle
            cx="120"
            cy="120"
            r="92"
            fill="none"
            stroke="var(--hud-gauge-track, #1e293b)"
            strokeWidth="14"
            strokeDasharray="433"
            strokeDashoffset="144"
            strokeLinecap="round"
          />

          {/* Speed Active Arc with Color Gradient */}
          <circle
            cx="120"
            cy="120"
            r="92"
            fill="none"
            stroke={isSpeedExceeded ? '#f43f5e' : 'url(#speed-gradient)'}
            strokeWidth={isSpeedExceeded ? 18 : 16}
            strokeDasharray="433"
            strokeDashoffset={433 - (speedClamped / maxGaugeSpeed) * 289}
            strokeLinecap="round"
            className="transition-all duration-300 ease-out"
          />

          <defs>
            <linearGradient id="speed-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="var(--hud-accent, #10b981)" />
              <stop offset="50%" stopColor="var(--hud-primary, #06b6d4)" />
              <stop offset="85%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#ef4444" />
            </linearGradient>
          </defs>
        </svg>

        {/* Dial Center Content: Big Speed Number Readout */}
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center select-none pointer-events-none">
          <span
            className={`text-[11px] font-bold uppercase tracking-wider mb-1 transition-colors ${
              isSpeedExceeded ? 'text-rose-400 animate-pulse font-extrabold' : 'text-slate-400'
            }`}
          >
            {isSpeedExceeded ? t.speedExceededAlert : t.currentSpeed}
          </span>
          <div className="flex items-baseline justify-center">
            <span
              className={`text-6xl sm:text-7xl font-black font-mono-numbers tracking-tight transition-all ${
                isSpeedExceeded
                  ? 'text-rose-400 drop-shadow-[0_4px_24px_rgba(244,63,94,0.7)] scale-105'
                  : 'text-[var(--hud-gauge-speed-color,#ffffff)] drop-shadow-[0_4px_16px_var(--hud-primary-glow,rgba(6,182,212,0.4))]'
              }`}
            >
              {currentSpeedKmh.toFixed(0)}
            </span>
          </div>
          <span
            className={`text-base sm:text-lg font-bold -mt-1 tracking-wider transition-colors ${
              isSpeedExceeded ? 'text-rose-400' : 'text-[var(--hud-gauge-unit-color,#06b6d4)]'
            }`}
          >
            {t.kmh}
          </span>

          {/* Sub readout: Max Speed attained */}
          <div className="mt-2 text-xs font-semibold text-slate-400 flex items-center gap-1 bg-slate-900/80 px-2.5 py-0.5 rounded-full border border-slate-800">
            <span>{t.maxSpeed}:</span>
            <span className="font-mono-numbers text-slate-200">{maxSpeedKmh.toFixed(0)} {t.kmh}</span>
          </div>
        </div>
      </div>

      {/* Approaching Speed Camera / Radar Advance Alert Banner */}
      {radarAlert && (
        <div
          className={`w-full mt-3 p-3.5 rounded-2xl border transition-all duration-300 shadow-xl flex items-center justify-between gap-3 ${
            radarAlert.isExceedingSpeed
              ? 'bg-rose-950/90 border-rose-500 text-rose-200 animate-pulse ring-2 ring-rose-500/40 shadow-rose-950/60'
              : 'bg-amber-950/80 border-amber-500/80 text-amber-200 shadow-amber-950/40'
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center border font-black text-sm flex-shrink-0 ${
                radarAlert.isExceedingSpeed
                  ? 'bg-rose-500 text-white border-white animate-bounce'
                  : 'bg-amber-500 text-slate-950 border-amber-300'
              }`}
            >
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-black text-xs sm:text-sm text-white">
                  {language === 'ar' ? radarAlert.radar.name : radarAlert.radar.nameEn || radarAlert.radar.name}
                </span>
                <span className="px-1.5 py-0.5 rounded-md bg-slate-900 border border-slate-700 text-[10px] font-mono font-bold text-amber-400">
                  {radarAlert.radar.speedLimitKmh} {t.kmh}
                </span>
              </div>
              <div className="text-[11px] opacity-90 mt-0.5 flex items-center gap-1.5">
                <span>
                  {language === 'ar' ? 'المسافة المتبقية للرادار:' : 'Distance:'} <b>{radarAlert.distanceMeters} {t.meter}</b>
                </span>
                {radarAlert.isExceedingSpeed && (
                  <span className="font-bold text-rose-300">
                    ({language === 'ar' ? 'تجاوز للسرعة! خفف السرعة!' : 'Slow down!'})
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Speed Limit Road Sign Badge */}
          <div className="flex-shrink-0 w-11 h-11 rounded-full border-4 border-rose-600 bg-white flex flex-col items-center justify-center text-slate-950 shadow-md">
            <span className="text-[9px] font-bold leading-none -mb-0.5">MAX</span>
            <span className="text-sm font-black leading-none font-mono-numbers">{radarAlert.radar.speedLimitKmh}</span>
          </div>
        </div>
      )}

      {/* Speed Exceeded Subtle Visual Banner */}
      {isSpeedExceeded && (
        <div className="w-full mt-3 flex items-center justify-between gap-2 p-3 rounded-2xl bg-rose-950/80 border border-rose-500/60 text-rose-300 text-xs animate-pulse shadow-lg shadow-rose-950/40">
          <div className="flex items-center gap-2">
            <AlertOctagon className="w-4 h-4 flex-shrink-0 text-rose-400 fill-rose-500/30" />
            <span className="font-bold">
              {t.speedExceededAlert} ({currentSpeedKmh.toFixed(0)} &gt; {speedSettings?.speedLimitKmh} {t.kmh})
            </span>
          </div>
          {onOpenSettings && (
            <button
              onClick={onOpenSettings}
              className="text-[10px] underline text-rose-200 hover:text-white"
            >
              {t.settings}
            </button>
          )}
        </div>
      )}

      {/* Warning banner if GPS accuracy is poor */}
      {accuracyLevel === 'poor' && (
        <div className="w-full mt-3 flex items-center gap-2 p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/40 text-rose-300 text-xs animate-pulse">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          <span>{t.accWarningMsg}</span>
        </div>
      )}

      {/* Heading & Altitude sub bar */}
      <div className="w-full mt-4 pt-3 border-t border-slate-800/80 grid grid-cols-2 gap-3 text-xs text-slate-400">
        <div className="flex items-center justify-center gap-1.5 bg-slate-950/60 py-2 rounded-xl border border-slate-800/50">
          <Compass className="w-4 h-4 text-cyan-400" />
          <span>{t.heading}:</span>
          <span className="font-mono-numbers font-bold text-slate-200">
            {heading !== null ? `${heading.toFixed(0)}°` : '--'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setShowAltitudeModal(true)}
          className="flex items-center justify-center gap-1.5 bg-slate-950/60 hover:bg-indigo-950/30 py-2 px-2 rounded-xl border border-slate-800/50 hover:border-indigo-500/50 transition cursor-pointer text-start group"
          title={t.altitudeHelp}
        >
          <Mountain className="w-4 h-4 text-indigo-400 group-hover:scale-110 transition-transform flex-shrink-0" />
          <span className="truncate">{t.altitude}:</span>
          <span className="font-mono-numbers font-bold text-slate-200">
            {altitude !== null ? `${altitude.toFixed(0)} ${t.meter}` : '--'}
          </span>
          <Info className="w-3 h-3 text-slate-500 group-hover:text-indigo-400 flex-shrink-0" />
        </button>
      </div>

      {/* Altitude Explanation Dialog */}
      {showAltitudeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-in fade-in">
          <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-slate-700 p-6 shadow-2xl text-start space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5 text-indigo-400">
                <div className="w-9 h-9 rounded-2xl bg-indigo-500/20 flex items-center justify-center border border-indigo-500/40">
                  <Mountain className="w-5 h-5" />
                </div>
                <h3 className="text-base font-black text-white">{t.altitude} ({t.meter})</h3>
              </div>
              <button
                onClick={() => setShowAltitudeModal(false)}
                className="p-1.5 rounded-xl bg-slate-800 text-slate-400 hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
              <p className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 text-slate-200">
                {t.altitudeHelp}
              </p>
              <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800/80 space-y-2 text-xs text-slate-400">
                <div className="flex items-center justify-between">
                  <span>{language === 'ar' ? 'الارتفاع الحالي المقاس:' : 'Current Measured Height:'}</span>
                  <span className="font-mono font-black text-white text-sm">
                    {altitude !== null ? `${altitude.toFixed(1)} ${t.meter}` : '--'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>{language === 'ar' ? 'مصدر الإشارة:' : 'Signal Source:'}</span>
                  <span className="text-cyan-400 font-semibold">
                    {language === 'ar' ? 'أقمار الـ GPS الصناعية' : 'GPS Satellite Elevation'}
                  </span>
                </div>
              </div>
            </div>

            <button
              onClick={() => setShowAltitudeModal(false)}
              className="w-full py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs transition"
            >
              {t.close}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
