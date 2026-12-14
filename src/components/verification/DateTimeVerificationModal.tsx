import React, { useState } from 'react';
import { Trip, GPSPoint } from '../../types/telemetry';
import { Language, translations } from '../../services/i18n';
import { verifyTelemetryAtDateTime, VerificationResult } from '../../services/verificationService';
import { formatDuration, formatTime, formatDate } from '../../services/analytics';
import {
  Search,
  Calendar,
  Clock,
  Gauge,
  CheckCircle2,
  AlertTriangle,
  MapPin,
  Camera,
  ShieldCheck,
  ShieldAlert,
  Printer,
  Copy,
  Check,
  X,
  Navigation,
  PauseCircle,
} from 'lucide-react';

interface Props {
  trips: Trip[];
  language: Language;
  onClose: () => void;
  onSelectTrip?: (trip: Trip) => void;
}

export const DateTimeVerificationModal: React.FC<Props> = ({
  trips,
  language,
  onClose,
  onSelectTrip,
}) => {
  const isRtl = language === 'ar';
  const t = translations[language];

  // Default to today and current or recent time
  const now = new Date();
  const defaultDateStr = now.toISOString().split('T')[0];
  const defaultTimeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  const [dateStr, setDateStr] = useState<string>(() => {
    // If we have trips, set default to the latest trip's date
    if (trips.length > 0) {
      return new Date(trips[0].startTime).toISOString().split('T')[0];
    }
    return defaultDateStr;
  });

  const [timeStr, setTimeStr] = useState<string>(() => {
    if (trips.length > 0) {
      const d = new Date(trips[0].startTime);
      return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    }
    return defaultTimeStr;
  });

  const [result, setResult] = useState<VerificationResult | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [copiedCoords, setCopiedCoords] = useState(false);

  const handleVerify = () => {
    if (!dateStr || !timeStr) return;
    const res = verifyTelemetryAtDateTime(dateStr, timeStr, trips);
    setResult(res);
    setHasSearched(true);
  };

  const handleCopyCoords = (lat: number, lng: number) => {
    navigator.clipboard.writeText(`${lat.toFixed(6)}, ${lng.toFixed(6)}`);
    setCopiedCoords(true);
    setTimeout(() => setCopiedCoords(false), 2000);
  };

  const handlePrintCertificate = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-3 sm:p-4 overflow-y-auto animate-in fade-in">
      <div className="w-full max-w-xl rounded-3xl bg-slate-900 border border-slate-700 shadow-2xl p-5 sm:p-6 space-y-5 my-auto max-h-[90vh] overflow-y-auto text-start">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center border border-cyan-500/30">
              <Search className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black text-white">
                {language === 'ar' ? 'فاحص السرعة والتوقف بالتاريخ والوقت' : 'Date & Time Speed Verification'}
              </h2>
              <p className="text-xs text-slate-400">
                {language === 'ar'
                  ? 'تحقق من سرعتك وموقعك وأقرب رادار في أي لحظة زمنية سابقة'
                  : 'Verify your exact GPS speed, stops, and radar proximity at any timestamp'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl bg-slate-800 text-slate-400 hover:text-white transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Input Form */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-950/60 p-3.5 rounded-2xl border border-slate-800">
          <div>
            <label className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5 mb-1.5">
              <Calendar className="w-3.5 h-3.5 text-cyan-400" />
              <span>{language === 'ar' ? 'التاريخ المطلوب' : 'Target Date'}</span>
            </label>
            <input
              type="date"
              value={dateStr}
              onChange={(e) => setDateStr(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-white font-mono focus:border-cyan-500 outline-none"
            />
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-300 flex items-center gap-1.5 mb-1.5">
              <Clock className="w-3.5 h-3.5 text-indigo-400" />
              <span>{language === 'ar' ? 'الوقت المطلوب (ساعة:دقيقة)' : 'Target Time (HH:MM)'}</span>
            </label>
            <input
              type="time"
              value={timeStr}
              onChange={(e) => setTimeStr(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs sm:text-sm text-white font-mono focus:border-cyan-500 outline-none"
            />
          </div>
        </div>

        {/* Action Button */}
        <button
          onClick={handleVerify}
          className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-cyan-600 via-teal-600 to-emerald-600 hover:from-cyan-500 hover:to-emerald-500 text-white font-black text-sm tracking-wide shadow-xl shadow-cyan-950/50 transition active:scale-95 flex items-center justify-center gap-2"
        >
          <Search className="w-4 h-4" />
          <span>{language === 'ar' ? 'فحص ومطابقة البيانات في هذا التوقيت' : 'Verify Telemetry for this Timestamp'}</span>
        </button>

        {/* Verification Result Display */}
        {hasSearched && result && (
          <div className="space-y-4 pt-1 animate-in fade-in">
            {result.found && result.matchedPoint && result.matchedTrip ? (
              <div className="p-4 sm:p-5 rounded-3xl bg-slate-950/80 border border-emerald-500/40 shadow-xl space-y-4">
                {/* Status Header */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-emerald-400">
                    <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
                    <span className="font-black text-sm">
                      {language === 'ar' ? 'تم العثور على سجل GPS موثق' : 'Verified GPS Telemetry Found'}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400 font-mono bg-slate-900 px-2 py-0.5 rounded-lg border border-slate-800">
                    {language === 'ar' ? `فارق: ±${result.timeDifferenceSeconds} ثوانٍ` : `Diff: ±${result.timeDifferenceSeconds}s`}
                  </span>
                </div>

                {/* Primary Readout Box: Speed & Vehicle State */}
                <div className="grid grid-cols-2 gap-3">
                  {/* Speed */}
                  <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 text-center">
                    <span className="text-[11px] text-slate-400 flex items-center justify-center gap-1">
                      <Gauge className="w-3.5 h-3.5 text-cyan-400" />
                      <span>{t.currentSpeed}</span>
                    </span>
                    <div className="text-2xl sm:text-3xl font-black text-white font-mono-numbers mt-1">
                      {result.matchedPoint.speedKmh.toFixed(1)}
                      <span className="text-xs font-normal text-cyan-400 ml-1"> {t.kmh}</span>
                    </div>
                  </div>

                  {/* Vehicle State */}
                  <div className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 text-center flex flex-col justify-center">
                    <span className="text-[11px] text-slate-400 flex items-center justify-center gap-1">
                      {result.isStopped ? (
                        <PauseCircle className="w-3.5 h-3.5 text-amber-400" />
                      ) : (
                        <Navigation className="w-3.5 h-3.5 text-emerald-400" />
                      )}
                      <span>{language === 'ar' ? 'حالة المركبة' : 'Vehicle State'}</span>
                    </span>
                    <div className="text-sm sm:text-base font-black mt-1">
                      {result.isStopped ? (
                        <span className="text-amber-400">
                          {language === 'ar' ? 'متوقفة بالكامل' : 'Stationary / Stopped'}
                        </span>
                      ) : (
                        <span className="text-emerald-400">
                          {language === 'ar' ? 'متحركة على الطريق' : 'In Motion'}
                        </span>
                      )}
                    </div>
                    {result.stopDetails && (
                      <span className="text-[10px] text-slate-400 font-mono mt-0.5">
                        ({language === 'ar' ? 'مدة التوقف:' : 'Stop duration:'} {formatDuration(result.stopDetails.durationSeconds, isRtl)})
                      </span>
                    )}
                  </div>
                </div>

                {/* Radar Proximity Check Verdict */}
                {result.nearestRadar && (
                  <div
                    className={`p-3.5 rounded-2xl border text-xs space-y-1.5 ${
                      result.isSpeedingNearRadar
                        ? 'bg-rose-950/40 border-rose-500/60 text-rose-300'
                        : 'bg-emerald-950/30 border-emerald-500/50 text-emerald-300'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 font-bold">
                        <Camera className="w-4 h-4 flex-shrink-0" />
                        <span>
                          {language === 'ar' ? result.nearestRadar.name : result.nearestRadar.nameEn || result.nearestRadar.name}
                        </span>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-slate-900 text-white font-mono font-bold text-[10px] border border-slate-700">
                        {language === 'ar' ? `الحد: ${result.nearestRadar.speedLimitKmh} كم/س` : `Limit: ${result.nearestRadar.speedLimitKmh} km/h`}
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-300 flex items-center justify-between">
                      <span>
                        {language === 'ar'
                          ? `المسافة عن الرادار: ${result.radarDistanceM} متر`
                          : `Distance from radar: ${result.radarDistanceM}m`}
                      </span>
                      <span className="font-bold">
                        {result.isSpeedingNearRadar ? (
                          <span className="text-rose-400 flex items-center gap-1">
                            <ShieldAlert className="w-3.5 h-3.5" />
                            {language === 'ar' ? 'تجاوز للسرعة' : 'Speed Limit Exceeded'}
                          </span>
                        ) : (
                          <span className="text-emerald-400 flex items-center gap-1">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            {language === 'ar' ? 'ملتزم بالسرعة القانونية' : 'Within Speed Limit'}
                          </span>
                        )}
                      </span>
                    </div>
                  </div>
                )}

                {/* Detailed Metadata: Coordinates, Accuracy, Trip */}
                <div className="p-3 rounded-2xl bg-slate-900/90 border border-slate-800 text-xs space-y-2 text-slate-300">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">{language === 'ar' ? 'الرحلة المسجلة:' : 'Trip Name:'}</span>
                    <button
                      onClick={() => onSelectTrip && onSelectTrip(result.matchedTrip!)}
                      className="font-bold text-cyan-400 hover:underline"
                    >
                      {result.matchedTrip.name}
                    </button>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">{language === 'ar' ? 'الإحداثيات الجغرافية:' : 'Coordinates:'}</span>
                    <div className="flex items-center gap-2 font-mono text-white">
                      <span>{result.matchedPoint.latitude.toFixed(6)}, {result.matchedPoint.longitude.toFixed(6)}</span>
                      <button
                        onClick={() => handleCopyCoords(result.matchedPoint!.latitude, result.matchedPoint!.longitude)}
                        className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white"
                        title="Copy coordinates"
                      >
                        {copiedCoords ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">{language === 'ar' ? 'دقة مستشعر الـ GPS:' : 'GPS Accuracy:'}</span>
                    <span className="font-mono text-emerald-400 font-bold">±{result.matchedPoint.accuracy.toFixed(1)} {t.meter}</span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">{language === 'ar' ? 'الارتفاع المسجل:' : 'Elevation:'}</span>
                    <span className="font-mono text-slate-200">
                      {result.matchedPoint.altitude !== null ? `${result.matchedPoint.altitude.toFixed(1)} ${t.meter}` : '--'}
                    </span>
                  </div>
                </div>

                {/* Print Verification Certificate Button */}
                <div className="pt-1 flex gap-2">
                  <button
                    onClick={handlePrintCertificate}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 transition"
                  >
                    <Printer className="w-3.5 h-3.5 text-indigo-400" />
                    <span>{language === 'ar' ? 'طباعة تقرير التحقق المعتمد' : 'Print Verification Report'}</span>
                  </button>
                </div>
              </div>
            ) : (
              /* Not Found Result */
              <div className="p-5 rounded-3xl bg-slate-950/80 border border-slate-800 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center mx-auto border border-amber-500/30">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">
                    {language === 'ar' ? 'لا يوجد تسجيل GPS نشط في هذا التوقيت' : 'No Active GPS Telemetry at this Time'}
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed mt-1 max-w-md mx-auto">
                    {language === 'ar'
                      ? 'لم يكن التطبيق يقوم بتسجيل أي رحلة في هذه الدقيقة المحددة. يمكنك مراجعة الرحلات المسجلة قبل أو بعد هذا التوقيت أدناه.'
                      : 'No trip was being recorded at this specific minute. See closest recorded trips below.'}
                  </p>
                </div>

                {/* Nearest Available Trips */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 text-start text-xs">
                  {result.nearestTripBefore && (
                    <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
                      <span className="text-[10px] text-slate-400 block">{language === 'ar' ? 'أقرب رحلة سابقة:' : 'Nearest Prior Trip:'}</span>
                      <span className="font-bold text-white block mt-0.5">{result.nearestTripBefore.name}</span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {formatDate(result.nearestTripBefore.startTime, isRtl)} - {formatTime(result.nearestTripBefore.startTime)}
                      </span>
                    </div>
                  )}

                  {result.nearestTripAfter && (
                    <div className="p-3 rounded-2xl bg-slate-900 border border-slate-800">
                      <span className="text-[10px] text-slate-400 block">{language === 'ar' ? 'أقرب رحلة لاحقة:' : 'Nearest Next Trip:'}</span>
                      <span className="font-bold text-white block mt-0.5">{result.nearestTripAfter.name}</span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {formatDate(result.nearestTripAfter.startTime, isRtl)} - {formatTime(result.nearestTripAfter.startTime)}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
