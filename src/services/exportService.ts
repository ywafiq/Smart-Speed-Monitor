import { Trip, DailyReport } from '../types/telemetry';
import { formatDuration, formatTime, formatDate } from './analytics';

export interface CSVExportOptions {
  includeSummaryHeader?: boolean;
}

export interface JSONExportOptions {
  prettify?: boolean;
}

/**
 * Generate formatted CSV string with comprehensive telemetry columns
 */
export function generateTripCSV(trip: Trip, options: CSVExportOptions = { includeSummaryHeader: false }): string {
  const points = trip.points || [];
  const stats = trip.statistics;

  const summaryLines: string[] = [];
  if (options.includeSummaryHeader) {
    summaryLines.push(
      `# GPS Trip Telemetry Export`,
      `# Trip Name: "${trip.name.replace(/"/g, '""')}"`,
      `# Trip ID: ${trip.id}`,
      `# Start Time (ISO): ${new Date(trip.startTime).toISOString()}`,
      `# End Time (ISO): ${trip.endTime ? new Date(trip.endTime).toISOString() : 'Ongoing'}`,
      `# Total Duration: ${formatDuration(stats.durationSeconds, false)} (${stats.durationSeconds}s)`,
      `# Moving Duration: ${formatDuration(stats.movingDurationSeconds, false)} (${stats.movingDurationSeconds}s)`,
      `# Stopped Duration: ${formatDuration(stats.stoppedDurationSeconds, false)} (${stats.stoppedDurationSeconds}s)`,
      `# Total Distance (km): ${stats.totalDistanceKm}`,
      `# Max Speed (km/h): ${stats.maxSpeedKmh}`,
      `# Avg Moving Speed (km/h): ${stats.avgMovingSpeedKmh}`,
      `# Avg Overall Speed (km/h): ${stats.avgOverallSpeedKmh}`,
      `# Stops Count: ${stats.stopsCount}`,
      `# GPS Points Count: ${points.length}`,
      `# Average Accuracy (m): ±${stats.avgAccuracyM}`,
      `#`
    );
  }

  const headers = [
    'point_index',
    'iso_time',
    'local_time',
    'unix_timestamp_ms',
    'latitude',
    'longitude',
    'speed_kmh',
    'speed_mph',
    'heading_deg',
    'accuracy_m',
    'altitude_m',
    'distance_from_prev_m',
    'cumulative_distance_m',
    'cumulative_distance_km',
    'is_stop',
  ];

  const rows = points.map((pt, idx) => {
    const isoTime = new Date(pt.timestamp).toISOString();
    const localTime = new Date(pt.timestamp).toLocaleString();
    const speedKmh = typeof pt.speedKmh === 'number' ? pt.speedKmh.toFixed(2) : '0.00';
    const speedMph = typeof pt.speedKmh === 'number' ? (pt.speedKmh * 0.621371).toFixed(2) : '0.00';
    const heading = typeof pt.heading === 'number' && !isNaN(pt.heading) ? pt.heading.toFixed(1) : '';
    const accuracy = typeof pt.accuracy === 'number' && !isNaN(pt.accuracy) ? pt.accuracy.toFixed(1) : '';
    const altitude = typeof pt.altitude === 'number' && !isNaN(pt.altitude) ? pt.altitude.toFixed(1) : '';
    const distDelta = typeof pt.distanceFromPrevM === 'number' ? pt.distanceFromPrevM.toFixed(2) : '0.00';
    const cumDistM = typeof pt.cumulativeDistanceM === 'number' ? pt.cumulativeDistanceM.toFixed(2) : '0.00';
    const cumDistKm = typeof pt.cumulativeDistanceM === 'number' ? (pt.cumulativeDistanceM / 1000).toFixed(3) : '0.000';
    const isStop = pt.isStop ? 'TRUE' : 'FALSE';

    return [
      idx + 1,
      isoTime,
      `"${localTime.replace(/"/g, '""')}"`,
      pt.timestamp,
      typeof pt.latitude === 'number' ? pt.latitude.toFixed(7) : '',
      typeof pt.longitude === 'number' ? pt.longitude.toFixed(7) : '',
      speedKmh,
      speedMph,
      heading,
      accuracy,
      altitude,
      distDelta,
      cumDistM,
      cumDistKm,
      isStop,
    ].join(',');
  });

  const fullContent = [
    ...summaryLines,
    headers.join(','),
    ...rows,
  ].join('\r\n');

  return fullContent;
}

/**
 * Export trip as CSV with UTF-8 BOM for universal Excel, Sheets & Pandas compatibility
 */
export function exportTripToCSV(trip: Trip, options?: CSVExportOptions): void {
  const csvContent = generateTripCSV(trip, options);
  // UTF-8 BOM (\uFEFF) ensures Excel opens multilingual text (e.g. Arabic trip names) seamlessly
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerFileDownload(blob, getExportFileName(trip, 'csv'));
}

/**
 * Generate full structured JSON envelope for backup or developer tools
 */
export function generateTripJSON(trip: Trip, options: JSONExportOptions = { prettify: true }): string {
  const payload = {
    schemaVersion: '2.0',
    exportedAt: new Date().toISOString(),
    generator: 'GPS Speed Tracker & Telemetry Logger',
    trip: {
      id: trip.id,
      name: trip.name,
      startTime: trip.startTime,
      startTimeISO: new Date(trip.startTime).toISOString(),
      endTime: trip.endTime || null,
      endTimeISO: trip.endTime ? new Date(trip.endTime).toISOString() : null,
      status: trip.status,
      isDemo: Boolean(trip.isDemo),
      statistics: trip.statistics,
      pointsCount: (trip.points || []).length,
      points: trip.points || [],
    },
  };

  return options.prettify ? JSON.stringify(payload, null, 2) : JSON.stringify(payload);
}

/**
 * Export full trip data as JSON
 */
export function exportTripToJSON(trip: Trip, options?: JSONExportOptions): void {
  const jsonContent = generateTripJSON(trip, options);
  const blob = new Blob([jsonContent], { type: 'application/json;charset=utf-8;' });
  triggerFileDownload(blob, getExportFileName(trip, 'json'));
}

/**
 * Generate standard GeoJSON FeatureCollection for GIS software (Google Earth, QGIS, ArcGIS, geojson.io)
 */
export function generateTripGeoJSON(trip: Trip): string {
  const points = trip.points || [];
  const stats = trip.statistics;

  const coordinates = points.map((p) => [
    p.longitude,
    p.latitude,
    typeof p.altitude === 'number' && !isNaN(p.altitude) ? p.altitude : 0,
  ]);

  const features: any[] = [
    {
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates,
      },
      properties: {
        type: 'TripRoute',
        tripId: trip.id,
        tripName: trip.name,
        startTime: new Date(trip.startTime).toISOString(),
        endTime: trip.endTime ? new Date(trip.endTime).toISOString() : null,
        totalDistanceKm: stats.totalDistanceKm,
        durationSeconds: stats.durationSeconds,
        maxSpeedKmh: stats.maxSpeedKmh,
        avgMovingSpeedKmh: stats.avgMovingSpeedKmh,
        stopsCount: stats.stopsCount,
        pointCount: points.length,
      },
    },
  ];

  // Start point
  if (points.length > 0) {
    features.push({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [points[0].longitude, points[0].latitude],
      },
      properties: {
        type: 'TripStart',
        timestamp: new Date(points[0].timestamp).toISOString(),
        name: `${trip.name} - Start`,
      },
    });
  }

  // End point
  if (points.length > 1) {
    const last = points[points.length - 1];
    features.push({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [last.longitude, last.latitude],
      },
      properties: {
        type: 'TripDestination',
        timestamp: new Date(last.timestamp).toISOString(),
        name: `${trip.name} - Destination`,
      },
    });
  }

  // Stop events
  if (stats.stops && stats.stops.length > 0) {
    stats.stops.forEach((s, idx) => {
      features.push({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [s.longitude, s.latitude],
        },
        properties: {
          type: 'VehicleStop',
          stopIndex: idx + 1,
          durationSeconds: s.durationSeconds,
          startTime: new Date(s.startTime).toISOString(),
          endTime: new Date(s.endTime).toISOString(),
        },
      });
    });
  }

  const geoJson = {
    type: 'FeatureCollection',
    metadata: {
      tripId: trip.id,
      tripName: trip.name,
      exportedAt: new Date().toISOString(),
    },
    features,
  };

  return JSON.stringify(geoJson, null, 2);
}

/**
 * Export trip as GeoJSON for GIS applications
 */
export function exportTripToGeoJSON(trip: Trip): void {
  const geoJsonContent = generateTripGeoJSON(trip);
  const blob = new Blob([geoJsonContent], { type: 'application/geo+json;charset=utf-8;' });
  triggerFileDownload(blob, getExportFileName(trip, 'geojson'));
}

/**
 * Computes estimated export sizes for UI previews
 */
export function getTripExportSizeEstimates(trip: Trip): {
  pointsCount: number;
  csvBytes: number;
  jsonBytes: number;
  geoJsonBytes: number;
  formattedCsvSize: string;
  formattedJsonSize: string;
  formattedGeoJsonSize: string;
} {
  const points = trip.points || [];
  const pointsCount = points.length;

  // Typical size approximations
  // CSV ~ 130 bytes per point + 400 bytes header
  const csvBytes = Math.max(1024, pointsCount * 135 + 400);
  // JSON prettified ~ 240 bytes per point + 600 bytes envelope
  const jsonBytes = Math.max(1024, pointsCount * 240 + 700);
  // GeoJSON ~ 90 bytes per point + 1200 bytes features
  const geoJsonBytes = Math.max(1024, pointsCount * 90 + 1200);

  return {
    pointsCount,
    csvBytes,
    jsonBytes,
    geoJsonBytes,
    formattedCsvSize: formatBytes(csvBytes),
    formattedJsonSize: formatBytes(jsonBytes),
    formattedGeoJsonSize: formatBytes(geoJsonBytes),
  };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getExportFileName(trip: Trip, extension: string): string {
  const sanitizedName = trip.name
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 30);
  const dateStr = new Date(trip.startTime).toISOString().slice(0, 10);
  const idShort = trip.id.slice(0, 6);
  return `${sanitizedName}_${dateStr}_${idShort}.${extension}`;
}

function triggerFileDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportTripFullReportHTML(trip: Trip, isArabic = false): void {
  const stats = trip.statistics;
  const title = isArabic ? `تقرير رحلة: ${trip.name}` : `Trip Report: ${trip.name}`;

  const htmlContent = `
<!DOCTYPE html>
<html lang="${isArabic ? 'ar' : 'en'}" dir="${isArabic ? 'rtl' : 'ltr'}">
<head>
  <meta charset="utf-8">
  <title>${title}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 24px; color: #1e293b; background: #fff; }
    h1 { color: #0284c7; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; margin-bottom: 4px; }
    .subtitle { color: #64748b; font-size: 14px; margin-bottom: 24px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px; margin-bottom: 28px; }
    .card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 16px; }
    .card .label { font-size: 12px; color: #64748b; text-transform: uppercase; font-weight: 600; }
    .card .val { font-size: 22px; font-weight: 700; color: #0f172a; margin-top: 4px; }
    table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 13px; }
    th, td { border: 1px solid #e2e8f0; padding: 8px 10px; text-align: left; }
    th { background: #f1f5f9; font-weight: 600; }
    .disclaimer { margin-top: 36px; padding: 12px; background: #fffbeb; border: 1px solid #fef3c7; border-radius: 6px; font-size: 12px; color: #92400e; }
  </style>
</head>
<body>
  <h1>${title}</h1>
  <div class="subtitle">ID: ${trip.id} | ${formatDate(trip.startTime)} | ${formatTime(trip.startTime)} - ${trip.endTime ? formatTime(trip.endTime) : '...'}</div>

  <div class="grid">
    <div class="card"><div class="label">${isArabic ? 'المسافة الكلية' : 'Total Distance'}</div><div class="val">${stats.totalDistanceKm} km</div></div>
    <div class="card"><div class="label">${isArabic ? 'المدة' : 'Duration'}</div><div class="val">${formatDuration(stats.durationSeconds, isArabic)}</div></div>
    <div class="card"><div class="label">${isArabic ? 'أعلى سرعة' : 'Max Speed'}</div><div class="val">${stats.maxSpeedKmh} km/h</div></div>
    <div class="card"><div class="label">${isArabic ? 'متوسط سرعة الحركة' : 'Avg Moving Speed'}</div><div class="val">${stats.avgMovingSpeedKmh} km/h</div></div>
    <div class="card"><div class="label">${isArabic ? 'متوسط السرعة الكلية' : 'Overall Avg Speed'}</div><div class="val">${stats.avgOverallSpeedKmh} km/h</div></div>
    <div class="card"><div class="label">${isArabic ? 'عدد التوقفات' : 'Stops'}</div><div class="val">${stats.stopsCount}</div></div>
    <div class="card"><div class="label">${isArabic ? 'عدد النقاط' : 'GPS Points'}</div><div class="val">${stats.pointsCount}</div></div>
    <div class="card"><div class="label">${isArabic ? 'متوسط الدقة' : 'Avg Accuracy'}</div><div class="val">±${stats.avgAccuracyM} m</div></div>
  </div>

  <h3>${isArabic ? 'عينة من مسار الـ GPS (أول 50 نقطة)' : 'GPS Telemetry Sample (First 50 Points)'}</h3>
  <table>
    <thead>
      <tr>
        <th>#</th>
        <th>${isArabic ? 'الوقت' : 'Time'}</th>
        <th>${isArabic ? 'السرعة (كم/س)' : 'Speed (km/h)'}</th>
        <th>${isArabic ? 'خط العرض' : 'Latitude'}</th>
        <th>${isArabic ? 'خط الطول' : 'Longitude'}</th>
        <th>${isArabic ? 'الدقة (م)' : 'Accuracy (m)'}</th>
        <th>${isArabic ? 'الارتفاع (م)' : 'Altitude (m)'}</th>
      </tr>
    </thead>
    <tbody>
      ${(trip.points || [])
        .slice(0, 50)
        .map(
          (p, idx) => `
        <tr>
          <td>${idx + 1}</td>
          <td>${formatTime(p.timestamp)}</td>
          <td>${p.speedKmh.toFixed(1)}</td>
          <td>${p.latitude.toFixed(6)}</td>
          <td>${p.longitude.toFixed(6)}</td>
          <td>±${p.accuracy.toFixed(1)}</td>
          <td>${p.altitude !== null ? p.altitude.toFixed(1) : '-'}</td>
        </tr>
      `
        )
        .join('')}
    </tbody>
  </table>

  <div class="disclaimer">
    <strong>DISCLAIMER:</strong> Speed data is strictly derived from smartphone GPS signals and is NOT connected to the vehicle ECU / speedometer.
  </div>
</body>
</html>
  `;

  const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8' });
  triggerFileDownload(blob, `report_${trip.id.slice(0, 8)}.html`);
}

export function exportDailyReportsSummaryCSV(reports: DailyReport[]): void {
  const headers = ['date', 'total_trips', 'total_distance_km', 'total_duration_sec', 'max_speed_kmh', 'avg_speed_kmh', 'stops_count'];
  const rows = reports.map((r) => [
    r.dateString,
    r.totalTrips,
    r.totalDistanceKm,
    r.totalDurationSeconds,
    r.maxSpeedKmh,
    r.avgSpeedKmh,
    r.stopsCount,
  ]);

  const csvContent =
    '\uFEFF' +
    [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerFileDownload(blob, `daily_telemetry_summary_${new Date().toISOString().split('T')[0]}.csv`);
}
