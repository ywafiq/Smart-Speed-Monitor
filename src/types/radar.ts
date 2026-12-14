export type RadarType = 'fixed_camera' | 'red_light' | 'mobile_radar' | 'average_speed';

export interface SpeedRadar {
  id: string;
  name: string;
  nameEn?: string;
  type: RadarType;
  speedLimitKmh: number;
  latitude: number;
  longitude: number;
  roadName?: string;
  roadNameEn?: string;
  directionBearing?: number | null; // null for both directions, or 0-360 deg
  isCustom?: boolean;
}

export interface RadarAlert {
  radar: SpeedRadar;
  distanceMeters: number;
  isApproaching: boolean;
  isExceedingSpeed: boolean;
}

export interface RadarSettings {
  enabled: boolean;
  alertDistanceM: number; // e.g. 500, 800, 1000, 1500 meters
  audioAlertEnabled: boolean;
  showOnMap: boolean;
  alertOnSpeedOnly: boolean; // only sound alert if exceeding camera limit
}

export const DEFAULT_RADAR_SETTINGS: RadarSettings = {
  enabled: true,
  alertDistanceM: 800, // 800 meters advance warning
  audioAlertEnabled: true,
  showOnMap: true,
  alertOnSpeedOnly: false,
};
