import React, { useState } from 'react';
import { Trip } from '../../types/telemetry';
import { Language, translations } from '../../services/i18n';
import {
  formatDuration,
  formatTime,
  formatDate,
  isZeroValueTrip,
  getZeroValueTrips,
  getTripLocalDateKey,
} from '../../services/analytics';
import { exportTripToCSV, exportTripToJSON } from '../../services/exportService';
import { TripExportModal } from '../export/TripExportModal';
import { DateTimeVerificationModal } from '../verification/DateTimeVerificationModal';
import {
  Calendar,
  Clock,
  Navigation,
  Gauge,
  Activity,
  Trash2,
  FileSpreadsheet,
  FileCode,
  Download,
  ChevronRight,
  ChevronLeft,
  Filter,
  Sparkles,
  Search,
  AlertOctagon,
  ShieldCheck,
  CheckCircle2,
  Play,
  Scissors,
} from 'lucide-react';

interface Props {
  trips: Trip[];
  language: Language;
  onSelectTrip: (trip: Trip) => void;
  onDeleteTrip: (tripId: string) => void;
  onDeleteAllTrips: () => void;
  onDeleteZeroValueTrips?: (tripIds: string[]) => void;
  onLoadDemoData: () => void;
  initialDateFilter?: string;
  onResumeTrip?: () => void;
  onShowToast?: (msg: string) => void;
}

export type FilterPeriod = 'all' | 'today' | 'yesterday' | '7days' | '30days' | 'custom' | 'zero_value';

export const TripHistory: React.FC<Props> = ({
  trips,
  language,
  onSelectTrip,
  onDeleteTrip,
  onDeleteAllTrips,
  onDeleteZeroValueTrips,
  onLoadDemoData,
  initialDateFilter,
  onResumeTrip,
  onShowToast,
}) => {
  const [filterPeriod, setFilterPeriod] = useState<FilterPeriod>(
    initialDateFilter ? 'custom' : 'all'
  );
  const [customStart, setCustomStart] = useState<string>(initialDateFilter || '');
  const [customEnd, setCustomEnd] = useState<string>(initialDateFilter || '');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showDeleteAllConfirm, setShowDeleteAllConfirm] = useState(false);
  const [showCleanZeroModal, setShowCleanZeroModal] = useState(false);
  const [showVerificationModal, setShowVerificationModal] = useState(false);
  const [exportingTrip, setExportingTrip] = useState<Trip | null>(null);

  React.useEffect(() => {
    if (initialDateFilter) {
      setCustomStart(initialDateFilter);
      setCustomEnd(initialDateFilter);
      setFilterPeriod('custom');
    }
  }, [initialDateFilter]);

  const t = translations[language];
  const isRtl = language === 'ar';

  const zeroValueTrips = getZeroValueTrips(trips);

  // Filter logic with timezone resiliency (both local and UTC)
  const now = new Date();
  const todayKey = getTripLocalDateKey(now.getTime());
  const todayUtcKey = now.toISOString().slice(0, 10);
  const yesterdayKey = getTripLocalDateKey(now.getTime() - 86400000);
  const yesterdayUtcKey = new Date(now.getTime() - 86400000).toISOString().slice(0, 10);

  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yesterdayStart = todayStart - 86400000;
  const sevenDaysAgo = todayStart - 7 * 86400000;
  const thirtyDaysAgo = todayStart - 30 * 86400000;

  const filteredTrips = trips.filter((trip) => {
    // Search query matches trip name, date, distance, or keywords
    if (searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase().trim();
      const tripDateKey = getTripLocalDateKey(trip.startTime);
      const tripDateFormatted = formatDate(trip.startTime, isRtl).toLowerCase();
      const tripDistStr = trip.statistics.totalDistanceKm.toString();
      const isDistanceMatch =
        (q === '12' && trip.statistics.totalDistanceKm >= 11 && trip.statistics.totalDistanceKm <= 13) ||
        tripDistStr.includes(q);
      const isDemoMatch =
        (trip.isDemo && (q.includes('demo') || q.includes('تجريب') || q.includes('محاكاة'))) ||
        (!trip.isDemo && (q.includes('real') || q.includes('حقيق') || q.includes('فعل')));

      const isMatch =
        trip.name.toLowerCase().includes(q) ||
        tripDateKey.includes(q) ||
        tripDateFormatted.includes(q) ||
        isDistanceMatch ||
        isDemoMatch;

      if (!isMatch) return false;
    }

    // Period filter
    if (filterPeriod === 'zero_value') {
      return isZeroValueTrip(trip);
    }
    if (filterPeriod === 'today') {
      const tripDateKey = getTripLocalDateKey(trip.startTime);
      const tripUtcKey = new Date(trip.startTime).toISOString().slice(0, 10);
      const isRecent24h = Math.abs(now.getTime() - trip.startTime) <= 24 * 3600 * 1000;
      return (
        tripDateKey === todayKey ||
        tripUtcKey === todayUtcKey ||
        trip.startTime >= todayStart ||
        isRecent24h
      );
    }
    if (filterPeriod === 'yesterday') {
      const tripDateKey = getTripLocalDateKey(trip.startTime);
      const tripUtcKey = new Date(trip.startTime).toISOString().slice(0, 10);
      const isPast24to48h =
        now.getTime() - trip.startTime > 20 * 3600 * 1000 &&
        now.getTime() - trip.startTime <= 48 * 3600 * 1000;
      return (
        tripDateKey === yesterdayKey ||
        tripUtcKey === yesterdayUtcKey ||
        (trip.startTime >= yesterdayStart && trip.startTime < todayStart) ||
        isPast24to48h
      );
    }
    if (filterPeriod === '7days') {
      return trip.startTime >= sevenDaysAgo;
    }
    if (filterPeriod === '30days') {
      return trip.startTime >= thirtyDaysAgo;
    }
    if (filterPeriod === 'custom') {
      const tripDateKey = getTripLocalDateKey(trip.startTime);
      if (customStart && customEnd && customStart === customEnd) {
        return tripDateKey === customStart;
      }
      const startMs = customStart ? new Date(customStart + 'T00:00:00').getTime() : 0;
      const endMs = customEnd ? new Date(customEnd + 'T23:59:59.999').getTime() : Infinity;
      return trip.startTime >= startMs && trip.startTime <= endMs;
    }
    return true;
  });

  return (
    <div className="space-y-4 pb-16 animate-in fade-in">
      {/* Top Controls: Filter Pills & Search */}
      <div className="bg-slate-900 border border-slate-800 p-4 rounded-3xl space-y-3 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-cyan-400" />
            <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">{t.filter}</span>
          </div>

          <div className="flex items-center gap-2">
            {/* Date & Time Verification Tool Button */}
            <button
              onClick={() => setShowVerificationModal(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-950/80 border border-cyan-500/50 text-cyan-300 hover:bg-cyan-900/70 text-xs font-bold transition active:scale-95 shadow-sm"
              title={t.verifyDateTimeDesc}
            >
              <Search className="w-3.5 h-3.5 text-cyan-400" />
              <span>{t.verifyDateTime}</span>
            </button>

            {zeroValueTrips.length > 0 && onDeleteZeroValueTrips && (
              <button
                onClick={() => setShowCleanZeroModal(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-950/60 border border-amber-600/50 text-amber-300 hover:bg-amber-900/60 text-xs font-semibold transition active:scale-95 shadow-sm"
                title={t.cleanZeroValueTrips}
              >
                <AlertOctagon className="w-3.5 h-3.5 text-amber-400" />
                <span>{t.cleanZeroValueTrips}</span>
                <span className="px-1.5 py-0.2 rounded-full bg-amber-500/20 text-amber-200 text-[10px] font-mono">
                  {zeroValueTrips.length}
                </span>
              </button>
            )}

            <button
              onClick={onLoadDemoData}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-950/70 border border-cyan-800 text-cyan-300 hover:bg-cyan-900/60 text-xs font-semibold transition active:scale-95"
            >
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              <span>{t.loadDemoData}</span>
            </button>

            {trips.length > 0 && (
              <button
                onClick={() => setShowDeleteAllConfirm(true)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-950/40 border border-rose-900/40 text-rose-400 hover:bg-rose-900/60 text-xs font-semibold transition active:scale-95"
                title={t.deleteAllTrips}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t.deleteAllTrips}</span>
              </button>
            )}
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
          {[
            { id: 'all', label: t.filterAll },
            { id: 'today', label: t.filterToday },
            { id: 'yesterday', label: t.filterYesterday },
            { id: '7days', label: t.filter7Days },
            { id: '30days', label: t.filter30Days },
            ...(zeroValueTrips.length > 0
              ? [{ id: 'zero_value', label: `${t.zeroValueBadge} (${zeroValueTrips.length})` }]
              : []),
            { id: 'custom', label: t.filterCustom },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setFilterPeriod(item.id as FilterPeriod)}
              className={`px-3 py-1.5 rounded-xl transition ${
                filterPeriod === item.id
                  ? item.id === 'zero_value'
                    ? 'bg-amber-600 text-slate-950 font-black shadow-md'
                    : 'bg-cyan-600 text-white shadow-md'
                  : 'bg-slate-950/60 text-slate-400 hover:text-white border border-slate-800'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Custom date range picker if 'custom' is active */}
        {filterPeriod === 'custom' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-slate-800/80 text-xs">
            <div>
              <label className="text-slate-400 block mb-1">{t.startDate}</label>
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-slate-200"
              />
            </div>
            <div>
              <label className="text-slate-400 block mb-1">{t.endDate}</label>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-slate-200"
              />
            </div>
          </div>
        )}

        {/* Active Filter Notice if filtered */}
        {(filterPeriod !== 'all' || searchQuery.trim() !== '') && (
          <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-2xl bg-cyan-950/40 border border-cyan-800/40 text-xs">
            <span className="text-cyan-300 font-medium">
              {language === 'ar'
                ? `تصفية نشطة: عرض ${filteredTrips.length} من إجمالي ${trips.length} رحلة`
                : `Active filter: showing ${filteredTrips.length} of ${trips.length} total trips`}
            </span>
            <button
              type="button"
              onClick={() => {
                setFilterPeriod('all');
                setSearchQuery('');
                setCustomStart('');
                setCustomEnd('');
              }}
              className="px-2.5 py-1 rounded-xl bg-cyan-800/60 hover:bg-cyan-700 text-white text-[11px] font-bold transition"
            >
              {language === 'ar' ? 'عرض كل الرحلات' : 'Show All Trips'}
            </button>
          </div>
        )}

        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 absolute top-2.5 right-3 text-slate-500 rtl:right-3 ltr:left-3 ltr:right-auto" />
          <input
            type="text"
            placeholder={
              language === 'ar'
                ? 'ابحث باسم الرحلة، التاريخ (مثال: 2026-09-28 أو سبتمبر)، المسافة (مثال: 12)...'
                : 'Search by trip name, date (e.g. 2026-09-28), distance (e.g. 12)...'
            }
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-slate-950/80 border border-slate-800 rounded-2xl py-2 px-9 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500"
          />
        </div>
      </div>

      {/* Trips List */}
      {filteredTrips.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-10 text-center rounded-3xl bg-slate-900 border border-slate-800 space-y-3">
          <Navigation className="w-12 h-12 text-slate-700 stroke-[1.5]" />
          <p className="text-slate-300 text-sm font-semibold">
            {trips.length > 0
              ? language === 'ar'
                ? 'لا توجد رحلات تطابق هذا الفلتر أو البحث الحالي.'
                : 'No trips match this filter or search query.'
              : t.noTripsFound}
          </p>
          {trips.length > 0 ? (
            <button
              onClick={() => {
                setFilterPeriod('all');
                setSearchQuery('');
                setCustomStart('');
                setCustomEnd('');
              }}
              className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition shadow-lg shadow-cyan-950/50"
            >
              {language === 'ar' ? `عرض كافة الرحلات (${trips.length})` : `Show All Trips (${trips.length})`}
            </button>
          ) : (
            <button
              onClick={onLoadDemoData}
              className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition shadow-lg shadow-cyan-950/50"
            >
              {t.loadDemoData}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTrips.map((trip) => {
            const stats = trip.statistics;
            return (
              <div
                key={trip.id}
                onClick={() => onSelectTrip(trip)}
                className="group relative bg-slate-900 border border-slate-800 hover:border-cyan-500/50 rounded-3xl p-4 sm:p-5 shadow-lg transition-all duration-200 hover:shadow-cyan-950/30 cursor-pointer space-y-3"
              >
                {/* Trip Header */}
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-white group-hover:text-cyan-400 transition">
                        {trip.name}
                      </h3>
                      {trip.status === 'recording' && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[10px] font-bold flex items-center gap-1 animate-pulse">
                          <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                          <span>{language === 'ar' ? 'جارية الآن' : 'Recording'}</span>
                        </span>
                      )}
                      {trip.isDemo ? (
                        <span className="px-2 py-0.5 rounded-full bg-cyan-950/80 text-cyan-300 border border-cyan-800 text-[10px] font-medium">
                          {language === 'ar' ? 'محاكاة واقعية' : 'Realistic Demo'}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-950/80 text-emerald-300 border border-emerald-800 text-[10px] font-medium">
                          {language === 'ar' ? 'رحلة فعلية' : 'Real Trip'}
                        </span>
                      )}
                      {isZeroValueTrip(trip) && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-bold flex items-center gap-1">
                          <AlertOctagon className="w-2.5 h-2.5" />
                          <span>{t.zeroValueBadge}</span>
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-1">
                      <span className="flex items-center gap-1 bg-slate-950/60 px-2 py-0.5 rounded-lg border border-slate-800 text-slate-300 font-mono-numbers">
                        <Calendar className="w-3.5 h-3.5 text-cyan-400" />
                        {formatDate(trip.startTime, isRtl)}
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1 font-mono-numbers">
                        <Clock className="w-3.5 h-3.5 text-cyan-400" />
                        {formatTime(trip.startTime)} - {trip.endTime ? formatTime(trip.endTime) : '...'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    {(trip.status === 'recording' || trip.status === 'paused') && onResumeTrip && (
                      <button
                        onClick={onResumeTrip}
                        title={language === 'ar' ? 'استئناف تسجيل هذه الرحلة' : 'Resume Trip Recording'}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-md transition active:scale-95"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>{language === 'ar' ? 'استئناف' : 'Resume'}</span>
                      </button>
                    )}
                    {/* Calibrate & Fix Button */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectTrip(trip);
                      }}
                      title={language === 'ar' ? 'معايرة وإصلاح موعد ومدة الرحلة' : 'Calibrate & Fix Trip Time'}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 text-xs font-bold transition active:scale-95"
                    >
                      <Scissors className="w-3.5 h-3.5" />
                      <span>{language === 'ar' ? 'معايرة وإصلاح' : 'Calibrate'}</span>
                    </button>

                    <button
                      onClick={() => setExportingTrip(trip)}
                      title={t.exportTripModalTitle}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-cyan-950/60 text-cyan-300 hover:bg-cyan-900/60 border border-cyan-800/60 text-xs font-bold transition active:scale-95"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{language === 'ar' ? 'تصدير' : 'Export'}</span>
                    </button>
                    <button
                      onClick={() => {
                        exportTripToCSV(trip, { includeSummaryHeader: true });
                        if (onShowToast) onShowToast(t.exportSuccessToast);
                      }}
                      title={t.exportCsv}
                      className="p-1.5 rounded-xl bg-slate-950 text-slate-400 hover:text-emerald-400 border border-slate-800 transition active:scale-95"
                    >
                      <FileSpreadsheet className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => {
                        exportTripToJSON(trip, { prettify: true });
                        if (onShowToast) onShowToast(t.exportSuccessToast);
                      }}
                      title={t.exportJson}
                      className="p-1.5 rounded-xl bg-slate-950 text-slate-400 hover:text-cyan-400 border border-slate-800 transition active:scale-95"
                    >
                      <FileCode className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onDeleteTrip(trip.id)}
                      title={t.deleteTrip}
                      className="p-1.5 rounded-xl bg-slate-950 text-slate-400 hover:text-rose-400 border border-slate-800 transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Key Metrics Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs pt-1">
                  <div className="bg-slate-950/70 p-2.5 rounded-2xl border border-slate-800/80">
                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                      <Navigation className="w-3 h-3 text-cyan-400" />
                      {t.distance}
                    </span>
                    <div className="text-sm sm:text-base font-black text-white font-mono-numbers mt-0.5">
                      {stats.totalDistanceKm} <span className="text-[10px] font-normal text-cyan-400">{t.km}</span>
                    </div>
                  </div>

                  <div className="bg-slate-950/70 p-2.5 rounded-2xl border border-slate-800/80">
                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3 text-indigo-400" />
                      {t.duration}
                    </span>
                    <div className="text-xs sm:text-sm font-bold text-slate-200 font-mono-numbers mt-0.5 truncate">
                      {formatDuration(stats.durationSeconds, isRtl)}
                    </div>
                  </div>

                  <div className="bg-slate-950/70 p-2.5 rounded-2xl border border-slate-800/80">
                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                      <Gauge className="w-3 h-3 text-rose-400" />
                      {t.maxSpeed}
                    </span>
                    <div className="text-sm sm:text-base font-black text-rose-400 font-mono-numbers mt-0.5">
                      {stats.maxSpeedKmh} <span className="text-[10px] font-normal">{t.kmh}</span>
                    </div>
                  </div>

                  <div className="bg-slate-950/70 p-2.5 rounded-2xl border border-slate-800/80">
                    <span className="text-[10px] text-slate-400 flex items-center gap-1">
                      <Activity className="w-3 h-3 text-emerald-400" />
                      {t.avgSpeed}
                    </span>
                    <div className="text-sm sm:text-base font-black text-emerald-400 font-mono-numbers mt-0.5">
                      {stats.avgOverallSpeedKmh} <span className="text-[10px] font-normal">{t.kmh}</span>
                    </div>
                  </div>
                </div>

                {/* Footer preview button */}
                <div className="flex items-center justify-between pt-2 border-t border-slate-800/60 text-xs text-slate-400">
                  <span className="text-[11px] font-mono">
                    {stats.pointsCount} {t.pointsRecorded} • ±{stats.avgAccuracyM}m
                  </span>
                  <span className="text-cyan-400 font-bold flex items-center gap-1 text-[11px] group-hover:translate-x-1 rtl:group-hover:-translate-x-1 transition-transform">
                    <span>{t.viewDetails}</span>
                    {isRtl ? <ChevronLeft className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Clean Zero-Value Trips Confirmation Modal */}
      {showCleanZeroModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-slate-700 p-6 shadow-2xl">
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <AlertOctagon className="w-5 h-5 text-amber-400" />
              {t.cleanZeroValueTrips} ({zeroValueTrips.length})
            </h3>
            <p className="mt-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
              {t.cleanZeroValueTripsConfirm}
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                onClick={() => setShowCleanZeroModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:bg-slate-800 transition"
              >
                {t.cancel}
              </button>
              <button
                onClick={() => {
                  if (onDeleteZeroValueTrips) {
                    onDeleteZeroValueTrips(zeroValueTrips.map((zt) => zt.id));
                  }
                  setShowCleanZeroModal(false);
                }}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-slate-950 text-xs font-black shadow-lg shadow-amber-950/50 transition"
              >
                {language === 'ar' ? `حذف ${zeroValueTrips.length} رحلة` : `Purge ${zeroValueTrips.length} Trips`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete All Modal */}
      {showDeleteAllConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in">
          <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-slate-700 p-6 shadow-2xl">
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <Trash2 className="w-5 h-5 text-rose-400" />
              {t.deleteAllTrips}
            </h3>
            <p className="mt-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
              {t.deleteAllTripsConfirm}
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                onClick={() => setShowDeleteAllConfirm(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 hover:bg-slate-800 transition"
              >
                {t.cancel}
              </button>
              <button
                onClick={() => {
                  onDeleteAllTrips();
                  setShowDeleteAllConfirm(false);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-lg shadow-rose-950/50 transition"
              >
                {t.deleteAllTrips}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Date & Time Telemetry Verification Modal */}
      {showVerificationModal && (
        <DateTimeVerificationModal
          trips={trips}
          language={language}
          onClose={() => setShowVerificationModal(false)}
          onSelectTrip={(tr) => {
            setShowVerificationModal(false);
            onSelectTrip(tr);
          }}
        />
      )}

      {/* Individual Trip Export Modal */}
      {exportingTrip && (
        <TripExportModal
          trip={exportingTrip}
          language={language}
          onClose={() => setExportingTrip(null)}
          onSuccess={(msg) => onShowToast && onShowToast(msg)}
        />
      )}
    </div>
  );
};
