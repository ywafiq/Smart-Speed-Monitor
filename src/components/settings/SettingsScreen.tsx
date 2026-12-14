import React, { useState } from 'react';
import { SpeedSettings, HUDTheme } from '../../types/telemetry';
import { Language, translations } from '../../services/i18n';
import {
  Sliders,
  AlertOctagon,
  Volume2,
  VolumeX,
  Sparkles,
  Check,
  Eye,
  Shield,
  Gauge,
  HelpCircle,
  Palette,
  Flame,
  Moon,
  Zap,
  Camera,
  Plus,
  Trash2,
  MapPin,
  X,
  Clock,
} from 'lucide-react';
import { audioAlertService } from '../../services/audioAlert';
import { radarService } from '../../services/radarService';

interface Props {
  settings: SpeedSettings;
  language: Language;
  onSaveSettings: (settings: SpeedSettings) => void;
}

export const SettingsScreen: React.FC<Props> = ({
  settings,
  language,
  onSaveSettings,
}) => {
  const [speedAlertEnabled, setSpeedAlertEnabled] = useState(settings.speedAlertEnabled);
  const [speedLimitKmh, setSpeedLimitKmh] = useState(settings.speedLimitKmh);
  const [alertVisualType, setAlertVisualType] = useState(settings.alertVisualType);
  const [soundAlertEnabled, setSoundAlertEnabled] = useState(settings.soundAlertEnabled);
  const [hudTheme, setHudTheme] = useState<HUDTheme>(settings.hudTheme || 'default');
  const [autoStopEnabled, setAutoStopEnabled] = useState(settings.autoStopEnabled ?? true);
  const [autoStopMinutes, setAutoStopMinutes] = useState(settings.autoStopMinutes ?? 10);
  const [hasSaved, setHasSaved] = useState(false);

  // Radar Settings
  const [radarSettings, setRadarSettings] = useState(radarService.getSettings());
  const [customRadars, setCustomRadars] = useState(radarService.loadCustomRadars());
  const [showAddRadarModal, setShowAddRadarModal] = useState(false);
  const [newRadarName, setNewRadarName] = useState('');
  const [newRadarSpeed, setNewRadarSpeed] = useState(100);
  const [newRadarLat, setNewRadarLat] = useState('');
  const [newRadarLng, setNewRadarLng] = useState('');
  const [newRadarRoad, setNewRadarRoad] = useState('');

  const t = translations[language];

  // Instantly apply HUD theme to documentElement so user sees real-time changes
  const handleSelectTheme = (theme: HUDTheme) => {
    setHudTheme(theme);
    document.documentElement.setAttribute('data-hud-theme', theme);
  };

  const handleSave = () => {
    const newSettings: SpeedSettings = {
      speedAlertEnabled,
      speedLimitKmh,
      alertVisualType,
      soundAlertEnabled,
      hudTheme,
      autoStopEnabled,
      autoStopMinutes,
    };
    onSaveSettings(newSettings);
    radarService.saveSettings(radarSettings);
    setHasSaved(true);
    setTimeout(() => setHasSaved(false), 3000);
  };

  const handleAddCustomRadar = (e: React.FormEvent) => {
    e.preventDefault();
    const lat = parseFloat(newRadarLat);
    const lng = parseFloat(newRadarLng);
    if (isNaN(lat) || isNaN(lng) || !newRadarName.trim()) return;

    radarService.addCustomRadar({
      name: newRadarName.trim(),
      type: 'fixed_camera',
      speedLimitKmh: newRadarSpeed,
      latitude: lat,
      longitude: lng,
      roadName: newRadarRoad.trim() || undefined,
    });

    setCustomRadars(radarService.loadCustomRadars());
    setShowAddRadarModal(false);
    setNewRadarName('');
    setNewRadarLat('');
    setNewRadarLng('');
    setNewRadarRoad('');
  };

  const handleDeleteCustomRadar = (id: string) => {
    radarService.deleteCustomRadar(id);
    setCustomRadars(radarService.loadCustomRadars());
  };

  const handlePresetSelect = (limit: number) => {
    setSpeedLimitKmh(limit);
    setSpeedAlertEnabled(true);
  };

  const testAudioChime = () => {
    audioAlertService.playSubtleChime();
  };

  return (
    <div className="space-y-5 pb-20 animate-in fade-in max-w-2xl mx-auto">
      {/* Top Header Card */}
      <div className="bg-slate-900 border border-slate-800 p-5 rounded-3xl shadow-xl flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-cyan-950 text-cyan-400 border border-cyan-800/60 flex items-center justify-center">
            <Sliders className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-black text-white">{t.settings}</h2>
            <p className="text-xs text-slate-400">{t.speedLimitAlert}</p>
          </div>
        </div>

        <button
          onClick={handleSave}
          className="flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold shadow-lg shadow-cyan-950/50 transition active:scale-95"
        >
          <Check className="w-4 h-4" />
          <span>{hasSaved ? t.settingsSavedMsg : t.saveSettings}</span>
        </button>
      </div>

      {/* HUD Visual Theme Selection Card */}
      <div className="bg-slate-900 border border-slate-800 p-5 rounded-3xl shadow-xl space-y-4">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Palette className="w-4 h-4 text-cyan-400" />
              <h3 className="text-sm font-bold text-white">{t.hudThemeTitle}</h3>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed max-w-md">
              {t.hudThemeSubtitle}
            </p>
          </div>

          <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
            CSS Variables
          </span>
        </div>

        {/* Theme Cards Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          {/* Default / Cyber Cyan */}
          <div
            onClick={() => handleSelectTheme('default')}
            className={`p-3.5 rounded-2xl border cursor-pointer transition-all duration-200 relative overflow-hidden ${
              hudTheme === 'default'
                ? 'bg-slate-950 border-cyan-500 ring-2 ring-cyan-500/40 shadow-lg shadow-cyan-950/40'
                : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded-full bg-cyan-400 shadow-[0_0_10px_rgba(6,182,212,0.8)]" />
                <span className="text-xs font-bold text-white">{t.themeDefault}</span>
              </div>
              {hudTheme === 'default' && (
                <div className="w-5 h-5 rounded-full bg-cyan-500 text-slate-950 flex items-center justify-center">
                  <Check className="w-3 h-3 stroke-[3]" />
                </div>
              )}
            </div>

            <p className="text-[11px] text-slate-400 leading-normal mb-2.5">
              {t.themeDefaultDesc}
            </p>

            {/* Mini HUD Preview Strip */}
            <div className="flex items-center gap-1.5 p-2 rounded-xl bg-slate-900 border border-slate-800">
              <div className="w-6 h-6 rounded-lg bg-cyan-950 flex items-center justify-center text-cyan-400 text-[10px] font-black font-mono">
                85
              </div>
              <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div className="h-full bg-gradient-to-r from-emerald-400 via-cyan-400 to-rose-400 w-3/4 rounded-full" />
              </div>
              <span className="text-[9px] font-mono text-cyan-400">km/h</span>
            </div>
          </div>

          {/* Racing Mode */}
          <div
            onClick={() => handleSelectTheme('racing')}
            className={`p-3.5 rounded-2xl border cursor-pointer transition-all duration-200 relative overflow-hidden ${
              hudTheme === 'racing'
                ? 'bg-[#120606] border-rose-500 ring-2 ring-rose-500/40 shadow-lg shadow-rose-950/50'
                : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded-full bg-rose-500 shadow-[0_0_10px_rgba(239,68,68,0.9)]" />
                <span className="text-xs font-bold text-white flex items-center gap-1">
                  <span>{t.themeRacing}</span>
                  <Flame className="w-3.5 h-3.5 text-rose-500 fill-rose-500/30" />
                </span>
              </div>
              {hudTheme === 'racing' && (
                <div className="w-5 h-5 rounded-full bg-rose-500 text-white flex items-center justify-center">
                  <Check className="w-3 h-3 stroke-[3]" />
                </div>
              )}
            </div>

            <p className="text-[11px] text-slate-400 leading-normal mb-2.5">
              {t.themeRacingDesc}
            </p>

            {/* Mini HUD Preview Strip */}
            <div className="flex items-center gap-1.5 p-2 rounded-xl bg-black border border-rose-900/60">
              <div className="w-6 h-6 rounded-lg bg-rose-950 flex items-center justify-center text-yellow-300 text-[10px] font-black font-mono">
                135
              </div>
              <div className="flex-1 h-1.5 rounded-full bg-rose-950/80 overflow-hidden">
                <div className="h-full bg-gradient-to-r from-yellow-400 via-rose-500 to-red-600 w-5/6 rounded-full" />
              </div>
              <span className="text-[9px] font-mono text-rose-400 font-bold">RACE</span>
            </div>
          </div>

          {/* Night Mode */}
          <div
            onClick={() => handleSelectTheme('night')}
            className={`p-3.5 rounded-2xl border cursor-pointer transition-all duration-200 relative overflow-hidden ${
              hudTheme === 'night'
                ? 'bg-[#140a04] border-amber-500 ring-2 ring-amber-500/40 shadow-lg shadow-amber-950/50'
                : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded-full bg-amber-500 shadow-[0_0_10px_rgba(245,158,11,0.8)]" />
                <span className="text-xs font-bold text-white flex items-center gap-1">
                  <span>{t.themeNight}</span>
                  <Moon className="w-3.5 h-3.5 text-amber-400" />
                </span>
              </div>
              {hudTheme === 'night' && (
                <div className="w-5 h-5 rounded-full bg-amber-500 text-slate-950 flex items-center justify-center">
                  <Check className="w-3 h-3 stroke-[3]" />
                </div>
              )}
            </div>

            <p className="text-[11px] text-slate-400 leading-normal mb-2.5">
              {t.themeNightDesc}
            </p>

            {/* Mini HUD Preview Strip */}
            <div className="flex items-center gap-1.5 p-2 rounded-xl bg-black border border-amber-950">
              <div className="w-6 h-6 rounded-lg bg-amber-950/80 flex items-center justify-center text-amber-300 text-[10px] font-black font-mono">
                90
              </div>
              <div className="flex-1 h-1.5 rounded-full bg-amber-950/60 overflow-hidden">
                <div className="h-full bg-gradient-to-r from-amber-600 to-orange-500 w-3/5 rounded-full" />
              </div>
              <span className="text-[9px] font-mono text-amber-400">OLED</span>
            </div>
          </div>

          {/* Cyber Emerald */}
          <div
            onClick={() => handleSelectTheme('cyber')}
            className={`p-3.5 rounded-2xl border cursor-pointer transition-all duration-200 relative overflow-hidden ${
              hudTheme === 'cyber'
                ? 'bg-[#04140d] border-emerald-500 ring-2 ring-emerald-500/40 shadow-lg shadow-emerald-950/50'
                : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.8)]" />
                <span className="text-xs font-bold text-white flex items-center gap-1">
                  <span>{t.themeCyber}</span>
                  <Zap className="w-3.5 h-3.5 text-emerald-400" />
                </span>
              </div>
              {hudTheme === 'cyber' && (
                <div className="w-5 h-5 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center">
                  <Check className="w-3 h-3 stroke-[3]" />
                </div>
              )}
            </div>

            <p className="text-[11px] text-slate-400 leading-normal mb-2.5">
              {t.themeCyberDesc}
            </p>

            {/* Mini HUD Preview Strip */}
            <div className="flex items-center gap-1.5 p-2 rounded-xl bg-black border border-emerald-950">
              <div className="w-6 h-6 rounded-lg bg-emerald-950 flex items-center justify-center text-emerald-300 text-[10px] font-black font-mono">
                110
              </div>
              <div className="flex-1 h-1.5 rounded-full bg-emerald-950/60 overflow-hidden">
                <div className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 w-4/5 rounded-full" />
              </div>
              <span className="text-[9px] font-mono text-emerald-400">NEON</span>
            </div>
          </div>
        </div>
      </div>

      {/* Speed Alert Toggle & Threshold Configuration */}
      <div className="bg-slate-900 border border-slate-800 p-5 rounded-3xl shadow-xl space-y-6">
        {/* Main Toggle Switch */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-800/80">
          <div className="space-y-1 pr-2 rtl:pr-0 rtl:pl-2">
            <label className="text-sm font-bold text-white flex items-center gap-2 cursor-pointer">
              <AlertOctagon className="w-4 h-4 text-rose-400" />
              <span>{t.speedAlertEnabled}</span>
            </label>
            <p className="text-xs text-slate-400 leading-relaxed max-w-md">
              {t.speedLimitHelp}
            </p>
          </div>

          <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
            <input
              type="checkbox"
              checked={speedAlertEnabled}
              onChange={(e) => setSpeedAlertEnabled(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-12 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-6 rtl:peer-checked:after:-translate-x-6 peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[3px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-cyan-600"></div>
          </label>
        </div>

        {/* Speed Threshold Value Slider */}
        <div className={`space-y-3 transition-opacity ${speedAlertEnabled ? 'opacity-100' : 'opacity-40 pointer-events-none'}`}>
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              <Gauge className="w-4 h-4 text-cyan-400" />
              <span>{t.speedLimitThreshold}</span>
            </span>
            <div className="flex items-baseline gap-1 bg-slate-950 px-3.5 py-1.5 rounded-2xl border border-slate-800 font-mono-numbers">
              <span className="text-2xl font-black text-rose-400">{speedLimitKmh}</span>
              <span className="text-xs text-slate-400">{t.kmh}</span>
            </div>
          </div>

          {/* Slider input */}
          <input
            type="range"
            min={20}
            max={180}
            step={5}
            value={speedLimitKmh}
            onChange={(e) => setSpeedLimitKmh(Number(e.target.value))}
            className="w-full accent-cyan-500 cursor-pointer h-2 bg-slate-950 rounded-lg"
          />

          <div className="flex justify-between text-[10px] text-slate-500 font-mono">
            <span>20 {t.kmh}</span>
            <span>60 {t.kmh}</span>
            <span>100 {t.kmh}</span>
            <span>140 {t.kmh}</span>
            <span>180 {t.kmh}</span>
          </div>

          {/* Quick Preset Buttons */}
          <div className="space-y-1.5 pt-2">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
              {t.presetsTitle}
            </span>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handlePresetSelect(50)}
                className={`py-2 px-2.5 rounded-2xl border text-xs font-semibold transition ${
                  speedLimitKmh === 50
                    ? 'bg-cyan-950 border-cyan-500 text-cyan-300'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                {t.cityLimit}
              </button>
              <button
                type="button"
                onClick={() => handlePresetSelect(80)}
                className={`py-2 px-2.5 rounded-2xl border text-xs font-semibold transition ${
                  speedLimitKmh === 80
                    ? 'bg-cyan-950 border-cyan-500 text-cyan-300'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                {t.highwayLimit}
              </button>
              <button
                type="button"
                onClick={() => handlePresetSelect(120)}
                className={`py-2 px-2.5 rounded-2xl border text-xs font-semibold transition ${
                  speedLimitKmh === 120
                    ? 'bg-cyan-950 border-cyan-500 text-cyan-300'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                {t.expressLimit}
              </button>
            </div>
          </div>
        </div>

        {/* Visual Alert Style Selection */}
        <div className={`space-y-3 pt-4 border-t border-slate-800/80 transition-opacity ${speedAlertEnabled ? 'opacity-100' : 'opacity-40 pointer-events-none'}`}>
          <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
            <Eye className="w-4 h-4 text-indigo-400" />
            <span>{t.alertVisualType}</span>
          </span>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {/* Gauge Glow */}
            <div
              onClick={() => setAlertVisualType('gauge_glow')}
              className={`p-3 rounded-2xl border cursor-pointer transition ${
                alertVisualType === 'gauge_glow'
                  ? 'bg-cyan-950/70 border-cyan-500 text-white shadow-lg'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-bold mb-1">
                <span>{t.alertTypeGaugeGlow}</span>
                {alertVisualType === 'gauge_glow' && <Check className="w-4 h-4 text-cyan-400" />}
              </div>
              <p className="text-[10px] text-slate-400">
                {language === 'ar' ? 'توهج العداد باللون القرمزي مع تحول أيقونة السرعة للون التنبيه' : 'Gauge dial pulses crimson with high-contrast badge change.'}
              </p>
            </div>

            {/* Screen Border Pulse */}
            <div
              onClick={() => setAlertVisualType('border_pulse')}
              className={`p-3 rounded-2xl border cursor-pointer transition ${
                alertVisualType === 'border_pulse'
                  ? 'bg-cyan-950/70 border-cyan-500 text-white shadow-lg'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-bold mb-1">
                <span>{t.alertTypeBorderPulse}</span>
                {alertVisualType === 'border_pulse' && <Check className="w-4 h-4 text-cyan-400" />}
              </div>
              <p className="text-[10px] text-slate-400">
                {language === 'ar' ? 'نبض هادئ يحيط بإطار العداد دون تشتيت الانتباه' : 'Subtle crimson glow pulsing around the gauge container.'}
              </p>
            </div>

            {/* Full Screen Flash */}
            <div
              onClick={() => setAlertVisualType('full_flash')}
              className={`p-3 rounded-2xl border cursor-pointer transition ${
                alertVisualType === 'full_flash'
                  ? 'bg-cyan-950/70 border-cyan-500 text-white shadow-lg'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-bold mb-1">
                <span>{t.alertTypeFullFlash}</span>
                {alertVisualType === 'full_flash' && <Check className="w-4 h-4 text-cyan-400" />}
              </div>
              <p className="text-[10px] text-slate-400">
                {language === 'ar' ? 'وميض محيطي خفيف جداً يظهر على حواف الشاشة' : 'Soft ambient screen illumination flash for high peripheral visibility.'}
              </p>
            </div>
          </div>
        </div>

        {/* Optional Audio Chime Toggle */}
        <div className={`flex items-center justify-between pt-4 border-t border-slate-800/80 transition-opacity ${speedAlertEnabled ? 'opacity-100' : 'opacity-40 pointer-events-none'}`}>
          <div className="space-y-0.5">
            <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
              {soundAlertEnabled ? (
                <Volume2 className="w-4 h-4 text-emerald-400" />
              ) : (
                <VolumeX className="w-4 h-4 text-slate-500" />
              )}
              <span>{t.soundAlertToggle}</span>
            </span>
            <p className="text-[11px] text-slate-400">
              {t.soundAlertHelp}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {soundAlertEnabled && (
              <button
                type="button"
                onClick={testAudioChime}
                className="px-2.5 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 text-[11px] font-semibold transition"
              >
                {language === 'ar' ? 'تجربة النغمة' : 'Test Chime'}
              </button>
            )}

            <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
              <input
                type="checkbox"
                checked={soundAlertEnabled}
                onChange={(e) => setSoundAlertEnabled(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-10 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-5 rtl:peer-checked:after:-translate-x-5 peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600"></div>
            </label>
          </div>
        </div>
      </div>

      {/* Speed Cameras & Radars Advance Warning Section */}
      <div className="bg-[var(--hud-bg-card,#0f172a)] border border-[var(--hud-border-card,#1e293b)] p-5 rounded-3xl shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-rose-500/20 text-rose-400 flex items-center justify-center border border-rose-500/40">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-white">{t.radarAlertsTitle}</h3>
              <p className="text-[11px] text-slate-400">{t.radarAlertsDesc}</p>
            </div>
          </div>

          <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
            <input
              type="checkbox"
              checked={radarSettings.enabled}
              onChange={(e) =>
                setRadarSettings({ ...radarSettings, enabled: e.target.checked })
              }
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-5 rtl:peer-checked:after:-translate-x-5 peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-rose-600"></div>
          </label>
        </div>

        {radarSettings.enabled && (
          <div className="space-y-4 pt-2 border-t border-slate-800/80 animate-in fade-in">
            {/* Advance Alert Distance Selector */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-slate-300 flex items-center justify-between">
                <span>{t.radarAdvanceDistance}</span>
                <span className="font-mono text-cyan-400 font-black">{radarSettings.alertDistanceM} {t.meter}</span>
              </span>
              <div className="grid grid-cols-4 gap-2">
                {[500, 800, 1000, 1500].map((dist) => (
                  <button
                    key={dist}
                    type="button"
                    onClick={() => setRadarSettings({ ...radarSettings, alertDistanceM: dist })}
                    className={`py-2 rounded-xl text-xs font-bold border transition ${
                      radarSettings.alertDistanceM === dist
                        ? 'bg-rose-950/80 border-rose-500 text-rose-300 shadow-md'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:border-slate-700'
                    }`}
                  >
                    {dist} {t.meter}
                  </button>
                ))}
              </div>
            </div>

            {/* Radar Sound Alert Toggle */}
            <div className="flex items-center justify-between pt-2 border-t border-slate-800/60">
              <div className="space-y-0.5">
                <span className="text-xs font-bold text-slate-300">{t.radarAudioAlert}</span>
                <p className="text-[10px] text-slate-400">
                  {language === 'ar' ? 'نغمة صوتية ثنائية مميزة عند دخول نطاق الرادار' : 'Two-tone distinctive chime when entering radar zone'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => audioAlertService.playRadarWarningChime()}
                  className="px-2 py-1 rounded-xl bg-slate-800 hover:bg-slate-700 text-rose-300 text-[10px] font-bold transition"
                >
                  {language === 'ar' ? 'تجربة الصوت' : 'Test Sound'}
                </button>
                <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
                  <input
                    type="checkbox"
                    checked={radarSettings.audioAlertEnabled}
                    onChange={(e) =>
                      setRadarSettings({ ...radarSettings, audioAlertEnabled: e.target.checked })
                    }
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-800 rounded-full peer peer-checked:after:translate-x-4 rtl:peer-checked:after:-translate-x-4 peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 peer-checked:bg-emerald-600"></div>
                </label>
              </div>
            </div>

            {/* Show on Map Toggle */}
            <div className="flex items-center justify-between pt-2 border-t border-slate-800/60">
              <span className="text-xs font-bold text-slate-300">{t.radarShowOnMap}</span>
              <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
                <input
                  type="checkbox"
                  checked={radarSettings.showOnMap}
                  onChange={(e) =>
                    setRadarSettings({ ...radarSettings, showOnMap: e.target.checked })
                  }
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-800 rounded-full peer peer-checked:after:translate-x-4 rtl:peer-checked:after:-translate-x-4 peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 peer-checked:bg-cyan-600"></div>
              </label>
            </div>

            {/* Custom Radars Manager */}
            <div className="pt-2 border-t border-slate-800/60 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-300">
                  {language === 'ar' ? `الرادارات المخصصة (${customRadars.length})` : `Custom Radars (${customRadars.length})`}
                </span>
                <button
                  type="button"
                  onClick={() => setShowAddRadarModal(true)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold shadow transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t.addRadar}</span>
                </button>
              </div>

              {customRadars.length > 0 && (
                <div className="space-y-1.5 max-h-40 overflow-y-auto pt-1">
                  {customRadars.map((r) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between p-2 rounded-xl bg-slate-900 border border-slate-800 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-rose-600 text-white font-black text-[10px] flex items-center justify-center">
                          {r.speedLimitKmh}
                        </span>
                        <div>
                          <div className="font-bold text-white">{r.name}</div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {r.latitude.toFixed(4)}, {r.longitude.toFixed(4)}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomRadar(r.id)}
                        className="p-1 rounded-lg text-rose-400 hover:bg-rose-950/50"
                        title="Delete radar"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Add Custom Radar Modal */}
      {showAddRadarModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-in fade-in">
          <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-slate-700 p-6 shadow-2xl space-y-4 text-start">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-rose-400 font-black">
                <Camera className="w-5 h-5" />
                <span>{t.addRadar}</span>
              </div>
              <button
                type="button"
                onClick={() => setShowAddRadarModal(false)}
                className="p-1 rounded-lg bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddCustomRadar} className="space-y-3 text-xs">
              <div>
                <label className="text-slate-300 font-bold block mb-1">
                  {language === 'ar' ? 'اسم الرادار / الموقع' : 'Radar Name / Location'}
                </label>
                <input
                  type="text"
                  required
                  placeholder={language === 'ar' ? 'مثال: رادار طريق المطار' : 'e.g. Airport Rd Radar'}
                  value={newRadarName}
                  onChange={(e) => setNewRadarName(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white outline-none focus:border-rose-500"
                />
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">
                  {language === 'ar' ? 'السرعة المحددة (كم/س)' : 'Speed Limit (km/h)'}
                </label>
                <input
                  type="number"
                  min={30}
                  max={160}
                  step={10}
                  required
                  value={newRadarSpeed}
                  onChange={(e) => setNewRadarSpeed(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono outline-none focus:border-rose-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-300 font-bold block mb-1">
                    {language === 'ar' ? 'خط العرض (Latitude)' : 'Latitude'}
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    placeholder="24.7136"
                    value={newRadarLat}
                    onChange={(e) => setNewRadarLat(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono text-[11px] outline-none focus:border-rose-500"
                  />
                </div>
                <div>
                  <label className="text-slate-300 font-bold block mb-1">
                    {language === 'ar' ? 'خط الطول (Longitude)' : 'Longitude'}
                  </label>
                  <input
                    type="number"
                    step="any"
                    required
                    placeholder="46.6753"
                    value={newRadarLng}
                    onChange={(e) => setNewRadarLng(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono text-[11px] outline-none focus:border-rose-500"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-300 font-bold block mb-1">
                  {language === 'ar' ? 'اسم الطريق (اختياري)' : 'Road Name (Optional)'}
                </label>
                <input
                  type="text"
                  placeholder={language === 'ar' ? 'مثال: طريق الملك خالد' : 'e.g. King Khalid Rd'}
                  value={newRadarRoad}
                  onChange={(e) => setNewRadarRoad(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white outline-none focus:border-rose-500"
                />
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddRadarModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 text-slate-300 font-bold"
                >
                  {t.cancel}
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold shadow"
                >
                  {language === 'ar' ? 'حفظ الرادار' : 'Save Radar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Auto-Stop Inactivity Settings Card */}
      <div className="bg-[var(--hud-bg-card,#0f172a)] border border-[var(--hud-border-card,#1e293b)] p-5 rounded-3xl shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center border border-amber-500/40">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-white">{t.autoStopTripTitle}</h3>
              <p className="text-[11px] text-slate-400">{t.autoStopTripDesc}</p>
            </div>
          </div>

          <label className="relative inline-flex items-center cursor-pointer flex-shrink-0">
            <input
              type="checkbox"
              checked={autoStopEnabled}
              onChange={(e) => setAutoStopEnabled(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-5 rtl:peer-checked:after:-translate-x-5 peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-amber-600"></div>
          </label>
        </div>

        {autoStopEnabled && (
          <div className="space-y-3 pt-3 border-t border-slate-800/80 animate-in fade-in">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-semibold">{t.autoStopTripMinutes}</span>
              <span className="font-mono font-bold text-amber-400">{autoStopMinutes} {t.autoStopTripMinutesOption}</span>
            </div>

            {/* Quick minute options: 1, 2, 3, 5, 10 minutes */}
            <div className="grid grid-cols-5 gap-1.5">
              {[1, 2, 3, 5, 10].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setAutoStopMinutes(mins)}
                  className={`py-2 px-1 rounded-xl text-xs font-bold transition border text-center ${
                    autoStopMinutes === mins
                      ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-md font-extrabold'
                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <span>{mins}</span>
                  <span className="block text-[9px] font-normal opacity-80">
                    {mins === 3 ? (language === 'ar' ? 'موصى به' : 'Rec') : t.autoStopTripMinutesOption}
                  </span>
                </button>
              ))}
            </div>

            <p className="text-[10px] text-slate-500 leading-normal">
              {language === 'ar'
                ? '💡 عند الوصول لوجهتك وركن السيارة ونسيان الضغط على "إنهاء الرحلة"، يقوم التطبيق تلقائياً بحفظ الرحلة وإنهاء التسجيل بعد انقضاء هذه المدة دون قيادة.'
                : '💡 If you arrive at your destination and forget to stop tracking, the app will automatically finalize and save your trip after this stationary period.'}
            </p>
          </div>
        )}
      </div>

      {/* Save Button Large */}
      <button
        onClick={handleSave}
        className="w-full py-4 rounded-3xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white font-black text-sm shadow-xl shadow-cyan-950/60 transition active:scale-95 flex items-center justify-center gap-2"
      >
        <Check className="w-5 h-5" />
        <span>{hasSaved ? t.settingsSavedMsg : t.saveSettings}</span>
      </button>

      {/* Legal & Safety reminder */}
      <div className="p-4 rounded-3xl bg-slate-900/60 border border-slate-800 text-[11px] text-slate-400 leading-relaxed flex items-start gap-2.5">
        <Shield className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
        <span>{t.ecuDisclaimer}</span>
      </div>
    </div>
  );
};
