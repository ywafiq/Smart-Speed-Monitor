import React, { useState } from 'react';
import { Trip, GPSPoint, SpeedInterval } from '../../types/telemetry';
import { Language, translations } from '../../services/i18n';
import { TripMap } from '../map/TripMap';
import { SpeedTimelineChart } from '../analytics/SpeedTimelineChart';
import { IntervalSpeedAnalysis } from '../analytics/IntervalSpeedAnalysis';
import {
  formatDuration,
  formatTime,
  formatDate,
  isZeroValueTrip,
  detectTripStops,
  calibrateAndTrimTrip,
  calculateTripStatistics,
  TripCalibrationResult,
} from '../../services/analytics';
import {
  exportTripToCSV,
  exportTripToJSON,
  exportTripFullReportHTML,
} from '../../services/exportService';
import { TripExportModal } from '../export/TripExportModal';
import {
  ArrowLeft,
  ArrowRight,
  Download,
  Trash2,
  Calendar,
  Clock,
  Navigation,
  Gauge,
  Activity,
  PauseCircle,
  FileSpreadsheet,
  FileCode,
  Printer,
  Sliders,
  MapPin,
  Compass,
  AlertOctagon,
  Scissors,
  CheckCircle2,
  RotateCcw,
} from 'lucide-react';

interface Props {
  trip: Trip;
  language: Language;
  onBack: () => void;
  onDeleteTrip: (tripId: string) => void;
  onUpdateTrip?: (updatedTrip: Trip) => void;
  onShowToast?: (msg: string) => void;
}

export const TripDetailsView: React.FC<Props> = ({
  trip,
  language,
  onBack,
  onDeleteTrip,
  onUpdateTrip,
  onShowToast,
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'analysis' | 'map'>('overview');
  const [selectedInterval, setSelectedInterval] = useState<SpeedInterval | null>(null);
  const [hoveredPoint, setHoveredPoint] = useState<GPSPoint | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showCalibrateModal, setShowCalibrateModal] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);

  const t = translations[language];
  const stats = trip.statistics;
  const isRtl = language === 'ar';

  const calibResult: TripCalibrationResult = calibrateAndTrimTrip(trip);
  const [calibrationMode, setCalibrationMode] = useState<'auto' | 'manual'>('auto');
  const [manualMinutes, setManualMinutes] = useState<number>(() => {
    if (calibResult.wasModified) {
      return Math.max(1, Math.round(calibResult.calibratedDurationSeconds / 60));
    }
    return Math.max(1, Math.round((trip.statistics.durationSeconds || 1800) / 60));
  });

  const handleApplyCalibration = () => {
    if (!onUpdateTrip) return;

    if (calibrationMode === 'auto') {
      onUpdateTrip(calibResult.calibratedTrip);
      setShowCalibrateModal(false);
    } else {
      const newDurationSec = Math.max(60, manualMinutes * 60);
      const newEndTime = trip.startTime + newDurationSec * 1000;
      const filteredPoints = trip.points.filter((p) => p.timestamp <= newEndTime);
      const finalPoints = (filteredPoints.length >= 2 ? filteredPoints : trip.points).map((p) => ({ ...p }));
      const recomputedStats = calculateTripStatistics(finalPoints);
      recomputedStats.durationSeconds = newDurationSec;
      if (newDurationSec > 0) {
        recomputedStats.avgOverallSpeedKmh = Number(
          (recomputedStats.totalDistanceKm / (newDurationSec / 3600)).toFixed(1)
        );
      }
      recomputedStats.stoppedDurationSeconds = Math.min(
        recomputedStats.stoppedDurationSeconds,
        Math.max(0, newDurationSec - recomputedStats.movingDurationSeconds)
      );
      const updated: Trip = {
        ...trip,
        endTime: newEndTime,
        points: finalPoints,
        statistics: recomputedStats,
        status: 'completed',
      };
      onUpdateTrip(updated);
      setShowCalibrateModal(false);
    }
  };

  const firstPt = trip.points.length > 0 ? trip.points[0] : null;
  const lastPt = trip.points.length > 0 ? trip.points[trip.points.length - 1] : null;

  return (
    <div className="space-y-5 pb-12 animate-in fade-in">
      {/* Top Navigation & Actions Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/90 border border-slate-800 p-4 rounded-3xl backdrop-blur-md">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-sm font-bold text-slate-300 hover:text-cyan-400 transition bg-slate-800/80 px-3.5 py-2 rounded-2xl"
        >
          {isRtl ? <ArrowRight className="w-4 h-4" /> : <ArrowLeft className="w-4 h-4" />}
          <span>{t.tripHistory}</span>
        </button>

        <div className="flex items-center gap-2">
          {/* Calibrate / Trim Idle Time Button - Always prominently visible */}
          <button
            onClick={() => setShowCalibrateModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-lg shadow-amber-950/50 transition active:scale-95"
            title={language === 'ar' ? 'معايرة وإصلاح موعد نهاية الرحلة' : 'Calibrate & Fix Trip End Time'}
          >
            <Scissors className="w-3.5 h-3.5" />
            <span>{language === 'ar' ? 'معايرة وإصلاح الآن' : 'Calibrate & Fix'}</span>
          </button>

          {/* Export Button & Quick Dropdown */}
          <div className="flex items-center gap-1.5 bg-slate-950/80 p-1 rounded-2xl border border-slate-800">
            <button
              onClick={() => setShowExportModal(true)}
              title={t.exportTripModalTitle}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-cyan-600 hover:bg-cyan-500 shadow-md shadow-cyan-950/50 transition active:scale-95"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{language === 'ar' ? 'تصدير البيانات' : 'Export'}</span>
            </button>
            <button
              onClick={() => {
                exportTripToCSV(trip, { includeSummaryHeader: true });
                if (onShowToast) onShowToast(t.exportSuccessToast);
              }}
              title={t.exportCsv}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-emerald-400 hover:bg-emerald-950/50 transition active:scale-95"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span className="hidden md:inline">CSV</span>
            </button>
            <button
              onClick={() => {
                exportTripToJSON(trip, { prettify: true });
                if (onShowToast) onShowToast(t.exportSuccessToast);
              }}
              title={t.exportJson}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-cyan-400 hover:bg-cyan-950/50 transition active:scale-95"
            >
              <FileCode className="w-3.5 h-3.5" />
              <span className="hidden md:inline">JSON</span>
            </button>
            <button
              onClick={() => exportTripFullReportHTML(trip, isRtl)}
              title={t.exportReport}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-indigo-400 hover:bg-indigo-950/50 transition active:scale-95"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{language === 'ar' ? 'تقرير' : 'Report'}</span>
            </button>
          </div>

          {/* Delete Button */}
          <button
            onClick={() => setShowDeleteModal(true)}
            className="p-2 rounded-2xl bg-rose-950/40 text-rose-400 border border-rose-900/50 hover:bg-rose-900/60 transition active:scale-95"
            title={t.deleteTrip}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Trip Title & Metadata Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-white">{trip.name}</h2>
            <div className="flex items-center gap-3 text-xs text-slate-400 mt-1">
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-cyan-400" />
                {formatDate(trip.startTime)}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-cyan-400" />
                {formatTime(trip.startTime)} - {trip.endTime ? formatTime(trip.endTime) : '...'}
              </span>
              {trip.isDemo && (
                <span className="px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-300 text-[10px] border border-cyan-800 font-bold">
                  {language === 'ar' ? 'بيانات تجريبية' : 'Demo Run'}
                </span>
              )}
              {isZeroValueTrip(trip) && (
                <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-bold flex items-center gap-1">
                  <AlertOctagon className="w-3 h-3" />
                  <span>{t.zeroValueBadge}</span>
                </span>
              )}
            </div>
          </div>

          {/* View Tab Selector */}
          <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-2xl border border-slate-800 text-xs font-bold">
            <button
              onClick={() => setActiveTab('overview')}
              className={`px-3 py-1.5 rounded-xl transition ${
                activeTab === 'overview'
                  ? 'bg-cyan-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {language === 'ar' ? 'نظرة عامة' : 'Overview'}
            </button>
            <button
              onClick={() => setActiveTab('analysis')}
              className={`px-3 py-1.5 rounded-xl transition ${
                activeTab === 'analysis'
                  ? 'bg-cyan-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {t.speedAnalysis}
            </button>
            <button
              onClick={() => setActiveTab('map')}
              className={`px-3 py-1.5 rounded-xl transition ${
                activeTab === 'map'
                  ? 'bg-cyan-600 text-white shadow-md'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {t.mapMode}
            </button>
          </div>
        </div>

        {/* Dedicated Trip Timing Calibration Card - Always Available */}
        <div
          className={`mt-4 p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xl ${
            calibResult.wasModified
              ? 'bg-gradient-to-r from-amber-950/70 via-slate-900 to-amber-950/60 border-amber-500/50 text-amber-200'
              : 'bg-slate-900/90 border-slate-800 text-slate-300'
          }`}
        >
          <div className="flex items-center gap-3">
            <span
              className={`w-10 h-10 rounded-2xl flex items-center justify-center border flex-shrink-0 ${
                calibResult.wasModified
                  ? 'bg-amber-500/20 text-amber-400 border-amber-500/40 animate-pulse'
                  : 'bg-amber-500/10 text-amber-400 border-amber-500/30'
              }`}
            >
              <Scissors className="w-5 h-5" />
            </span>
            <div>
              <span className="text-xs sm:text-sm font-black text-white block">
                {calibResult.wasModified
                  ? (language === 'ar'
                      ? 'تم رصد ساعات توقف زائدة بعد وصول المركبة لوجهتها'
                      : 'Excess idle hours detected after vehicle arrival')
                  : (language === 'ar'
                      ? 'أداة معايرة وتعديل موعد نهاية ومدة الرحلة'
                      : 'Trip Duration & End Time Calibration Tool')}
              </span>
              <span className="text-[11px] text-slate-400 block mt-0.5">
                {calibResult.wasModified
                  ? (language === 'ar'
                      ? `توقفت حركة السيارة فعلياً الساعة ${formatTime(calibResult.actualArrivalTimestamp)}، وظل التطبيق يعمل حتى ${formatTime(calibResult.originalEndTimestamp)} (+${(calibResult.trimmedSeconds / 3600).toFixed(1)} ساعة زائدة).`
                      : `Vehicle stopped moving at ${formatTime(calibResult.actualArrivalTimestamp)}, while trip ended at ${formatTime(calibResult.originalEndTimestamp)} (+${(calibResult.trimmedSeconds / 3600).toFixed(1)}h idle tail).`)
                  : (language === 'ar'
                      ? 'يمكنك معايرة وقت نهاية الرحلة أو تعديل مدتها واقتطاع ساعات التوقف الزائدة وإعادة احتساب متوسط السرعة في أي وقت.'
                      : 'You can adjust or trim trip end time, fix excessive idle hours, and recalculate true average speed at any time.')}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowCalibrateModal(true)}
            className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-lg shadow-amber-950/50 transition active:scale-95 flex-shrink-0 flex items-center justify-center gap-1.5"
          >
            <Scissors className="w-3.5 h-3.5" />
            <span>{language === 'ar' ? 'معايرة وإصلاح الآن' : 'Calibrate & Fix Now'}</span>
          </button>
        </div>

        {/* Zero-Value Warning & One-Click Delete Banner */}
        {isZeroValueTrip(trip) && (
          <div className="mt-4 p-3.5 rounded-2xl bg-amber-950/40 border border-amber-500/50 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5">
              <AlertOctagon className="w-5 h-5 text-amber-400 flex-shrink-0" />
              <div>
                <span className="font-bold text-amber-300 block">{t.zeroValueBadge}</span>
                <span className="text-[11px] text-amber-200/80">{t.zeroValueHelp}</span>
              </div>
            </div>
            <button
              onClick={() => setShowDeleteModal(true)}
              className="px-3 py-1.5 rounded-xl bg-amber-500 text-slate-950 hover:bg-amber-400 font-black text-xs transition active:scale-95 flex items-center gap-1.5 shadow-md"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t.deleteTrip}</span>
            </button>
          </div>
        )}

        {/* Start / End Location coordinates bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4 text-xs">
          <div className="flex items-center gap-2.5 bg-slate-950/60 p-3 rounded-2xl border border-slate-800">
            <div className="w-7 h-7 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
              <MapPin className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] text-slate-400">{language === 'ar' ? 'موقع البداية' : 'Start Location'}</div>
              <div className="font-mono text-slate-200 text-xs">
                {firstPt ? `${firstPt.latitude.toFixed(5)}, ${firstPt.longitude.toFixed(5)}` : '--'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 bg-slate-950/60 p-3 rounded-2xl border border-slate-800">
            <div className="w-7 h-7 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center font-bold">
              <MapPin className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] text-slate-400">{language === 'ar' ? 'موقع النهاية' : 'End Location'}</div>
              <div className="font-mono text-slate-200 text-xs">
                {lastPt ? `${lastPt.latitude.toFixed(5)}, ${lastPt.longitude.toFixed(5)}` : '--'}
              </div>
            </div>
          </div>
        </div>

        {/* 6 Key Telemetry Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-4">
          {/* Distance */}
          <div className="bg-slate-950/80 p-3 rounded-2xl border border-slate-800">
            <span className="text-[10px] text-slate-400 flex items-center gap-1">
              <Navigation className="w-3.5 h-3.5 text-cyan-400" />
              {t.distance}
            </span>
            <div className="text-xl font-black text-cyan-400 font-mono-numbers mt-1">
              {stats.totalDistanceKm} <span className="text-xs font-normal">{t.km}</span>
            </div>
          </div>

          {/* Duration */}
          <div className="bg-slate-950/80 p-3 rounded-2xl border border-slate-800">
            <span className="text-[10px] text-slate-400 flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-indigo-400" />
              {t.duration}
            </span>
            <div className="text-base font-bold text-slate-200 font-mono-numbers mt-1 truncate">
              {formatDuration(stats.durationSeconds, isRtl)}
            </div>
          </div>

          {/* Max Speed */}
          <div className="bg-slate-950/80 p-3 rounded-2xl border border-slate-800">
            <span className="text-[10px] text-slate-400 flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-rose-400" />
              {t.maxSpeed}
            </span>
            <div className="text-xl font-black text-rose-400 font-mono-numbers mt-1">
              {stats.maxSpeedKmh} <span className="text-xs font-normal">{t.kmh}</span>
            </div>
          </div>

          {/* Avg Moving Speed */}
          <div className="bg-slate-950/80 p-3 rounded-2xl border border-slate-800">
            <span className="text-[10px] text-slate-400 flex items-center gap-1">
              <Activity className="w-3.5 h-3.5 text-emerald-400" />
              {t.avgMovingSpeed}
            </span>
            <div className="text-xl font-black text-emerald-400 font-mono-numbers mt-1">
              {stats.avgMovingSpeedKmh} <span className="text-xs font-normal">{t.kmh}</span>
            </div>
          </div>

          {/* Overall Avg Speed */}
          <div className="bg-slate-950/80 p-3 rounded-2xl border border-slate-800">
            <span className="text-[10px] text-slate-400 flex items-center gap-1">
              <Activity className="w-3.5 h-3.5 text-slate-400" />
              {t.avgSpeed}
            </span>
            <div className="text-xl font-bold text-slate-300 font-mono-numbers mt-1">
              {stats.avgOverallSpeedKmh} <span className="text-xs font-normal">{t.kmh}</span>
            </div>
          </div>

          {/* Stops Count */}
          <div className="bg-slate-950/80 p-3 rounded-2xl border border-slate-800">
            <span className="text-[10px] text-slate-400 flex items-center gap-1">
              <PauseCircle className="w-3.5 h-3.5 text-amber-400" />
              {t.stops}
            </span>
            <div className="text-xl font-black text-amber-400 font-mono-numbers mt-1">
              {stats.stopsCount}
            </div>
          </div>
        </div>

        {/* Detailed Stops Breakdown List */}
        {(() => {
          const stopsList = stats.stops && stats.stops.length > 0 ? stats.stops : detectTripStops(trip.points);
          if (stopsList.length === 0) return null;

          return (
            <div className="mt-4 p-4 rounded-3xl bg-slate-950/70 border border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-amber-300 flex items-center gap-2">
                  <PauseCircle className="w-4 h-4 text-amber-400" />
                  <span>
                    {language === 'ar'
                      ? `سجل محطات التوقف الفعلية (${stopsList.length})`
                      : `Recorded Stops Log (${stopsList.length})`}
                  </span>
                </span>
                <span className="text-[11px] text-slate-400 font-mono-numbers">
                  {language === 'ar'
                    ? `إجمالي وقت التوقف: ${formatDuration(stats.stoppedDurationSeconds, isRtl)}`
                    : `Total Stopped: ${formatDuration(stats.stoppedDurationSeconds, isRtl)}`}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 pt-1">
                {stopsList.map((stop, sIdx) => (
                  <div
                    key={stop.id}
                    onClick={() => {
                      const associatedPt = trip.points[stop.pointIndex] || trip.points[0];
                      setHoveredPoint(associatedPt);
                    }}
                    className="flex items-center justify-between p-2.5 rounded-2xl bg-slate-900/90 border border-slate-800 hover:border-amber-500/50 cursor-pointer transition text-xs group"
                    title={language === 'ar' ? 'انقر لتحديد موقع هذا التوقف على الخريطة' : 'Click to inspect stop on map'}
                  >
                    <div className="flex items-center gap-2">
                      <span className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-400 font-black flex items-center justify-center text-[11px] border border-amber-500/30 group-hover:bg-amber-500 group-hover:text-slate-950 transition">
                        {sIdx + 1}
                      </span>
                      <div>
                        <div className="font-bold text-slate-200">
                          {language === 'ar' ? `توقف رقم ${sIdx + 1}` : `Stop #${sIdx + 1}`}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {formatTime(stop.startTime)} - {formatTime(stop.endTime)}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono font-black text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-lg border border-amber-500/20">
                      {formatDuration(stop.durationSeconds, isRtl)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}
      </div>

      {/* Interactive Map */}
      <div className="space-y-2">
        <div className="flex items-center justify-between px-1">
          <h3 className="text-sm font-bold text-slate-300 flex items-center gap-2">
            <Navigation className="w-4 h-4 text-cyan-400" />
            <span>{t.mapMode}</span>
          </h3>
          <span className="text-[11px] text-slate-400">
            {t.tapPointToInspect}
          </span>
        </div>

        <TripMap
          points={trip.points}
          activePoint={hoveredPoint}
          selectedInterval={selectedInterval}
          language={language}
          className={activeTab === 'map' ? 'h-[500px] w-full' : 'h-80 sm:h-96 w-full'}
        />
      </div>

      {/* Speed Timeline Chart */}
      {activeTab !== 'map' && (
        <SpeedTimelineChart
          points={trip.points}
          language={language}
          onPointHover={setHoveredPoint}
          selectedRange={
            selectedInterval
              ? [selectedInterval.startTime, selectedInterval.endTime]
              : null
          }
        />
      )}

      {/* Interval Speed Analysis Section */}
      {(activeTab === 'analysis' || activeTab === 'overview') && (
        <IntervalSpeedAnalysis
          points={trip.points}
          language={language}
          onIntervalChange={setSelectedInterval}
        />
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-slate-700 p-6 shadow-2xl">
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <Trash2 className="w-5 h-5 text-rose-400" />
              {t.deleteTrip}
            </h3>
            <p className="mt-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
              {t.deleteTripConfirm}
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                onClick={() => setShowDeleteModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:bg-slate-800 transition"
              >
                {t.cancel}
              </button>
              <button
                onClick={() => {
                  onDeleteTrip(trip.id);
                  setShowDeleteModal(false);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-lg shadow-rose-950/50 transition"
              >
                {t.deleteTrip}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Calibration Confirmation Modal */}
      {showCalibrateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-in fade-in">
          <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-slate-700 p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center border border-amber-500/40 flex-shrink-0">
                <Scissors className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-white">
                  {language === 'ar' ? 'معايرة وإصلاح موعد نهاية الرحلة' : 'Calibrate & Fix Trip End Time'}
                </h3>
                <p className="text-[11px] text-slate-400">
                  {language === 'ar'
                    ? 'اقتطاع ساعات التوقف والنسيان وإعادة احتساب مدة ومتوسط سرعة القيادة'
                    : 'Trim forgotten idle hours and recalculate true speed'}
                </p>
              </div>
            </div>

            {/* Mode Switcher Tabs */}
            <div className="flex rounded-xl bg-slate-950 p-1 border border-slate-800 text-xs font-bold">
              <button
                type="button"
                onClick={() => setCalibrationMode('auto')}
                className={`flex-1 py-1.5 rounded-lg transition ${
                  calibrationMode === 'auto'
                    ? 'bg-amber-500 text-slate-950 font-black shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {language === 'ar' ? 'معايرة تلقائية ذكية' : 'Smart Auto Detect'}
              </button>
              <button
                type="button"
                onClick={() => setCalibrationMode('manual')}
                className={`flex-1 py-1.5 rounded-lg transition ${
                  calibrationMode === 'manual'
                    ? 'bg-amber-500 text-slate-950 font-black shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {language === 'ar' ? 'تحديد المدة يدوياً' : 'Manual Duration'}
              </button>
            </div>

            {calibrationMode === 'auto' ? (
              <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-2.5 text-xs">
                <div className="flex justify-between py-1 border-b border-slate-800/80">
                  <span className="text-slate-400">{language === 'ar' ? 'بداية انطلاق الرحلة:' : 'Trip Started:'}</span>
                  <span className="font-mono font-bold text-white">{formatTime(trip.startTime)}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-800/80">
                  <span className="text-slate-400">{language === 'ar' ? 'موعد التوقف الفعلي للمركبة:' : 'Actual Arrival Time:'}</span>
                  <span className="font-mono font-bold text-emerald-400">{formatTime(calibResult.actualArrivalTimestamp)}</span>
                </div>
                <div className="flex justify-between py-1 border-b border-slate-800/80">
                  <span className="text-slate-400">{language === 'ar' ? 'الوقت المسجل سابقاً:' : 'Previously Recorded End:'}</span>
                  <span className="font-mono text-rose-400 line-through">{formatTime(calibResult.originalEndTimestamp)}</span>
                </div>
                {calibResult.trimmedSeconds > 0 && (
                  <div className="flex justify-between py-1 border-b border-slate-800/80">
                    <span className="text-slate-400">{language === 'ar' ? 'ساعات التوقف المقتطعة:' : 'Trimmed Idle Tail:'}</span>
                    <span className="font-mono font-black text-amber-400">
                      -{(calibResult.trimmedSeconds / 3600).toFixed(1)} {language === 'ar' ? 'ساعة' : 'hours'} ({formatDuration(calibResult.trimmedSeconds, isRtl)})
                    </span>
                  </div>
                )}
                <div className="flex justify-between py-1 border-b border-slate-800/80">
                  <span className="text-slate-400">{language === 'ar' ? 'مدة الرحلة الفعلية المصححة:' : 'Calibrated Duration:'}</span>
                  <span className="font-mono font-black text-cyan-300">
                    {formatDuration(calibResult.calibratedDurationSeconds, isRtl)}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-400">{language === 'ar' ? 'متوسط السرعة الكلية بعد التصحيح:' : 'Calibrated Overall Avg Speed:'}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-slate-500 line-through text-[11px]">{trip.statistics.avgOverallSpeedKmh} كم/س</span>
                    <span className="font-mono font-black text-emerald-400">
                      {calibResult.calibratedTrip.statistics.avgOverallSpeedKmh} كم/س
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-3 text-xs">
                <div>
                  <label className="text-slate-300 font-bold block mb-1.5">
                    {language === 'ar' ? 'حدد مدة الرحلة الفعلية بالدقائق:' : 'Set Actual Trip Duration (Minutes):'}
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={1440}
                      value={manualMinutes}
                      onChange={(e) => setManualMinutes(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl py-2 px-3 text-sm font-mono font-black text-white focus:outline-none focus:border-amber-400"
                    />
                    <span className="text-xs text-slate-400 font-bold flex-shrink-0">
                      {language === 'ar' ? 'دقيقة' : 'minutes'}
                    </span>
                  </div>
                </div>

                {/* Quick minute buttons */}
                <div className="flex flex-wrap gap-1.5">
                  {[15, 20, 30, 45, 60, 90].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setManualMinutes(mins)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition ${
                        manualMinutes === mins
                          ? 'bg-amber-500 text-slate-950 border-amber-400 font-black'
                          : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      {mins} {language === 'ar' ? 'د' : 'm'}
                    </button>
                  ))}
                </div>

                <div className="pt-2 border-t border-slate-800/80 space-y-1.5 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-slate-400">{language === 'ar' ? 'وقت النهاية الناتج:' : 'Resulting End Time:'}</span>
                    <span className="font-mono font-bold text-emerald-400">
                      {formatTime(trip.startTime + manualMinutes * 60 * 1000)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-400">{language === 'ar' ? 'متوسط السرعة المحسوب:' : 'Estimated Avg Speed:'}</span>
                    <span className="font-mono font-bold text-cyan-300">
                      {((trip.statistics.totalDistanceKm / (manualMinutes / 60))).toFixed(1)} كم/س
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowCalibrateModal(false)}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:bg-slate-800 transition"
              >
                {t.cancel}
              </button>
              <button
                type="button"
                onClick={handleApplyCalibration}
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-lg shadow-amber-950/60 transition active:scale-95 flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{language === 'ar' ? 'تأكيد وحفظ المعايرة' : 'Confirm & Save'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Trip Export Modal */}
      {showExportModal && (
        <TripExportModal
          trip={trip}
          language={language}
          onClose={() => setShowExportModal(false)}
          onSuccess={(msg) => onShowToast && onShowToast(msg)}
        />
      )}
    </div>
  );
};
