import React, { useState, useEffect } from 'react';
import { Trip } from '../../types/telemetry';
import { Language, translations } from '../../services/i18n';
import {
  exportTripToCSV,
  exportTripToJSON,
  exportTripToGeoJSON,
  generateTripCSV,
  generateTripJSON,
  generateTripGeoJSON,
  getTripExportSizeEstimates,
} from '../../services/exportService';
import { formatDuration, formatDate, formatTime } from '../../services/analytics';
import {
  X,
  Download,
  FileSpreadsheet,
  FileCode,
  MapPin,
  Copy,
  Check,
  Calendar,
  Clock,
  Navigation,
  Gauge,
  Info,
  CheckCircle2,
  Table,
} from 'lucide-react';

interface Props {
  trip: Trip;
  language: Language;
  onClose: () => void;
  onSuccess?: (msg: string) => void;
}

export type ExportFormat = 'csv' | 'json' | 'geojson';

export const TripExportModal: React.FC<Props> = ({
  trip,
  language,
  onClose,
  onSuccess,
}) => {
  const [selectedFormat, setSelectedFormat] = useState<ExportFormat>('csv');
  const [includeSummaryHeader, setIncludeSummaryHeader] = useState<boolean>(true);
  const [prettifyJson, setPrettifyJson] = useState<boolean>(true);
  const [isCopied, setIsCopied] = useState<boolean>(false);
  const [isDownloading, setIsDownloading] = useState<boolean>(false);

  const t = translations[language];
  const isRtl = language === 'ar';
  const stats = trip.statistics;
  const estimates = getTripExportSizeEstimates(trip);

  // Close on Escape key press
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleDownload = () => {
    setIsDownloading(true);
    try {
      if (selectedFormat === 'csv') {
        exportTripToCSV(trip, { includeSummaryHeader });
      } else if (selectedFormat === 'json') {
        exportTripToJSON(trip, { prettify: prettifyJson });
      } else if (selectedFormat === 'geojson') {
        exportTripToGeoJSON(trip);
      }

      const msg =
        language === 'ar'
          ? `تم تنزيل ملف ${selectedFormat.toUpperCase()} بنجاح`
          : `${selectedFormat.toUpperCase()} file downloaded successfully`;

      if (onSuccess) {
        onSuccess(msg);
      }
    } catch (err) {
      console.error('Export error:', err);
    } finally {
      setTimeout(() => setIsDownloading(false), 600);
    }
  };

  const handleCopy = async () => {
    try {
      let content = '';
      if (selectedFormat === 'csv') {
        content = generateTripCSV(trip, { includeSummaryHeader });
      } else if (selectedFormat === 'json') {
        content = generateTripJSON(trip, { prettify: prettifyJson });
      } else if (selectedFormat === 'geojson') {
        content = generateTripGeoJSON(trip);
      }

      await navigator.clipboard.writeText(content);
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2200);

      if (onSuccess) {
        onSuccess(t.exportCopiedSuccess);
      }
    } catch (err) {
      console.error('Copy to clipboard failed:', err);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-xl max-h-[92vh] overflow-y-auto shadow-2xl p-5 sm:p-6 text-slate-100 flex flex-col gap-5"
        onClick={(e) => e.stopPropagation()}
        dir={isRtl ? 'rtl' : 'ltr'}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-2xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 flex items-center justify-center flex-shrink-0">
              <Download className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-white">
                {t.exportTripModalTitle}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {t.exportTripModalDesc}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition focus-visible:ring-2 focus-visible:ring-cyan-500"
            aria-label={t.close}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Trip Quick Info Strip */}
        <div className="bg-slate-950/70 border border-slate-800/80 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div>
            <div className="font-bold text-white text-sm">{trip.name}</div>
            <div className="flex items-center gap-3 text-slate-400 mt-1">
              <span className="flex items-center gap-1 font-mono-numbers">
                <Calendar className="w-3.5 h-3.5 text-cyan-400" />
                {formatDate(trip.startTime, isRtl)}
              </span>
              <span>•</span>
              <span className="flex items-center gap-1 font-mono-numbers">
                <Clock className="w-3.5 h-3.5 text-cyan-400" />
                {formatTime(trip.startTime)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 font-mono-numbers">
            <div className="text-right">
              <span className="text-[10px] text-slate-500 block">{t.distance}</span>
              <span className="font-black text-cyan-300">{stats.totalDistanceKm} km</span>
            </div>
            <div className="text-right">
              <span className="text-[10px] text-slate-500 block">{t.duration}</span>
              <span className="font-bold text-slate-300">{formatDuration(stats.durationSeconds, isRtl)}</span>
            </div>
            <div className="text-right">
              <span className="text-[10px] text-slate-500 block">{t.exportPointsCount}</span>
              <span className="font-bold text-indigo-300">{estimates.pointsCount}</span>
            </div>
          </div>
        </div>

        {/* Format Selection Cards */}
        <div className="space-y-2.5">
          <label className="text-xs font-bold text-slate-300 block">
            {t.exportFormatOptions}
          </label>

          {/* Option 1: CSV */}
          <button
            type="button"
            onClick={() => setSelectedFormat('csv')}
            className={`w-full text-start p-3.5 rounded-2xl border transition flex items-start gap-3.5 ${
              selectedFormat === 'csv'
                ? 'bg-emerald-950/30 border-emerald-500/60 shadow-lg shadow-emerald-950/40 ring-1 ring-emerald-500/30'
                : 'bg-slate-950/40 border-slate-800 hover:border-slate-700'
            }`}
          >
            <span
              className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 border ${
                selectedFormat === 'csv'
                  ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                  : 'bg-slate-900 text-slate-400 border-slate-800'
              }`}
            >
              <FileSpreadsheet className="w-5 h-5" />
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="font-black text-sm text-white flex items-center gap-2">
                  CSV (Spreadsheet & Data Analysis)
                  {selectedFormat === 'csv' && (
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  )}
                </span>
                <span className="text-[11px] font-mono-numbers text-slate-400 bg-slate-900 px-2 py-0.5 rounded-lg border border-slate-800">
                  {estimates.formattedCsvSize}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                {t.exportCsvDesc}
              </p>
            </div>
          </button>

          {/* Option 2: JSON */}
          <button
            type="button"
            onClick={() => setSelectedFormat('json')}
            className={`w-full text-start p-3.5 rounded-2xl border transition flex items-start gap-3.5 ${
              selectedFormat === 'json'
                ? 'bg-cyan-950/30 border-cyan-500/60 shadow-lg shadow-cyan-950/40 ring-1 ring-cyan-500/30'
                : 'bg-slate-950/40 border-slate-800 hover:border-slate-700'
            }`}
          >
            <span
              className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 border ${
                selectedFormat === 'json'
                  ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/40'
                  : 'bg-slate-900 text-slate-400 border-slate-800'
              }`}
            >
              <FileCode className="w-5 h-5" />
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="font-black text-sm text-white flex items-center gap-2">
                  JSON (Full Telemetry Backup)
                  {selectedFormat === 'json' && (
                    <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                  )}
                </span>
                <span className="text-[11px] font-mono-numbers text-slate-400 bg-slate-900 px-2 py-0.5 rounded-lg border border-slate-800">
                  {estimates.formattedJsonSize}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                {t.exportJsonDesc}
              </p>
            </div>
          </button>

          {/* Option 3: GeoJSON */}
          <button
            type="button"
            onClick={() => setSelectedFormat('geojson')}
            className={`w-full text-start p-3.5 rounded-2xl border transition flex items-start gap-3.5 ${
              selectedFormat === 'geojson'
                ? 'bg-indigo-950/30 border-indigo-500/60 shadow-lg shadow-indigo-950/40 ring-1 ring-indigo-500/30'
                : 'bg-slate-950/40 border-slate-800 hover:border-slate-700'
            }`}
          >
            <span
              className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 border ${
                selectedFormat === 'geojson'
                  ? 'bg-indigo-500/20 text-indigo-400 border-indigo-500/40'
                  : 'bg-slate-900 text-slate-400 border-slate-800'
              }`}
            >
              <MapPin className="w-5 h-5" />
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="font-black text-sm text-white flex items-center gap-2">
                  GeoJSON (GIS & Google Earth)
                  {selectedFormat === 'geojson' && (
                    <span className="w-2 h-2 rounded-full bg-indigo-400 animate-pulse" />
                  )}
                </span>
                <span className="text-[11px] font-mono-numbers text-slate-400 bg-slate-900 px-2 py-0.5 rounded-lg border border-slate-800">
                  {estimates.formattedGeoJsonSize}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                {t.exportGeoJsonDesc}
              </p>
            </div>
          </button>
        </div>

        {/* Customization Options Based on Selected Format */}
        <div className="bg-slate-950/50 border border-slate-800/80 rounded-2xl p-4 text-xs">
          {selectedFormat === 'csv' && (
            <label className="flex items-center gap-3 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeSummaryHeader}
                onChange={(e) => setIncludeSummaryHeader(e.target.checked)}
                className="w-4 h-4 rounded text-emerald-500 focus:ring-emerald-500 bg-slate-900 border-slate-700 cursor-pointer"
              />
              <span className="text-slate-300 font-medium">
                {t.exportSummaryHeader}
              </span>
            </label>
          )}

          {selectedFormat === 'json' && (
            <label className="flex items-center gap-3 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={prettifyJson}
                onChange={(e) => setPrettifyJson(e.target.checked)}
                className="w-4 h-4 rounded text-cyan-500 focus:ring-cyan-500 bg-slate-900 border-slate-700 cursor-pointer"
              />
              <span className="text-slate-300 font-medium">
                {prettifyJson ? t.exportPrettifiedJson : t.exportMinifiedJson}
              </span>
            </label>
          )}

          {selectedFormat === 'geojson' && (
            <div className="flex items-center gap-2 text-indigo-300">
              <Info className="w-4 h-4 flex-shrink-0" />
              <span>
                {language === 'ar'
                  ? 'يحتوي ملف GeoJSON على الخط الجغرافي للمسار (LineString) ونقاط البداية والتوقف والوصول (Points)'
                  : 'GeoJSON contains route LineString geometry and stop/start Point markers with telemetry attributes'}
              </span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={handleCopy}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold transition active:scale-95"
            title={t.exportCopyClipboard}
          >
            {isCopied ? (
              <>
                <Check className="w-4 h-4 text-emerald-400" />
                <span className="text-emerald-400">{t.exportCopiedSuccess}</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-slate-400" />
                <span>{t.exportCopyClipboard}</span>
              </>
            )}
          </button>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-none px-4 py-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-white text-xs font-bold transition"
            >
              {t.close}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              disabled={isDownloading}
              className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl font-black text-xs shadow-lg transition active:scale-95 ${
                selectedFormat === 'csv'
                  ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-emerald-950/50'
                  : selectedFormat === 'json'
                  ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 shadow-cyan-950/50'
                  : 'bg-indigo-500 hover:bg-indigo-400 text-white shadow-indigo-950/50'
              }`}
            >
              <Download className={`w-4 h-4 ${isDownloading ? 'animate-bounce' : ''}`} />
              <span>{t.downloadNow}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
