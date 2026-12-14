import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { GPSPoint, SpeedInterval } from '../../types/telemetry';
import { Language, translations } from '../../services/i18n';
import { formatTime, formatDate, formatDuration, detectTripStops, calculateHaversineDistance } from '../../services/analytics';
import { radarService } from '../../services/radarService';
import { Locate, Navigation, Layers, Info } from 'lucide-react';

interface Props {
  points: GPSPoint[];
  activePoint?: GPSPoint | null;
  selectedInterval?: SpeedInterval | null;
  language: Language;
  isLive?: boolean;
  onPointSelect?: (point: GPSPoint) => void;
  className?: string;
}

export const TripMap: React.FC<Props> = ({
  points,
  activePoint,
  selectedInterval,
  language,
  isLive = false,
  onPointSelect,
  className = 'h-80 sm:h-96 w-full',
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const polylineLayerRef = useRef<L.LayerGroup | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const intervalLayerRef = useRef<L.LayerGroup | null>(null);
  const liveVehicleMarkerRef = useRef<L.Marker | null>(null);

  const [clickedPoint, setClickedPoint] = useState<GPSPoint | null>(null);
  const [followVehicle, setFollowVehicle] = useState(true);
  const t = translations[language];

  // Helper for speed color
  const getSpeedColor = (speedKmh: number) => {
    if (speedKmh < 2.5) return '#94a3b8'; // stopped (slate-400)
    if (speedKmh < 40) return '#10b981'; // green-500
    if (speedKmh < 80) return '#06b6d4'; // cyan-500
    if (speedKmh < 105) return '#f59e0b'; // amber-500
    return '#ef4444'; // red-500
  };

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const initialLat = points.length > 0 ? points[points.length - 1].latitude : 24.7136;
    const initialLng = points.length > 0 ? points[points.length - 1].longitude : 46.6753;

    const map = L.map(mapContainerRef.current, {
      center: [initialLat, initialLng],
      zoom: 14,
      zoomControl: false,
    });

    // Dark carto/OSM tiles
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap',
    }).addTo(map);

    // Zoom control at bottom right
    L.control.zoom({ position: 'bottomright' }).addTo(map);

    polylineLayerRef.current = L.layerGroup().addTo(map);
    markersLayerRef.current = L.layerGroup().addTo(map);
    intervalLayerRef.current = L.layerGroup().addTo(map);

    mapInstanceRef.current = map;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Update Route Polyline & Markers
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !polylineLayerRef.current || !markersLayerRef.current) return;

    polylineLayerRef.current.clearLayers();
    markersLayerRef.current.clearLayers();

    if (points.length === 0) return;

    // Build colored segments by speed - group contiguous segments with same color for high performance
    let currentChunk: [number, number][] = [];
    let currentColor = '';

    for (let i = 0; i < points.length - 1; i++) {
      const p1 = points[i];
      const p2 = points[i + 1];
      const color = getSpeedColor(p2.speedKmh);

      if (currentChunk.length === 0) {
        currentChunk.push([p1.latitude, p1.longitude], [p2.latitude, p2.longitude]);
        currentColor = color;
      } else if (color === currentColor) {
        currentChunk.push([p2.latitude, p2.longitude]);
      } else {
        const poly = L.polyline(currentChunk, {
          color: currentColor,
          weight: 5,
          opacity: 0.9,
          lineCap: 'round',
        });
        poly.addTo(polylineLayerRef.current);

        currentChunk = [[p1.latitude, p1.longitude], [p2.latitude, p2.longitude]];
        currentColor = color;
      }
    }

    if (currentChunk.length > 0) {
      const poly = L.polyline(currentChunk, {
        color: currentColor,
        weight: 5,
        opacity: 0.9,
        lineCap: 'round',
      });
      poly.addTo(polylineLayerRef.current);
    }

    // Start Marker (Green Flag / Pin)
    const firstPoint = points[0];
    const startIcon = L.divIcon({
      className: 'start-marker',
      html: `
        <div class="relative flex items-center justify-center w-8 h-8 rounded-full bg-emerald-500 text-white font-bold text-xs shadow-lg border-2 border-white ring-4 ring-emerald-500/30">
          S
        </div>
      `,
      iconSize: [32, 32],
      iconAnchor: [16, 16],
    });

    const startMarker = L.marker([firstPoint.latitude, firstPoint.longitude], { icon: startIcon })
      .bindPopup(`<b>${language === 'ar' ? 'نقطة الانطلاق' : 'Start Point'}</b><br>${formatTime(firstPoint.timestamp)}`)
      .addTo(markersLayerRef.current);

    startMarker.on('click', () => {
      setClickedPoint(firstPoint);
      if (onPointSelect) onPointSelect(firstPoint);
    });

    // End Marker / Live Marker
    const lastPoint = points[points.length - 1];

    if (!isLive && points.length > 1) {
      const endIcon = L.divIcon({
        className: 'end-marker',
        html: `
          <div class="relative flex items-center justify-center w-8 h-8 rounded-full bg-rose-600 text-white font-bold text-xs shadow-lg border-2 border-white ring-4 ring-rose-600/30">
            E
          </div>
        `,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });

      const endMarker = L.marker([lastPoint.latitude, lastPoint.longitude], { icon: endIcon })
        .bindPopup(`<b>${language === 'ar' ? 'نقطة النهاية' : 'End Point'}</b><br>${formatTime(lastPoint.timestamp)}`)
        .addTo(markersLayerRef.current);

      endMarker.on('click', () => {
        setClickedPoint(lastPoint);
        if (onPointSelect) onPointSelect(lastPoint);
      });
    }

    // Add Stop markers for detected legitimate stops
    const stops = detectTripStops(points);
    stops.forEach((stop, stopIdx) => {
      const stopIcon = L.divIcon({
        className: 'stop-marker',
        html: `
          <div class="flex items-center justify-center w-6 h-6 rounded-full bg-amber-500 text-slate-950 font-black text-[11px] shadow-lg border-2 border-white ring-2 ring-amber-500/40">
            ${stopIdx + 1}
          </div>
        `,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });

      const m = L.marker([stop.latitude, stop.longitude], { icon: stopIcon })
        .bindPopup(`
          <div style="font-family: sans-serif; min-width: 140px; padding: 2px;">
            <b style="color: #d97706; font-size: 13px;">${language === 'ar' ? `توقف #${stopIdx + 1}` : `Stop #${stopIdx + 1}`}</b><br/>
            <span style="font-size: 12px;">${language === 'ar' ? 'المدة:' : 'Duration:'} <b>${formatDuration(stop.durationSeconds, language === 'ar')}</b></span><br/>
            <span style="font-size: 11px; opacity: 0.85;">${formatTime(stop.startTime)} - ${formatTime(stop.endTime)}</span>
          </div>
        `)
        .addTo(markersLayerRef.current!);

      const associatedPoint = points[stop.pointIndex] || points[0];
      m.on('click', () => {
        setClickedPoint(associatedPoint);
        if (onPointSelect) onPointSelect(associatedPoint);
      });
    });

    // Add Speed Cameras / Radars along the route
    const radarSettings = radarService.getSettings();
    if (radarSettings.showOnMap) {
      const allRadars = radarService.getAllRadars();
      allRadars.forEach((radar) => {
        const isNear = points.some(
          (p, pIdx) =>
            pIdx % 8 === 0 &&
            calculateHaversineDistance(p.latitude, p.longitude, radar.latitude, radar.longitude) <= 18000
        );

        if (isNear) {
          const radarIcon = L.divIcon({
            className: 'radar-map-marker',
            html: `
              <div class="flex items-center justify-center w-7 h-7 rounded-full bg-rose-600 text-white font-black text-[11px] shadow-lg border-2 border-white ring-2 ring-rose-500/50">
                ${radar.speedLimitKmh}
              </div>
            `,
            iconSize: [28, 28],
            iconAnchor: [14, 14],
          });

          L.marker([radar.latitude, radar.longitude], { icon: radarIcon })
            .bindPopup(`
              <div style="font-family: sans-serif; min-width: 140px; padding: 2px;">
                <b style="color: #e11d48; font-size: 13px;">📸 ${language === 'ar' ? radar.name : radar.nameEn || radar.name}</b><br/>
                <span style="font-size: 12px;">${language === 'ar' ? 'السرعة المحددة:' : 'Speed Limit:'} <b>${radar.speedLimitKmh} كم/س</b></span><br/>
                <span style="font-size: 11px; opacity: 0.8;">${radar.roadName || ''}</span>
              </div>
            `)
            .addTo(markersLayerRef.current!);
        }
      });
    }

    // Fit bounds if not live or if followVehicle is requested
    if (!isLive) {
      const bounds = L.latLngBounds(points.map((p) => [p.latitude, p.longitude]));
      map.fitBounds(bounds, { padding: [30, 30] });
    } else if (followVehicle) {
      map.panTo([lastPoint.latitude, lastPoint.longitude]);
    }
  }, [points, isLive]);

  // Live Vehicle Pulsing Icon Update
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !isLive || points.length === 0) return;

    const currentPoint = points[points.length - 1];

    if (!liveVehicleMarkerRef.current) {
      const vehicleIcon = L.divIcon({
        className: 'vehicle-marker',
        html: `
          <div class="relative flex items-center justify-center">
            <span class="absolute w-8 h-8 rounded-full bg-cyan-400 opacity-75 animate-ping"></span>
            <div class="w-6 h-6 rounded-full bg-cyan-500 border-2 border-white shadow-xl flex items-center justify-center text-slate-950">
              <svg style="transform: rotate(${currentPoint.heading || 0}deg)" class="w-3.5 h-3.5 transition-transform" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 2L4.5 20.29l.71.71L12 18l6.79 3 .71-.71z"/>
              </svg>
            </div>
          </div>
        `,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });

      liveVehicleMarkerRef.current = L.marker([currentPoint.latitude, currentPoint.longitude], {
        icon: vehicleIcon,
      }).addTo(map);
    } else {
      liveVehicleMarkerRef.current.setLatLng([currentPoint.latitude, currentPoint.longitude]);
    }

    if (followVehicle) {
      map.panTo([currentPoint.latitude, currentPoint.longitude]);
    }
  }, [points, isLive, followVehicle]);

  // Interval Overlay Highlight
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !intervalLayerRef.current) return;

    intervalLayerRef.current.clearLayers();

    if (selectedInterval && selectedInterval.points.length > 1) {
      const latlngs = selectedInterval.points.map((p) => [p.latitude, p.longitude] as [number, number]);
      const poly = L.polyline(latlngs, {
        color: '#f43f5e', // highlight rose-500
        weight: 8,
        opacity: 0.85,
        dashArray: '10, 8',
      }).addTo(intervalLayerRef.current);

      map.fitBounds(poly.getBounds(), { padding: [40, 40] });
    }
  }, [selectedInterval]);

  // Active point external sync (e.g. from chart hover)
  useEffect(() => {
    if (activePoint) {
      setClickedPoint(activePoint);
      if (mapInstanceRef.current && !followVehicle) {
        mapInstanceRef.current.panTo([activePoint.latitude, activePoint.longitude]);
      }
    }
  }, [activePoint]);

  const recenter = () => {
    if (!mapInstanceRef.current || points.length === 0) return;
    if (isLive) {
      setFollowVehicle(true);
      const lastPoint = points[points.length - 1];
      mapInstanceRef.current.setView([lastPoint.latitude, lastPoint.longitude], 16);
    } else {
      const bounds = L.latLngBounds(points.map((p) => [p.latitude, p.longitude]));
      mapInstanceRef.current.fitBounds(bounds, { padding: [30, 30] });
    }
  };

  return (
    <div className={`relative rounded-3xl overflow-hidden border border-slate-800 shadow-2xl bg-slate-950 ${className}`}>
      {/* Map Element */}
      <div ref={mapContainerRef} className="w-full h-full" />

      {/* Recenter & Controls Floating Bar */}
      <div className="absolute top-3 left-3 z-[400] flex items-center gap-2">
        <button
          onClick={recenter}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900/90 text-cyan-400 border border-slate-700/80 shadow-xl backdrop-blur-md hover:bg-slate-800 transition active:scale-95 text-xs font-bold"
        >
          <Locate className="w-4 h-4" />
          <span>{isLive ? (language === 'ar' ? 'تتبع المركبة' : 'Follow') : (language === 'ar' ? 'ملء المسار' : 'Fit Route')}</span>
        </button>

        {isLive && (
          <button
            onClick={() => setFollowVehicle(!followVehicle)}
            className={`px-3 py-2 rounded-xl border text-xs font-bold backdrop-blur-md transition ${
              followVehicle
                ? 'bg-cyan-600/90 text-white border-cyan-400 shadow-cyan-900/50'
                : 'bg-slate-900/90 text-slate-300 border-slate-700'
            }`}
          >
            {followVehicle
              ? (language === 'ar' ? 'التتبع مفعل' : 'Following')
              : (language === 'ar' ? 'تتبع يدوي' : 'Manual Pan')}
          </button>
        )}
      </div>

      {/* Map Legend */}
      <div className="absolute top-3 right-3 z-[400] hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900/80 backdrop-blur-md border border-slate-700/60 text-[10px] text-slate-300">
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500"></span>&lt;40</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-cyan-500"></span>40-80</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-500"></span>80-105</span>
        <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-500"></span>&gt;105</span>
      </div>

      {/* Point Inspector Modal / Card */}
      {clickedPoint && (
        <div className="absolute bottom-3 left-3 right-3 sm:left-auto sm:right-3 sm:w-80 z-[400] bg-slate-900/95 backdrop-blur-xl border border-cyan-500/40 rounded-2xl p-3.5 shadow-2xl animate-in fade-in slide-in-from-bottom-2">
          <div className="flex items-center justify-between pb-2 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-pulse" />
              <span className="text-xs font-bold text-slate-200">
                {formatDate(clickedPoint.timestamp)} - {formatTime(clickedPoint.timestamp)}
              </span>
            </div>
            <button
              onClick={() => setClickedPoint(null)}
              className="text-slate-400 hover:text-white text-xs px-1.5 py-0.5 rounded bg-slate-800"
            >
              ✕
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 mt-2 text-xs">
            <div className="bg-slate-950/60 p-2 rounded-xl border border-slate-800/80">
              <div className="text-[10px] text-slate-400">{t.currentSpeed}</div>
              <div className="text-base font-black text-cyan-400 font-mono-numbers">
                {clickedPoint.speedKmh.toFixed(1)} <span className="text-[10px] font-normal">{t.kmh}</span>
              </div>
              <div className="text-[9px] text-slate-500">
                {clickedPoint.isCalculatedSpeed ? t.calculatedSpeedSource : t.gpsSpeedSource}
              </div>
            </div>

            <div className="bg-slate-950/60 p-2 rounded-xl border border-slate-800/80">
              <div className="text-[10px] text-slate-400">{t.gpsAccuracy}</div>
              <div className="text-sm font-bold text-emerald-400 font-mono-numbers">
                ±{clickedPoint.accuracy.toFixed(1)} <span className="text-[10px] font-normal">{t.meter}</span>
              </div>
              <div className="text-[9px] text-slate-500">
                {clickedPoint.isPoorAccuracy ? t.accPoor : t.accGood}
              </div>
            </div>

            <div className="bg-slate-950/60 p-2 rounded-xl border border-slate-800/80">
              <div className="text-[10px] text-slate-400">{language === 'ar' ? 'الإحداثيات' : 'Coordinates'}</div>
              <div className="text-[11px] font-mono text-slate-300 truncate">
                {clickedPoint.latitude.toFixed(5)}, {clickedPoint.longitude.toFixed(5)}
              </div>
            </div>

            <div className="bg-slate-950/60 p-2 rounded-xl border border-slate-800/80">
              <div className="text-[10px] text-slate-400">{t.heading} / {t.altitude}</div>
              <div className="text-xs font-semibold text-slate-300">
                {clickedPoint.heading !== null ? `${clickedPoint.heading.toFixed(0)}°` : '--'} | {clickedPoint.altitude !== null ? `${clickedPoint.altitude.toFixed(0)}m` : '--'}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
