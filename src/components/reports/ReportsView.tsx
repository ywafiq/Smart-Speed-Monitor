import React, { useState } from 'react';
import { Trip, DailyReport } from '../../types/telemetry';
import { Language, translations } from '../../services/i18n';
import { generateDailyReports, formatDuration } from '../../services/analytics';
import { exportDailyReportsSummaryCSV } from '../../services/exportService';
import {
  FileText,
  Calendar,
  Navigation,
  Clock,
  Gauge,
  Activity,
  PauseCircle,
  Download,
  BarChart3,
  Layers,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  MapPin,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

interface Props {
  trips: Trip[];
  language: Language;
  onSelectTrip?: (trip: Trip) => void;
  onNavigateToHistory?: (dateFilter?: string) => void;
}

export const ReportsView: React.FC<Props> = ({
  trips,
  language,
  onSelectTrip,
  onNavigateToHistory,
}) => {
  const [reportRange, setReportRange] = useState<'all' | '7days' | '30days' | 'custom'>('all');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [expandedDate, setExpandedDate] = useState<string | null>(null);

  const t = translations[language];
  const isRtl = language === 'ar';

  const allDailyReports = generateDailyReports(trips);

  // Filter daily reports
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const sevenDaysAgoStr = new Date(todayStart - 7 * 86400000).toISOString().split('T')[0];
  const thirtyDaysAgoStr = new Date(todayStart - 30 * 86400000).toISOString().split('T')[0];

  const filteredReports = allDailyReports.filter((r) => {
    if (reportRange === '7days') return r.dateString >= sevenDaysAgoStr;
    if (reportRange === '30days') return r.dateString >= thirtyDaysAgoStr;
    if (reportRange === 'custom') {
      if (customStart && r.dateString < customStart) return false;
      if (customEnd && r.dateString > customEnd) return false;
    }
    return true;
  });

  // Aggregate totals across the filtered reports
  const totalTripsCount = filteredReports.reduce((sum, r) => sum + r.totalTrips, 0);
  const totalDistanceKm = Number(filteredReports.reduce((sum, r) => sum + r.totalDistanceKm, 0).toFixed(2));
  const totalDurationSec = filteredReports.reduce((sum, r) => sum + r.totalDurationSeconds, 0);
  const highestSpeedOverall = filteredReports.reduce((max, r) => Math.max(max, r.maxSpeedKmh), 0);
  const totalStopsOverall = filteredReports.reduce((sum, r) => sum + r.stopsCount, 0);
  const overallAvgSpeed = totalDurationSec > 0 ? Number(((totalDistanceKm / (totalDurationSec / 3600))).toFixed(1)) : 0;

  // Chart data
  const chartData = [...filteredReports].reverse().map((r) => ({
    date: r.dateString.slice(5), // MM-DD
    distance: r.totalDistanceKm,
    trips: r.totalTrips,
    maxSpeed: r.maxSpeedKmh,
  }));

  return (
    <div className="space-y-5 pb-16 animate-in fade-in">
      {/* Header and Controls */}
      <div className="bg-slate-900 border border-slate-800 p-5 rounded-3xl shadow-xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FileText className="w-5 h-5 text-cyan-400" />
            <h2 className="text-lg font-black text-white">{t.dailyReports}</h2>
          </div>

          <button
            onClick={() => exportDailyReportsSummaryCSV(filteredReports)}
            disabled={filteredReports.length === 0}
            className="flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-bold shadow-lg shadow-emerald-950/40 transition active:scale-95"
          >
            <Download className="w-4 h-4" />
            <span>{language === 'ar' ? 'تصدير ملخص التقرير (CSV)' : 'Export Summary (CSV)'}</span>
          </button>
        </div>

        {/* Period Filter Tabs */}
        <div className="flex flex-wrap gap-2 text-xs font-bold">
          <button
            onClick={() => setReportRange('all')}
            className={`px-3.5 py-1.5 rounded-xl transition ${
              reportRange === 'all'
                ? 'bg-cyan-600 text-white shadow-md'
                : 'bg-slate-950/60 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            {t.allTime}
          </button>
          <button
            onClick={() => setReportRange('7days')}
            className={`px-3.5 py-1.5 rounded-xl transition ${
              reportRange === '7days'
                ? 'bg-cyan-600 text-white shadow-md'
                : 'bg-slate-950/60 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            {t.filter7Days}
          </button>
          <button
            onClick={() => setReportRange('30days')}
            className={`px-3.5 py-1.5 rounded-xl transition ${
              reportRange === '30days'
                ? 'bg-cyan-600 text-white shadow-md'
                : 'bg-slate-950/60 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            {t.filter30Days}
          </button>
          <button
            onClick={() => setReportRange('custom')}
            className={`px-3.5 py-1.5 rounded-xl transition ${
              reportRange === 'custom'
                ? 'bg-cyan-600 text-white shadow-md'
                : 'bg-slate-950/60 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            {t.filterCustom}
          </button>
        </div>

        {/* Custom date range picker if custom active */}
        {reportRange === 'custom' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-800/80 text-xs">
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
      </div>

      {/* Aggregate Overview Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-slate-900 border border-slate-800 p-4 rounded-3xl shadow-xl">
          <span className="text-[10px] text-slate-400 flex items-center gap-1">
            <Layers className="w-3.5 h-3.5 text-cyan-400" />
            {t.totalTripsCount}
          </span>
          <div className="text-2xl font-black text-cyan-400 font-mono-numbers mt-1">
            {totalTripsCount}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-3xl shadow-xl">
          <span className="text-[10px] text-slate-400 flex items-center gap-1">
            <Navigation className="w-3.5 h-3.5 text-emerald-400" />
            {t.totalDistanceDriven}
          </span>
          <div className="text-2xl font-black text-emerald-400 font-mono-numbers mt-1">
            {totalDistanceKm} <span className="text-xs font-normal">{t.km}</span>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-3xl shadow-xl">
          <span className="text-[10px] text-slate-400 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-indigo-400" />
            {t.totalDrivingTime}
          </span>
          <div className="text-base font-bold text-slate-200 font-mono-numbers mt-1 truncate">
            {formatDuration(totalDurationSec, isRtl)}
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-3xl shadow-xl">
          <span className="text-[10px] text-slate-400 flex items-center gap-1">
            <Gauge className="w-3.5 h-3.5 text-rose-400" />
            {t.highestSpeedRecorded}
          </span>
          <div className="text-2xl font-black text-rose-400 font-mono-numbers mt-1">
            {highestSpeedOverall} <span className="text-xs font-normal">{t.kmh}</span>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-3xl shadow-xl">
          <span className="text-[10px] text-slate-400 flex items-center gap-1">
            <Activity className="w-3.5 h-3.5 text-sky-400" />
            {t.avgSpeed}
          </span>
          <div className="text-2xl font-black text-sky-400 font-mono-numbers mt-1">
            {overallAvgSpeed} <span className="text-xs font-normal">{t.kmh}</span>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-4 rounded-3xl shadow-xl">
          <span className="text-[10px] text-slate-400 flex items-center gap-1">
            <PauseCircle className="w-3.5 h-3.5 text-amber-400" />
            {t.stops}
          </span>
          <div className="text-2xl font-black text-amber-400 font-mono-numbers mt-1">
            {totalStopsOverall}
          </div>
        </div>
      </div>

      {/* Daily Distance Bar Chart */}
      {chartData.length > 0 && (
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-3xl shadow-xl space-y-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-bold text-white">
              {language === 'ar' ? 'المسافة المقطوعة يومياً (كم)' : 'Daily Distance Travelled (km)'}
            </h3>
          </div>
          <div className="h-60 w-full dir-ltr">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis dataKey="date" stroke="#64748b" fontSize={10} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={10} tickLine={false} unit=" km" />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="bg-slate-900 border border-cyan-500/50 rounded-xl p-2.5 shadow-xl text-xs space-y-1">
                          <div className="font-bold text-white font-mono">{data.date}</div>
                          <div className="text-cyan-400 font-bold">
                            {data.distance} {t.km} ({data.trips} {t.totalTripsCount})
                          </div>
                          <div className="text-rose-400">
                            {t.maxSpeed}: {data.maxSpeed} {t.kmh}
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Bar dataKey="distance" fill="#06b6d4" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Daily Reports Breakdown Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-xl">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-bold text-white">
            {language === 'ar' ? 'تفصيل التقارير اليومية' : 'Daily Breakdown Table'}
          </h3>
          <span className="text-xs text-slate-400 font-mono">
            {filteredReports.length} {language === 'ar' ? 'أيام' : 'days'}
          </span>
        </div>

        {filteredReports.length === 0 ? (
          <div className="p-8 text-center text-slate-500 text-xs">
            {t.noTripsFound}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-right rtl:text-right ltr:text-left">
              <thead className="bg-slate-950 text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-3 px-4 font-bold">{language === 'ar' ? 'التاريخ' : 'Date'}</th>
                  <th className="py-3 px-4 font-bold">{t.totalTripsCount}</th>
                  <th className="py-3 px-4 font-bold">{t.distance}</th>
                  <th className="py-3 px-4 font-bold">{t.duration}</th>
                  <th className="py-3 px-4 font-bold">{t.maxSpeed}</th>
                  <th className="py-3 px-4 font-bold">{t.avgSpeed}</th>
                  <th className="py-3 px-4 font-bold">{t.stops}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 font-mono-numbers">
                {filteredReports.map((r) => (
                  <React.Fragment key={r.dateString}>
                    <tr
                      onClick={() => setExpandedDate(expandedDate === r.dateString ? null : r.dateString)}
                      className={`hover:bg-slate-800/60 cursor-pointer transition ${
                        expandedDate === r.dateString ? 'bg-cyan-950/30 border-b border-cyan-800/40' : ''
                      }`}
                    >
                      <td className="py-3 px-4 font-bold text-white flex items-center gap-2">
                        {expandedDate === r.dateString ? (
                          <ChevronUp className="w-3.5 h-3.5 text-cyan-400 flex-shrink-0" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
                        )}
                        <span>{r.dateString}</span>
                      </td>
                      <td className="py-3 px-4 text-slate-300">
                        <span className="px-2 py-0.5 rounded-full bg-slate-800 text-cyan-300 text-xs font-bold">
                          {r.totalTrips}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-cyan-400 font-bold">{r.totalDistanceKm} {t.km}</td>
                      <td className="py-3 px-4 text-slate-300">{formatDuration(r.totalDurationSeconds, isRtl)}</td>
                      <td className="py-3 px-4 text-rose-400 font-bold">{r.maxSpeedKmh} {t.kmh}</td>
                      <td className="py-3 px-4 text-emerald-400">{r.avgSpeedKmh} {t.kmh}</td>
                      <td className="py-3 px-4 text-amber-400">{r.stopsCount}</td>
                    </tr>

                    {expandedDate === r.dateString && (
                      <tr className="bg-slate-950/80">
                        <td colSpan={7} className="p-4 border-b border-slate-800">
                          <div className="space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-bold text-cyan-300 flex items-center gap-1.5">
                                <Calendar className="w-3.5 h-3.5" />
                                <span>{t.tripsOnDate}: {r.dateString}</span>
                                <span className="text-slate-400 font-normal">({r.trips.length} {t.totalTripsCount})</span>
                              </span>

                              {onNavigateToHistory && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onNavigateToHistory(r.dateString);
                                  }}
                                  className="flex items-center gap-1 px-3 py-1 rounded-xl bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-800 text-cyan-300 text-xs font-semibold transition active:scale-95 shadow-sm"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  <span>{t.viewInHistory}</span>
                                </button>
                              )}
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                              {r.trips.map((trip) => (
                                <div
                                  key={trip.id}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (onSelectTrip) onSelectTrip(trip);
                                  }}
                                  className="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 hover:border-cyan-500/60 transition cursor-pointer space-y-2 group shadow-md"
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className="text-xs font-bold text-white group-hover:text-cyan-400 transition">
                                        {trip.name}
                                      </span>
                                      {trip.isDemo ? (
                                        <span className="px-1.5 py-0.2 rounded-full bg-cyan-950 text-cyan-300 border border-cyan-800 text-[9px]">
                                          {language === 'ar' ? 'محاكاة واقعية' : 'Demo'}
                                        </span>
                                      ) : (
                                        <span className="px-1.5 py-0.2 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800 text-[9px]">
                                          {language === 'ar' ? 'رحلة فعلية' : 'Real'}
                                        </span>
                                      )}
                                    </div>
                                    <span className="text-cyan-400 text-xs font-bold font-mono">
                                      {trip.statistics.totalDistanceKm} {t.km}
                                    </span>
                                  </div>

                                  <div className="flex flex-wrap items-center justify-between text-[11px] text-slate-400 pt-1.5 border-t border-slate-800/60 font-mono-numbers">
                                    <span>⏱ {formatDuration(trip.statistics.durationSeconds, isRtl)}</span>
                                    <span>🚀 {trip.statistics.maxSpeedKmh} {t.kmh}</span>
                                    <span className="text-cyan-400 underline font-sans text-[11px] group-hover:text-cyan-300 flex items-center gap-1">
                                      <span>{t.viewDetails}</span>
                                      <ExternalLink className="w-2.5 h-2.5" />
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
