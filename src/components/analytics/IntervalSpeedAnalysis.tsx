import React, { useState, useEffect } from 'react';
import { GPSPoint, SpeedInterval } from '../../types/telemetry';
import { Language, translations } from '../../services/i18n';
import { calculateIntervalStatistics, formatTime } from '../../services/analytics';
import { Sliders, Clock, Gauge, Navigation, PauseCircle, Zap, RefreshCw } from 'lucide-react';

interface Props {
  points: GPSPoint[];
  language: Language;
  onIntervalChange: (interval: SpeedInterval | null) => void;
}

export const IntervalSpeedAnalysis: React.FC<Props> = ({
  points,
  language,
  onIntervalChange,
}) => {
  const t = translations[language];

  if (points.length < 2) {
    return (
      <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 text-slate-400 text-xs text-center">
        {language === 'ar' ? 'يلزم توفر نقطتين على الأقل لإجراء تحليل السرعة للفترات' : 'At least 2 points are needed for interval speed analysis'}
      </div>
    );
  }

  const minTimestamp = points[0].timestamp;
  const maxTimestamp = points[points.length - 1].timestamp;

  const [startIndex, setStartIndex] = useState<number>(0);
  const [endIndex, setEndIndex] = useState<number>(points.length - 1);
  const [intervalStats, setIntervalStats] = useState<SpeedInterval | null>(null);

  useEffect(() => {
    setEndIndex(points.length - 1);
  }, [points.length]);

  useEffect(() => {
    if (startIndex >= endIndex) return;
    const pStart = points[startIndex];
    const pEnd = points[endIndex];
    if (!pStart || !pEnd) return;

    const stats = calculateIntervalStatistics(points, pStart.timestamp, pEnd.timestamp);
    setIntervalStats(stats);
    onIntervalChange(stats);
  }, [startIndex, endIndex, points]);

  const handleReset = () => {
    setStartIndex(0);
    setEndIndex(points.length - 1);
  };

  const setPreset = (type: 'firstHalf' | 'secondHalf' | 'peak') => {
    if (points.length < 4) return;
    if (type === 'firstHalf') {
      setStartIndex(0);
      setEndIndex(Math.floor(points.length / 2));
    } else if (type === 'secondHalf') {
      setStartIndex(Math.floor(points.length / 2));
      setEndIndex(points.length - 1);
    } else if (type === 'peak') {
      // Find peak point index
      let peakIdx = 0;
      let maxSpd = 0;
      points.forEach((p, idx) => {
        if (p.speedKmh > maxSpd) {
          maxSpd = p.speedKmh;
          peakIdx = idx;
        }
      });
      const start = Math.max(0, peakIdx - 20);
      const end = Math.min(points.length - 1, peakIdx + 20);
      setStartIndex(start);
      setEndIndex(end);
    }
  };

  const startTimeStr = points[startIndex] ? formatTime(points[startIndex].timestamp) : '--:--:--';
  const endTimeStr = points[endIndex] ? formatTime(points[endIndex].timestamp) : '--:--:--';

  return (
    <div className="rounded-3xl bg-slate-900 border border-slate-800 p-5 shadow-xl space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sliders className="w-5 h-5 text-cyan-400" />
          <h3 className="text-base font-bold text-white">{t.speedAnalysis}</h3>
        </div>
        <button
          onClick={handleReset}
          className="flex items-center gap-1 text-xs text-slate-400 hover:text-cyan-400 bg-slate-800/80 px-2.5 py-1 rounded-xl transition"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{t.resetInterval}</span>
        </button>
      </div>

      {/* Preset Chips */}
      <div className="flex flex-wrap gap-2 text-xs">
        <button
          onClick={() => setPreset('peak')}
          className="px-3 py-1 rounded-xl bg-cyan-950/60 border border-cyan-800/60 text-cyan-300 hover:bg-cyan-900/60 transition flex items-center gap-1 font-semibold"
        >
          <Zap className="w-3.5 h-3.5 text-yellow-400" />
          {language === 'ar' ? 'فترة السرعة القصوى' : 'Peak Speed Segment'}
        </button>
        <button
          onClick={() => setPreset('firstHalf')}
          className="px-3 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
        >
          {language === 'ar' ? 'النصف الأول من الرحلة' : 'First Half'}
        </button>
        <button
          onClick={() => setPreset('secondHalf')}
          className="px-3 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
        >
          {language === 'ar' ? 'النصف الثاني من الرحلة' : 'Second Half'}
        </button>
      </div>

      {/* Time Interval Selector Sliders */}
      <div className="bg-slate-950/70 p-4 rounded-2xl border border-slate-800 space-y-3">
        <div className="flex items-center justify-between text-xs font-mono-numbers">
          <div className="flex items-center gap-1.5 text-emerald-400 font-bold">
            <Clock className="w-4 h-4" />
            <span>{t.intervalStart}: {startTimeStr}</span>
          </div>
          <div className="flex items-center gap-1.5 text-rose-400 font-bold">
            <Clock className="w-4 h-4" />
            <span>{t.intervalEnd}: {endTimeStr}</span>
          </div>
        </div>

        {/* Start point slider */}
        <div className="space-y-1">
          <div className="flex justify-between text-[11px] text-slate-400">
            <span>{language === 'ar' ? 'ضبط نقطة البداية' : 'Start Point'}</span>
            <span className="font-mono">{startIndex + 1} / {points.length}</span>
          </div>
          <input
            type="range"
            min={0}
            max={Math.max(0, endIndex - 1)}
            value={startIndex}
            onChange={(e) => setStartIndex(Number(e.target.value))}
            className="w-full accent-emerald-500 cursor-pointer"
          />
        </div>

        {/* End point slider */}
        <div className="space-y-1">
          <div className="flex justify-between text-[11px] text-slate-400">
            <span>{language === 'ar' ? 'ضبط نقطة النهاية' : 'End Point'}</span>
            <span className="font-mono">{endIndex + 1} / {points.length}</span>
          </div>
          <input
            type="range"
            min={Math.min(points.length - 1, startIndex + 1)}
            max={points.length - 1}
            value={endIndex}
            onChange={(e) => setEndIndex(Number(e.target.value))}
            className="w-full accent-rose-500 cursor-pointer"
          />
        </div>
      </div>

      {/* Statistics for Selected Interval */}
      {intervalStats && (
        <div className="space-y-2 pt-2">
          <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
            {t.intervalStats}
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
            {/* Max Speed */}
            <div className="bg-slate-950 p-3 rounded-2xl border border-slate-800">
              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                <Gauge className="w-3.5 h-3.5 text-rose-400" />
                {t.maxSpeed}
              </span>
              <div className="text-lg font-black text-rose-400 font-mono-numbers mt-1">
                {intervalStats.maxSpeedKmh} <span className="text-[10px] font-normal">{t.kmh}</span>
              </div>
            </div>

            {/* Min Speed */}
            <div className="bg-slate-950 p-3 rounded-2xl border border-slate-800">
              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                <Gauge className="w-3.5 h-3.5 text-cyan-400" />
                {t.minSpeed}
              </span>
              <div className="text-lg font-black text-slate-200 font-mono-numbers mt-1">
                {intervalStats.minSpeedKmh} <span className="text-[10px] font-normal">{t.kmh}</span>
              </div>
            </div>

            {/* Avg Speed */}
            <div className="bg-slate-950 p-3 rounded-2xl border border-slate-800">
              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                <Gauge className="w-3.5 h-3.5 text-emerald-400" />
                {t.avgSpeed}
              </span>
              <div className="text-lg font-black text-emerald-400 font-mono-numbers mt-1">
                {intervalStats.avgSpeedKmh} <span className="text-[10px] font-normal">{t.kmh}</span>
              </div>
            </div>

            {/* Avg Moving Speed */}
            <div className="bg-slate-950 p-3 rounded-2xl border border-slate-800">
              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                <Gauge className="w-3.5 h-3.5 text-cyan-400" />
                {t.avgMovingSpeed}
              </span>
              <div className="text-lg font-black text-cyan-400 font-mono-numbers mt-1">
                {intervalStats.avgMovingSpeedKmh} <span className="text-[10px] font-normal">{t.kmh}</span>
              </div>
            </div>

            {/* Segment Distance */}
            <div className="bg-slate-950 p-3 rounded-2xl border border-slate-800">
              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                <Navigation className="w-3.5 h-3.5 text-indigo-400" />
                {t.segmentDistance}
              </span>
              <div className="text-lg font-black text-indigo-400 font-mono-numbers mt-1">
                {intervalStats.distanceKm} <span className="text-[10px] font-normal">{t.km}</span>
              </div>
            </div>

            {/* Stops Count */}
            <div className="bg-slate-950 p-3 rounded-2xl border border-slate-800">
              <span className="text-[10px] text-slate-400 flex items-center gap-1">
                <PauseCircle className="w-3.5 h-3.5 text-amber-400" />
                {t.segmentStops}
              </span>
              <div className="text-lg font-black text-amber-400 font-mono-numbers mt-1">
                {intervalStats.stopsCount}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
