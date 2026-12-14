import React, { useState } from 'react';
import { useDeviceMotionGForce } from '../../hooks/useDeviceMotionGForce';
import { GPSPoint } from '../../types/telemetry';
import { Language, translations } from '../../services/i18n';
import {
  Activity,
  RotateCcw,
  SlidersHorizontal,
  Zap,
  Flame,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Sparkles,
  Maximize2,
  Minimize2,
  Smartphone,
  Radio,
} from 'lucide-react';

interface Props {
  currentPoint: GPSPoint | null;
  language: Language;
  isPaused?: boolean;
  className?: string;
}

export const GForceMeter: React.FC<Props> = ({
  currentPoint,
  language,
  isPaused = false,
  className = '',
}) => {
  const gData = useDeviceMotionGForce(currentPoint, isPaused);
  const [isExpanded, setIsExpanded] = useState<boolean>(true);
  const [showTareToast, setShowTareToast] = useState(false);
  const [showResetToast, setShowResetToast] = useState(false);

  const t = translations[language];
  const isRtl = language === 'ar';

  const {
    lateralG,
    longitudinalG,
    totalG,
    peakAccelG,
    peakBrakeG,
    peakLeftG,
    peakRightG,
    maxTotalG,
    sensorMode,
    isPermissionNeeded,
    trail,
    calibrateZero,
    resetPeaks,
    requestSensorPermission,
  } = gData;

  const handleTare = () => {
    calibrateZero();
    setShowTareToast(true);
    setTimeout(() => setShowTareToast(false), 2200);
  };

  const handleReset = () => {
    resetPeaks();
    setShowResetToast(true);
    setTimeout(() => setShowResetToast(false), 2200);
  };

  // Determine force state text & color
  let forceStateLabel = t.gForceCruising;
  let forceStateColor = 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30';

  if (longitudinalG > 0.45) {
    forceStateLabel = t.gForceHardAccel;
    forceStateColor = 'text-emerald-400 bg-emerald-500/20 border-emerald-500/40 animate-pulse';
  } else if (longitudinalG < -0.45) {
    forceStateLabel = t.gForceHardBraking;
    forceStateColor = 'text-rose-400 bg-rose-500/20 border-rose-500/40 animate-pulse';
  } else if (Math.abs(lateralG) > 0.45) {
    forceStateLabel = t.gForceHardTurn;
    forceStateColor = 'text-amber-400 bg-amber-500/20 border-amber-500/40 animate-pulse';
  } else if (totalG > 0.25) {
    forceStateLabel = language === 'ar' ? 'مناورة قيادة نشطة' : 'Active Dynamics';
    forceStateColor = 'text-blue-400 bg-blue-500/10 border-blue-500/30';
  }

  // Intensity color for Total G
  const getTotalColor = (g: number) => {
    if (g >= 0.8) return 'text-rose-400';
    if (g >= 0.45) return 'text-amber-400';
    if (g >= 0.2) return 'text-cyan-400';
    return 'text-slate-300';
  };

  // SVG Friction Circle Mapping:
  // Circle coordinate space: -100 to +100
  // Max scale: 1.5G = 84px radius (leaving 16px padding inside 200x200 viewport)
  const SVG_SIZE = 200;
  const CENTER = SVG_SIZE / 2;
  const SCALE_RADIUS_1_5G = 84;
  const G_PER_PIXEL = 1.5 / SCALE_RADIUS_1_5G;

  const clampScale = (g: number) => Math.max(-1.5, Math.min(1.5, g));

  // In SVG, positive Y is downwards.
  // In our vehicle coordinates:
  // positive longitudinalG = Accel (forward), should go UP (-y in SVG)
  // negative longitudinalG = Brake (rearward), should go DOWN (+y in SVG)
  // positive lateralG = Right, should go RIGHT (+x in SVG)
  // negative lateralG = Left, should go LEFT (-x in SVG)
  const dotX = CENTER + (clampScale(lateralG) / 1.5) * SCALE_RADIUS_1_5G;
  const dotY = CENTER - (clampScale(longitudinalG) / 1.5) * SCALE_RADIUS_1_5G;

  return (
    <div
      className={`rounded-3xl border border-[var(--hud-border-card,#1e293b)] bg-[var(--hud-bg-card,#0f172a)]/95 backdrop-blur-md shadow-2xl transition-all overflow-hidden ${className}`}
    >
      {/* Header Bar */}
      <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center border border-cyan-500/30 shadow-inner">
            <Activity className="w-4 h-4 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xs sm:text-sm font-black text-white tracking-wide">
                {t.gForceTitle}
              </h3>
              {/* Sensor Mode Badge */}
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[9px] font-bold border ${
                  sensorMode === 'hardware'
                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                    : 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30'
                }`}
                title={
                  sensorMode === 'hardware'
                    ? t.gForceHardwareSensor
                    : t.gForceGpsDerived
                }
              >
                {sensorMode === 'hardware' ? (
                  <>
                    <Smartphone className="w-2.5 h-2.5" />
                    <span>{language === 'ar' ? 'مستشعر الهاتف' : 'Sensor 60Hz'}</span>
                  </>
                ) : (
                  <>
                    <Radio className="w-2.5 h-2.5" />
                    <span>{language === 'ar' ? 'فيزياء GPS' : 'GPS Physics'}</span>
                  </>
                )}
              </span>
            </div>
            <p className="text-[10px] text-slate-400 hidden sm:block">
              {t.gForceSubtitle}
            </p>
          </div>
        </div>

        {/* Action Controls: Tare, Reset Peaks, Expand/Compact */}
        <div className="flex items-center gap-1.5">
          {/* iOS permission prompt button if required */}
          {isPermissionNeeded && (
            <button
              type="button"
              onClick={requestSensorPermission}
              className="px-2 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-black transition active:scale-95 shadow"
            >
              {t.gForceEnableSensor}
            </button>
          )}

          {/* Tare / Zero Calibration */}
          <button
            type="button"
            onClick={handleTare}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-300 text-[11px] font-bold transition active:scale-95 shadow"
            title={t.gForceZeroTare}
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden xs:inline">{t.gForceZeroTare}</span>
          </button>

          {/* Reset Peaks */}
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700/80 text-slate-300 text-[11px] font-bold transition active:scale-95 shadow"
            title={t.gForceResetPeaks}
          >
            <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden xs:inline">{t.gForceResetPeaks}</span>
          </button>

          {/* Expand/Collapse Toggle */}
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-white transition"
            aria-label="Toggle G-Force View"
          >
            {isExpanded ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Main Meter Body */}
      <div className="p-4 sm:p-5 space-y-4">
        {/* Dynamic Force State Tag & Peak Vector Indicator */}
        <div className="flex items-center justify-between gap-2">
          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold border transition-colors ${forceStateColor}`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{forceStateLabel}</span>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-400">{t.gForceTotal}:</span>
            <span
              className={`font-black font-mono-numbers text-base sm:text-lg ${getTotalColor(
                totalG
              )}`}
            >
              {totalG.toFixed(2)} G
            </span>
          </div>
        </div>

        {/* Center Grid: Friction Circle (G-G Diagram) + Linear Axis Bars */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
          {/* Friction Circle (G-G Diagram) */}
          <div className="md:col-span-6 flex flex-col items-center justify-center">
            <div className="relative w-[210px] h-[210px] sm:w-[230px] sm:h-[230px] flex items-center justify-center">
              {/* Axis directional overlay labels */}
              <span className="absolute top-1 text-[9px] font-black font-mono tracking-wider text-emerald-400 uppercase flex items-center gap-0.5">
                <ArrowUp className="w-2.5 h-2.5" /> {t.gForceAcceleration}
              </span>
              <span className="absolute bottom-1 text-[9px] font-black font-mono tracking-wider text-rose-400 uppercase flex items-center gap-0.5">
                <ArrowDown className="w-2.5 h-2.5" /> {t.gForceBraking}
              </span>
              <span className="absolute left-1 text-[9px] font-black font-mono tracking-wider text-amber-400 uppercase flex items-center gap-0.5">
                <ArrowLeft className="w-2.5 h-2.5" /> {isRtl ? 'يسار' : 'LEFT'}
              </span>
              <span className="absolute right-1 text-[9px] font-black font-mono tracking-wider text-amber-400 uppercase flex items-center gap-0.5">
                {isRtl ? 'يمين' : 'RIGHT'} <ArrowRight className="w-2.5 h-2.5" />
              </span>

              {/* The SVG Friction Circle Radar */}
              <svg
                viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
                className="w-full h-full select-none"
              >
                <defs>
                  {/* Radar Gradient */}
                  <radialGradient id="frictionBg" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#082f49" stopOpacity="0.4" />
                    <stop offset="60%" stopColor="#031525" stopOpacity="0.25" />
                    <stop offset="100%" stopColor="#020617" stopOpacity="0.9" />
                  </radialGradient>

                  {/* Dot Halo Gradient */}
                  <radialGradient id="dotGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#06b6d4" stopOpacity="1" />
                    <stop offset="60%" stopColor="#06b6d4" stopOpacity="0.5" />
                    <stop offset="100%" stopColor="#06b6d4" stopOpacity="0" />
                  </radialGradient>
                </defs>

                {/* Background Radar Disc */}
                <circle
                  cx={CENTER}
                  cy={CENTER}
                  r={SCALE_RADIUS_1_5G}
                  fill="url(#frictionBg)"
                  stroke="#334155"
                  strokeWidth="1.5"
                />

                {/* 1.0G Ring */}
                <circle
                  cx={CENTER}
                  cy={CENTER}
                  r={(1.0 / 1.5) * SCALE_RADIUS_1_5G}
                  fill="none"
                  stroke="#1e293b"
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                />

                {/* 0.5G Ring */}
                <circle
                  cx={CENTER}
                  cy={CENTER}
                  r={(0.5 / 1.5) * SCALE_RADIUS_1_5G}
                  fill="none"
                  stroke="#1e293b"
                  strokeWidth="1"
                />

                {/* Crosshairs */}
                <line
                  x1={CENTER - SCALE_RADIUS_1_5G}
                  y1={CENTER}
                  x2={CENTER + SCALE_RADIUS_1_5G}
                  y2={CENTER}
                  stroke="#334155"
                  strokeWidth="1"
                />
                <line
                  x1={CENTER}
                  y1={CENTER - SCALE_RADIUS_1_5G}
                  x2={CENTER}
                  y2={CENTER + SCALE_RADIUS_1_5G}
                  stroke="#334155"
                  strokeWidth="1"
                />

                {/* Ring G labels */}
                <text
                  x={CENTER + 3}
                  y={CENTER - (0.5 / 1.5) * SCALE_RADIUS_1_5G - 2}
                  fill="#64748b"
                  fontSize="7"
                  fontFamily="monospace"
                >
                  0.5G
                </text>
                <text
                  x={CENTER + 3}
                  y={CENTER - (1.0 / 1.5) * SCALE_RADIUS_1_5G - 2}
                  fill="#64748b"
                  fontSize="7"
                  fontFamily="monospace"
                >
                  1.0G
                </text>
                <text
                  x={CENTER + 3}
                  y={CENTER - SCALE_RADIUS_1_5G + 8}
                  fill="#94a3b8"
                  fontSize="7"
                  fontFamily="monospace"
                  fontWeight="bold"
                >
                  1.5G
                </text>

                {/* Fading Historical Trail (Friction Ellipse envelope) */}
                {trail.map((pt, index) => {
                  const tx = CENTER + (clampScale(pt.x) / 1.5) * SCALE_RADIUS_1_5G;
                  const ty = CENTER - (clampScale(pt.y) / 1.5) * SCALE_RADIUS_1_5G;
                  const opacity = ((index + 1) / trail.length) * 0.5;
                  const r = 2 + ((index + 1) / trail.length) * 2;
                  return (
                    <circle
                      key={pt.id}
                      cx={tx}
                      cy={ty}
                      r={r}
                      fill="#06b6d4"
                      fillOpacity={opacity}
                    />
                  );
                })}

                {/* Vector Line from center to active dot */}
                <line
                  x1={CENTER}
                  y1={CENTER}
                  x2={dotX}
                  y2={dotY}
                  stroke={
                    totalG > 0.75
                      ? '#f43f5e'
                      : totalG > 0.45
                      ? '#f59e0b'
                      : '#06b6d4'
                  }
                  strokeWidth="2"
                  strokeLinecap="round"
                  opacity={0.85}
                />

                {/* Center Zero Origin */}
                <circle cx={CENTER} cy={CENTER} r="3" fill="#64748b" />

                {/* Live Force Point Glow Halo */}
                <circle
                  cx={dotX}
                  cy={dotY}
                  r="14"
                  fill="url(#dotGlow)"
                  opacity={0.7}
                />

                {/* Live Force Dot */}
                <circle
                  cx={dotX}
                  cy={dotY}
                  r="6"
                  fill={
                    totalG > 0.75
                      ? '#f43f5e'
                      : totalG > 0.45
                      ? '#f59e0b'
                      : '#22d3ee'
                  }
                  stroke="#ffffff"
                  strokeWidth="2"
                  className="transition-all duration-75"
                />
              </svg>
            </div>
          </div>

          {/* Dynamic Linear Meters & Real-Time Readouts */}
          <div className="md:col-span-6 space-y-4">
            {/* Longitudinal Meter (Acceleration vs Braking) */}
            <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-bold flex items-center gap-1.5">
                  <ArrowUp className="w-3.5 h-3.5 text-emerald-400" />
                  {t.gForceLongitudinal}
                </span>
                <span className="font-mono font-black text-sm">
                  {longitudinalG >= 0 ? (
                    <span className="text-emerald-400">+{longitudinalG.toFixed(2)} G</span>
                  ) : (
                    <span className="text-rose-400">{longitudinalG.toFixed(2)} G</span>
                  )}
                </span>
              </div>

              {/* Bi-directional center-split bar for Long G */}
              <div className="relative h-4 bg-slate-950 rounded-full border border-slate-800 overflow-hidden flex">
                {/* Left side: Braking (Negative) */}
                <div className="w-1/2 h-full flex justify-end">
                  {longitudinalG < 0 && (
                    <div
                      className="h-full bg-gradient-to-l from-rose-500 to-rose-600 rounded-l-full transition-all duration-75"
                      style={{
                        width: `${Math.min(100, (Math.abs(longitudinalG) / 1.5) * 100)}%`,
                      }}
                    />
                  )}
                </div>

                {/* Center marker */}
                <div className="w-0.5 h-full bg-slate-400 z-10" />

                {/* Right side: Acceleration (Positive) */}
                <div className="w-1/2 h-full flex justify-start">
                  {longitudinalG > 0 && (
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-r-full transition-all duration-75"
                      style={{
                        width: `${Math.min(100, (longitudinalG / 1.5) * 100)}%`,
                      }}
                    />
                  )}
                </div>
              </div>

              <div className="flex justify-between text-[10px] font-mono text-slate-500">
                <span className="text-rose-400 flex items-center gap-0.5">
                  <ArrowDown className="w-2.5 h-2.5" /> {t.gForceBraking}
                </span>
                <span>0.0G</span>
                <span className="text-emerald-400 flex items-center gap-0.5">
                  <ArrowUp className="w-2.5 h-2.5" /> {t.gForceAcceleration}
                </span>
              </div>
            </div>

            {/* Lateral Meter (Left Turn vs Right Turn) */}
            <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-bold flex items-center gap-1.5">
                  <ArrowLeft className="w-3.5 h-3.5 text-amber-400" />
                  {t.gForceLateral}
                </span>
                <span className="font-mono font-black text-sm text-amber-400">
                  {lateralG >= 0 ? `+${lateralG.toFixed(2)} G` : `${lateralG.toFixed(2)} G`}
                </span>
              </div>

              {/* Bi-directional center-split bar for Lateral G */}
              <div className="relative h-4 bg-slate-950 rounded-full border border-slate-800 overflow-hidden flex">
                {/* Left side: Turn Left (Negative) */}
                <div className="w-1/2 h-full flex justify-end">
                  {lateralG < 0 && (
                    <div
                      className="h-full bg-gradient-to-l from-amber-500 to-orange-500 rounded-l-full transition-all duration-75"
                      style={{
                        width: `${Math.min(100, (Math.abs(lateralG) / 1.5) * 100)}%`,
                      }}
                    />
                  )}
                </div>

                {/* Center marker */}
                <div className="w-0.5 h-full bg-slate-400 z-10" />

                {/* Right side: Turn Right (Positive) */}
                <div className="w-1/2 h-full flex justify-start">
                  {lateralG > 0 && (
                    <div
                      className="h-full bg-gradient-to-r from-amber-500 to-yellow-400 rounded-r-full transition-all duration-75"
                      style={{
                        width: `${Math.min(100, (lateralG / 1.5) * 100)}%`,
                      }}
                    />
                  )}
                </div>
              </div>

              <div className="flex justify-between text-[10px] font-mono text-slate-500">
                <span className="text-amber-400 flex items-center gap-0.5">
                  <ArrowLeft className="w-2.5 h-2.5" /> {isRtl ? 'يسار' : 'Left'}
                </span>
                <span>0.0G</span>
                <span className="text-amber-400 flex items-center gap-0.5">
                  {isRtl ? 'يمين' : 'Right'} <ArrowRight className="w-2.5 h-2.5" />
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Peak Hold Dynamics Ticker (Expanded Mode) */}
        {isExpanded && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-800/80 animate-in fade-in">
            {/* Peak Accel */}
            <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800 flex flex-col items-center text-center">
              <span className="text-[10px] text-slate-400 flex items-center gap-1 font-semibold">
                <Flame className="w-3 h-3 text-emerald-400" />
                {t.gForcePeakAccel}
              </span>
              <span className="text-sm font-black font-mono-numbers text-emerald-400 mt-0.5">
                +{peakAccelG.toFixed(2)} G
              </span>
            </div>

            {/* Peak Brake */}
            <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800 flex flex-col items-center text-center">
              <span className="text-[10px] text-slate-400 flex items-center gap-1 font-semibold">
                <Zap className="w-3 h-3 text-rose-400" />
                {t.gForcePeakBrake}
              </span>
              <span className="text-sm font-black font-mono-numbers text-rose-400 mt-0.5">
                -{peakBrakeG.toFixed(2)} G
              </span>
            </div>

            {/* Peak Lateral Left */}
            <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800 flex flex-col items-center text-center">
              <span className="text-[10px] text-slate-400 flex items-center gap-1 font-semibold">
                <ArrowLeft className="w-3 h-3 text-amber-400" />
                {t.gForceCorneringLeft}
              </span>
              <span className="text-sm font-black font-mono-numbers text-amber-400 mt-0.5">
                {peakLeftG.toFixed(2)} G
              </span>
            </div>

            {/* Peak Lateral Right */}
            <div className="p-2.5 rounded-xl bg-slate-900/60 border border-slate-800 flex flex-col items-center text-center">
              <span className="text-[10px] text-slate-400 flex items-center gap-1 font-semibold">
                <ArrowRight className="w-3 h-3 text-amber-400" />
                {t.gForceCorneringRight}
              </span>
              <span className="text-sm font-black font-mono-numbers text-amber-400 mt-0.5">
                {peakRightG.toFixed(2)} G
              </span>
            </div>
          </div>
        )}

        {/* Informative Footer & Auto-Tare Hint */}
        <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1">
          <span>
            {language === 'ar'
              ? '💡 نصيحة: انقر "معايرة الصفر" بعد تثبيت الهاتف على حامل السيارة لتصحيح زاوية الميلان.'
              : '💡 Tip: Tap "Zero / Tare" once phone is mounted on car dashboard to offset tilt angle.'}
          </span>
          <span className="font-mono text-cyan-400/80 font-bold hidden sm:inline">
            Max Vector: {maxTotalG.toFixed(2)}G
          </span>
        </div>
      </div>

      {/* Tare Toast Notification */}
      {showTareToast && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-4 py-2 rounded-2xl bg-cyan-500 text-slate-950 font-black text-xs shadow-2xl animate-in fade-in slide-in-from-bottom-2 z-30">
          ✓ {t.gForceCalibratedToast}
        </div>
      )}

      {/* Reset Peaks Toast Notification */}
      {showResetToast && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 px-4 py-2 rounded-2xl bg-amber-500 text-slate-950 font-black text-xs shadow-2xl animate-in fade-in slide-in-from-bottom-2 z-30">
          ✓ {t.gForcePeaksResetToast}
        </div>
      )}
    </div>
  );
};
