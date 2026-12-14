import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import { GPSPoint } from '../../types/telemetry';
import { Language, translations } from '../../services/i18n';
import { formatTime } from '../../services/analytics';
import { Activity, Info } from 'lucide-react';

interface Props {
  points: GPSPoint[];
  language: Language;
  onPointHover?: (point: GPSPoint | null) => void;
  selectedRange?: [number, number] | null;
}

export const SpeedTimelineChart: React.FC<Props> = ({
  points,
  language,
  onPointHover,
  selectedRange,
}) => {
  const t = translations[language];

  if (points.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center rounded-2xl bg-slate-900 border border-slate-800 text-slate-500 text-xs">
        {language === 'ar' ? 'لا توجد بيانات سرعة لعرضها' : 'No speed data available'}
      </div>
    );
  }

  // Format data for Recharts
  const data = points.map((p) => ({
    timestamp: p.timestamp,
    formattedTime: formatTime(p.timestamp),
    speed: Number(p.speedKmh.toFixed(1)),
    accuracy: p.accuracy,
    latitude: p.latitude,
    longitude: p.longitude,
    altitude: p.altitude,
    point: p,
  }));

  const maxSpeed = Math.max(...points.map((p) => p.speedKmh), 60);

  // Custom rich Tooltip showing all requested telemetry:
  // Time, Speed, Latitude, Longitude, GPS accuracy
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const item = payload[0].payload;
      return (
        <div className="bg-slate-900/95 backdrop-blur-md border border-cyan-500/50 rounded-xl p-3 shadow-2xl text-xs space-y-1.5 z-50">
          <div className="flex items-center justify-between font-mono-numbers font-bold text-white border-b border-slate-800 pb-1">
            <span>⏱ {item.formattedTime}</span>
            <span className="text-cyan-400 text-sm font-black">{item.speed} {t.kmh}</span>
          </div>
          <div className="text-slate-300 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px] pt-1">
            <div>
              <span className="text-slate-400">{language === 'ar' ? 'خط العرض:' : 'Lat:'} </span>
              <span className="font-mono text-slate-200">{item.latitude.toFixed(5)}</span>
            </div>
            <div>
              <span className="text-slate-400">{language === 'ar' ? 'خط الطول:' : 'Lng:'} </span>
              <span className="font-mono text-slate-200">{item.longitude.toFixed(5)}</span>
            </div>
            <div>
              <span className="text-slate-400">{t.gpsAccuracy}: </span>
              <span className="font-mono text-emerald-400">±{item.accuracy.toFixed(1)} {t.meter}</span>
            </div>
            <div>
              <span className="text-slate-400">{t.altitude}: </span>
              <span className="font-mono text-indigo-300">{item.altitude !== null ? `${item.altitude.toFixed(0)}m` : '--'}</span>
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="rounded-3xl bg-slate-900/90 border border-slate-800 p-4 shadow-xl">
      <div className="flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-cyan-400" />
          <h3 className="text-sm font-bold text-slate-200">{t.speedTimeline}</h3>
        </div>
        <span className="text-[11px] text-slate-400 flex items-center gap-1">
          <Info className="w-3.5 h-3.5 text-cyan-400" />
          {t.hoverPointInfo}
        </span>
      </div>

      <div className="h-64 sm:h-72 w-full dir-ltr">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
            onMouseMove={(state: any) => {
              if (state && state.activePayload && state.activePayload.length) {
                onPointHover?.(state.activePayload[0].payload.point);
              }
            }}
            onMouseLeave={() => onPointHover?.(null)}
          >
            <defs>
              <linearGradient id="speedAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.6} />
                <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
            <XAxis
              dataKey="formattedTime"
              stroke="#64748b"
              fontSize={10}
              tickLine={false}
              interval="preserveStartEnd"
              minTickGap={45}
            />
            <YAxis
              domain={[0, Math.ceil(maxSpeed * 1.1)]}
              stroke="#64748b"
              fontSize={10}
              tickLine={false}
              unit=" km/h"
            />
            <Tooltip content={<CustomTooltip />} />
            {selectedRange && (
              <>
                <ReferenceLine x={formatTime(selectedRange[0])} stroke="#f43f5e" strokeDasharray="3 3" />
                <ReferenceLine x={formatTime(selectedRange[1])} stroke="#f43f5e" strokeDasharray="3 3" />
              </>
            )}
            <Area
              type="monotone"
              dataKey="speed"
              stroke="#06b6d4"
              strokeWidth={2.5}
              fillOpacity={1}
              fill="url(#speedAreaGrad)"
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
