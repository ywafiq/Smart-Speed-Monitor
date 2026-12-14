import { SpeedRadar, RadarAlert, RadarSettings, DEFAULT_RADAR_SETTINGS } from '../types/radar';
import { calculateHaversineDistance } from './analytics';

const RADAR_SETTINGS_KEY = 'gps_radar_settings_v1';
const CUSTOM_RADARS_KEY = 'gps_custom_radars_v1';

// Seeded regional radar database (major highways, expressways, ring roads)
const DEFAULT_PRELOADED_RADARS: SpeedRadar[] = [
  // Riyadh Ring Roads & Expressways
  {
    id: 'rd-riyadh-01',
    name: 'رادار طريق الملك فهد - شمال',
    nameEn: 'King Fahd Rd Radar (North)',
    type: 'fixed_camera',
    speedLimitKmh: 100,
    latitude: 24.7136,
    longitude: 46.6753,
    roadName: 'طريق الملك فهد',
    roadNameEn: 'King Fahd Rd',
  },
  {
    id: 'rd-riyadh-02',
    name: 'رادار الدائري الشمالي',
    nameEn: 'Northern Ring Rd Radar',
    type: 'fixed_camera',
    speedLimitKmh: 120,
    latitude: 24.7675,
    longitude: 46.6854,
    roadName: 'الطريق الدائري الشمالي',
    roadNameEn: 'Northern Ring Rd',
  },
  {
    id: 'rd-riyadh-03',
    name: 'رادار الدائري الشرقي - مخرج 9',
    nameEn: 'Eastern Ring Rd - Exit 9',
    type: 'average_speed',
    speedLimitKmh: 120,
    latitude: 24.7742,
    longitude: 46.7451,
    roadName: 'الطريق الدائري الشرقي',
    roadNameEn: 'Eastern Ring Rd',
  },
  {
    id: 'rd-riyadh-04',
    name: 'كاميرا إشارة طريق مكة والتحلية',
    nameEn: 'Makkah Rd & Tahlia Junction',
    type: 'red_light',
    speedLimitKmh: 80,
    latitude: 24.6981,
    longitude: 46.6892,
    roadName: 'تقاطع طريق مكة',
    roadNameEn: 'Makkah Rd Junction',
  },
  {
    id: 'rd-riyadh-05',
    name: 'رادار طريق القصيم السريع',
    nameEn: 'Qassim Expressway Radar',
    type: 'fixed_camera',
    speedLimitKmh: 140,
    latitude: 24.8924,
    longitude: 46.6121,
    roadName: 'طريق القصيم السريع',
    roadNameEn: 'Qassim Expressway',
  },
  {
    id: 'rd-riyadh-06',
    name: 'رادار طريق الملك سلمان',
    nameEn: 'King Salman Rd Radar',
    type: 'fixed_camera',
    speedLimitKmh: 100,
    latitude: 24.8211,
    longitude: 46.6432,
    roadName: 'طريق الملك سلمان',
    roadNameEn: 'King Salman Rd',
  },
  // Dubai Sheikh Zayed Rd & Khail
  {
    id: 'rd-dubai-01',
    name: 'رادار شارع الشيخ زايد - البرشاء',
    nameEn: 'Sheikh Zayed Rd - Al Barsha',
    type: 'fixed_camera',
    speedLimitKmh: 100,
    latitude: 25.1124,
    longitude: 55.2015,
    roadName: 'شارع الشيخ زايد',
    roadNameEn: 'Sheikh Zayed Rd',
  },
  {
    id: 'rd-dubai-02',
    name: 'رادار شارع الخيل السريع',
    nameEn: 'Al Khail Rd Radar',
    type: 'average_speed',
    speedLimitKmh: 100,
    latitude: 25.1432,
    longitude: 55.2412,
    roadName: 'شارع الخيل',
    roadNameEn: 'Al Khail Rd',
  },
  // Cairo Ring Rd & 26th July Mehwar
  {
    id: 'rd-cairo-01',
    name: 'رادار الطريق الدائري - التجمع',
    nameEn: 'Cairo Ring Rd - Tagamoa',
    type: 'fixed_camera',
    speedLimitKmh: 90,
    latitude: 30.0125,
    longitude: 31.4215,
    roadName: 'الطريق الدائري',
    roadNameEn: 'Cairo Ring Rd',
  },
  {
    id: 'rd-cairo-02',
    name: 'رادار محور 26 يوليو',
    nameEn: '26th July Corridor Radar',
    type: 'fixed_camera',
    speedLimitKmh: 90,
    latitude: 30.0541,
    longitude: 31.1428,
    roadName: 'محور 26 يوليو',
    roadNameEn: '26th July Corridor',
  },
  // Jeddah Corniche & Madinah Rd
  {
    id: 'rd-jeddah-01',
    name: 'رادار طريق المدينة المنورة',
    nameEn: 'Madinah Rd Radar',
    type: 'fixed_camera',
    speedLimitKmh: 100,
    latitude: 21.6142,
    longitude: 39.1524,
    roadName: 'طريق المدينة المنورة',
    roadNameEn: 'Madinah Rd',
  },
  {
    id: 'rd-jeddah-02',
    name: 'رادار طريق الحرمين السريع',
    nameEn: 'Haramain Expressway Radar',
    type: 'fixed_camera',
    speedLimitKmh: 120,
    latitude: 21.5428,
    longitude: 39.2215,
    roadName: 'طريق الحرمين',
    roadNameEn: 'Haramain Expressway',
  },
];

class RadarService {
  private settings: RadarSettings;
  private customRadars: SpeedRadar[] = [];
  private lastAlertedRadarId: string | null = null;
  private lastAlertTimestamp = 0;

  constructor() {
    this.settings = this.loadSettings();
    this.customRadars = this.loadCustomRadars();
  }

  loadSettings(): RadarSettings {
    try {
      const stored = localStorage.getItem(RADAR_SETTINGS_KEY);
      if (stored) {
        return { ...DEFAULT_RADAR_SETTINGS, ...JSON.parse(stored) };
      }
    } catch {}
    return { ...DEFAULT_RADAR_SETTINGS };
  }

  saveSettings(settings: RadarSettings) {
    this.settings = settings;
    try {
      localStorage.setItem(RADAR_SETTINGS_KEY, JSON.stringify(settings));
    } catch {}
  }

  getSettings(): RadarSettings {
    return { ...this.settings };
  }

  loadCustomRadars(): SpeedRadar[] {
    try {
      const stored = localStorage.getItem(CUSTOM_RADARS_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch {}
    return [];
  }

  saveCustomRadars(radars: SpeedRadar[]) {
    this.customRadars = radars;
    try {
      localStorage.setItem(CUSTOM_RADARS_KEY, JSON.stringify(radars));
    } catch {}
  }

  getAllRadars(): SpeedRadar[] {
    return [...DEFAULT_PRELOADED_RADARS, ...this.customRadars];
  }

  addCustomRadar(radar: Omit<SpeedRadar, 'id' | 'isCustom'>): SpeedRadar {
    const newRadar: SpeedRadar = {
      ...radar,
      id: `custom-rd-${Date.now()}`,
      isCustom: true,
    };
    const updated = [newRadar, ...this.customRadars];
    this.saveCustomRadars(updated);
    return newRadar;
  }

  deleteCustomRadar(id: string) {
    const updated = this.customRadars.filter((r) => r.id !== id);
    this.saveCustomRadars(updated);
  }

  /**
   * Checks upcoming radars within warning distance of current GPS position
   */
  checkUpcomingRadars(
    latitude: number,
    longitude: number,
    currentSpeedKmh: number,
    heading: number | null
  ): RadarAlert | null {
    if (!this.settings.enabled) return null;

    const all = this.getAllRadars();
    const alertDistance = this.settings.alertDistanceM || 800;

    let nearestAlert: RadarAlert | null = null;
    let minDistance = Infinity;

    for (const radar of all) {
      const distM = calculateHaversineDistance(
        latitude,
        longitude,
        radar.latitude,
        radar.longitude
      );

      if (distM <= alertDistance) {
        // Directional validation if directionBearing is specified
        let isApproaching = true;
        if (heading !== null && radar.directionBearing !== null && radar.directionBearing !== undefined) {
          const diff = Math.abs((heading - radar.directionBearing + 360) % 360);
          const angle = diff > 180 ? 360 - diff : diff;
          // Within 85 degrees heading towards radar direction
          isApproaching = angle < 85;
        }

        if (isApproaching && distM < minDistance) {
          minDistance = distM;
          nearestAlert = {
            radar,
            distanceMeters: Math.round(distM),
            isApproaching: true,
            isExceedingSpeed: currentSpeedKmh > radar.speedLimitKmh,
          };
        }
      }
    }

    return nearestAlert;
  }

  /**
   * Determine if an audio alert should trigger for this radar proximity event
   */
  shouldTriggerAudio(alert: RadarAlert): boolean {
    if (!this.settings.audioAlertEnabled) return false;
    if (this.settings.alertOnSpeedOnly && !alert.isExceedingSpeed) return false;

    const now = Date.now();
    // Allow chime once every 12 seconds for same radar, or immediately if new radar or speed exceeded
    if (this.lastAlertedRadarId === alert.radar.id) {
      if (alert.isExceedingSpeed && now - this.lastAlertTimestamp >= 6000) {
        this.lastAlertTimestamp = now;
        return true;
      }
      if (now - this.lastAlertTimestamp < 12000) {
        return false;
      }
    }

    this.lastAlertedRadarId = alert.radar.id;
    this.lastAlertTimestamp = now;
    return true;
  }
}

export const radarService = new RadarService();
