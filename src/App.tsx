import React, { useState, useEffect } from 'react';
import { Trip, AppScreen, SpeedSettings } from './types/telemetry';
import { Language, translations } from './services/i18n';
import { dbService } from './services/db';
import { gpsService } from './services/gpsService';
import { createDefaultDemoTrips } from './services/demoData';
import { calculateTripStatistics, calibrateAndTrimTrip } from './services/analytics';
import { DashboardScreen } from './components/dashboard/DashboardScreen';
import { LiveTripScreen } from './components/dashboard/LiveTripScreen';
import { TripHistory } from './components/history/TripHistory';
import { TripDetailsView } from './components/history/TripDetailsView';
import { ReportsView } from './components/reports/ReportsView';
import { SettingsScreen } from './components/settings/SettingsScreen';
import { DateTimeVerificationModal } from './components/verification/DateTimeVerificationModal';
import { PWAInstallButton } from './components/pwa/PWAInstallButton';
import { OfflineIndicator } from './components/pwa/OfflineIndicator';
import { useScreenWakeLock } from './hooks/useScreenWakeLock';
import { backgroundKeepAlive } from './services/backgroundKeepAlive';
import {
  Gauge,
  Navigation,
  History,
  FileText,
  Languages,
  Sparkles,
  Radio,
  Check,
  Sliders,
  Search,
} from 'lucide-react';

const DEFAULT_SPEED_SETTINGS: SpeedSettings = {
  speedAlertEnabled: true,
  speedLimitKmh: 120,
  alertVisualType: 'gauge_glow',
  soundAlertEnabled: false,
  hudTheme: 'default',
  autoStopEnabled: true,
  autoStopMinutes: 3,
};

export default function App() {
  const [language, setLanguage] = useState<Language>('ar'); // Default language: Arabic as requested
  const [currentScreen, setCurrentScreen] = useState<AppScreen>('dashboard');
  const [trips, setTrips] = useState<Trip[]>([]);
  const [activeTrip, setActiveTrip] = useState<Trip | null>(null);
  const [selectedTrip, setSelectedTrip] = useState<Trip | null>(null);
  const [historyDateFilter, setHistoryDateFilter] = useState<string | undefined>(undefined);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [speedSettings, setSpeedSettings] = useState<SpeedSettings>(DEFAULT_SPEED_SETTINGS);
  const [showVerificationModal, setShowVerificationModal] = useState(false);

  // Global wake lock across all screens whenever a trip is recording
  const isTripActive = Boolean(activeTrip && activeTrip.status !== 'paused');
  useScreenWakeLock(isTripActive);

  const t = translations[language];

  // Set document dir & lang attribute when language changes
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  }, [language]);

  // Synchronize global CSS theme variables on document root
  useEffect(() => {
    const theme = speedSettings?.hudTheme || 'default';
    document.documentElement.setAttribute('data-hud-theme', theme);
  }, [speedSettings?.hudTheme]);

  // Load trips and settings from IndexedDB on startup
  useEffect(() => {
    const loadInitialData = async () => {
      // Load saved language
      const savedLang = await dbService.getSetting<Language>('app_lang', 'ar');
      setLanguage(savedLang);

      // Load speed settings
      const savedSpeedSettings = await dbService.getSetting<SpeedSettings>(
        'speed_settings',
        DEFAULT_SPEED_SETTINGS
      );
      if (savedSpeedSettings.autoStopMinutes === 10 || !savedSpeedSettings.autoStopMinutes) {
        savedSpeedSettings.autoStopMinutes = 3;
        await dbService.setSetting('speed_settings', savedSpeedSettings);
      }
      setSpeedSettings(savedSpeedSettings);

      // Load trips
      const storedTrips = await dbService.getAllTrips();
      if (storedTrips.length === 0) {
        // Seed initial realistic demo trips so user can test immediately without driving!
        const defaultTrips = createDefaultDemoTrips();
        for (const tr of defaultTrips) {
          await dbService.saveTrip(tr);
        }
        setTrips(defaultTrips);
      } else {
        // Automatically calibrate runaway idle tails and verify stops count on existing stored trips
        let calibratedCount = 0;
        let totalTrimmedHours = 0;

        const calibratedTrips = storedTrips.map((tr) => {
          let updated = {
            ...tr,
            points: tr.points ? tr.points.map((p) => ({ ...p })) : [],
            statistics: { ...tr.statistics },
          };

          // Check if trip suffered from runaway forgotten end time
          if (updated.status === 'completed' && updated.points && updated.points.length > 2) {
            const calib = calibrateAndTrimTrip(updated);
            if (calib.wasModified) {
              calibratedCount++;
              totalTrimmedHours += Number((calib.trimmedSeconds / 3600).toFixed(1));
              updated = calib.calibratedTrip;
              dbService.saveTrip(updated).catch(() => {});
            }
          }

          if (updated.points && updated.points.length > 5) {
            const recomputed = calculateTripStatistics(updated.points);
            if (recomputed.stopsCount !== updated.statistics.stopsCount) {
              updated = {
                ...updated,
                statistics: recomputed,
              };
              dbService.saveTrip(updated).catch(() => {});
            }
          }
          return updated;
        });

        setTrips(calibratedTrips);

        if (calibratedCount > 0) {
          showToast(
            savedLang === 'ar'
              ? `تم تصحيح موعد نهاية الرحلة السابقة واقتطاع ${totalTrimmedHours.toFixed(1)} ساعة توقف زائدة وإعادة احتساب السرعة والمدة بدقة`
              : `Corrected trip actual end time and trimmed ${totalTrimmedHours.toFixed(1)}h idle tail`
          );
        }
      }

      // Check if there was an active trip or restore interrupted trip from storage
      let ongoing = gpsService.getActiveTrip();
      if (!ongoing) {
        ongoing = await gpsService.restoreOngoingTrip();
      }
      if (ongoing) {
        setActiveTrip({ ...ongoing });
        setCurrentScreen('live');
        showToast(
          savedLang === 'ar'
            ? `تم استئناف الرحلة (${ongoing.statistics.totalDistanceKm} كم) تلقائياً ومتابعة الـ GPS`
            : `Resumed active trip (${ongoing.statistics.totalDistanceKm} km) automatically`
        );
      }
    };

    loadInitialData();
  }, []);

  // Continuous synchronization with GPS Service telemetry & active trip updates
  useEffect(() => {
    const unsub = gpsService.subscribeUpdates((point, currentTrip) => {
      if (currentTrip) {
        setActiveTrip({ ...currentTrip });
      }
    });
    return () => unsub();
  }, []);

  // Sync auto-stop settings with GPS service
  useEffect(() => {
    gpsService.configureAutoStop(
      speedSettings.autoStopEnabled ?? true,
      speedSettings.autoStopMinutes ?? 10
    );
  }, [speedSettings.autoStopEnabled, speedSettings.autoStopMinutes]);

  // Handle automatic trip completion event upon prolonged inactivity
  useEffect(() => {
    const handleTripAutoStopped = async (e: any) => {
      const { trip, minutes } = e.detail;
      const all = await dbService.getAllTrips();
      setTrips(all);
      setActiveTrip(null);
      setSelectedTrip(trip);
      setCurrentScreen('trip-details');
      showToast(
        language === 'ar'
          ? `تم إنهاء وحفظ الرحلة تلقائياً نظراً لتوقف السيارة لأكثر من ${minutes} دقائق`
          : `Trip automatically completed and saved after ${minutes} minutes of vehicle stillness`
      );
    };

    window.addEventListener('gps_trip_autostopped', handleTripAutoStopped);
    return () => {
      window.removeEventListener('gps_trip_autostopped', handleTripAutoStopped);
    };
  }, [language]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleLanguageToggle = async () => {
    const nextLang: Language = language === 'ar' ? 'en' : 'ar';
    setLanguage(nextLang);
    await dbService.setSetting('app_lang', nextLang);
  };

  const handleSaveSpeedSettings = async (newSettings: SpeedSettings) => {
    setSpeedSettings(newSettings);
    await dbService.setSetting('speed_settings', newSettings);
    showToast(t.settingsSavedMsg);
  };

  const handleResumeTrip = async () => {
    backgroundKeepAlive.prepareSync();
    try {
      const ongoing = await gpsService.restoreOngoingTrip();
      if (ongoing) {
        setActiveTrip({ ...ongoing });
        setCurrentScreen('live');
        const refreshed = await dbService.getAllTrips();
        setTrips(refreshed);
        showToast(
          language === 'ar'
            ? `تم استئناف تسجيل الرحلة بنجاح (${ongoing.statistics.totalDistanceKm} كم)`
            : `Resumed trip tracking (${ongoing.statistics.totalDistanceKm} km)`
        );
      } else {
        showToast(language === 'ar' ? 'تعذر استئناف الرحلة' : 'Could not resume trip');
      }
    } catch (err: any) {
      console.error('Failed to resume trip', err);
    }
  };

  const handleStartTrip = async (useSimulation = false) => {
    backgroundKeepAlive.prepareSync();
    try {
      const trip = await gpsService.startTrip(undefined, useSimulation);
      setActiveTrip({ ...trip });
      setCurrentScreen('live');
      const all = await dbService.getAllTrips();
      setTrips(all);
      showToast(language === 'ar' ? 'بدأ تسجيل مسار الـ GPS للرحلة بنجاح' : 'GPS trip recording started');
    } catch (err: any) {
      console.error('Failed to start trip', err);
      showToast(err.message || 'Error starting GPS tracking');
    }
  };

  const handleStopTrip = async () => {
    try {
      const finished = await gpsService.stopTrip();
      setActiveTrip(null);
      if (finished) {
        const all = await dbService.getAllTrips();
        setTrips(all);
        setSelectedTrip(finished);
        setCurrentScreen('trip-details');
        showToast(language === 'ar' ? 'تم إنهاء الرحلة وحفظ البيانات بنجاح' : 'Trip completed and saved');
      } else {
        setCurrentScreen('dashboard');
      }
    } catch (err: any) {
      console.error('Failed to stop trip', err);
    }
  };

  const handleCancelActiveTrip = async () => {
    try {
      await gpsService.cancelActiveTrip();
      setActiveTrip(null);
      const all = await dbService.getAllTrips();
      setTrips(all);
      setCurrentScreen('dashboard');
      showToast(t.discardTripSuccess);
    } catch (err: any) {
      console.error('Failed to cancel trip', err);
    }
  };

  const handleDeleteTrip = async (tripId: string) => {
    await dbService.deleteTrip(tripId);
    const updated = await dbService.getAllTrips();
    setTrips(updated);
    if (selectedTrip?.id === tripId) {
      setSelectedTrip(null);
      setCurrentScreen('history');
    }
    showToast(language === 'ar' ? 'تم حذف الرحلة' : 'Trip deleted');
  };

  const handleDeleteZeroValueTrips = async (tripIds: string[]) => {
    try {
      for (const id of tripIds) {
        await dbService.deleteTrip(id);
      }
      const updated = await dbService.getAllTrips();
      setTrips(updated);
      if (selectedTrip && tripIds.includes(selectedTrip.id)) {
        setSelectedTrip(null);
        setCurrentScreen('history');
      }
      showToast(t.cleanedTripsSuccess);
    } catch (err: any) {
      console.error('Failed to purge zero value trips', err);
    }
  };

  const handleDeleteAllTrips = async () => {
    await dbService.clearAllTrips();
    setTrips([]);
    setSelectedTrip(null);
    setCurrentScreen('dashboard');
    showToast(language === 'ar' ? 'تم مسح جميع الرحلات المخزنة' : 'All trips cleared');
  };

  const handleUpdateTrip = async (updatedTrip: Trip) => {
    setSelectedTrip(updatedTrip);
    setTrips((prev) => prev.map((tr) => (tr.id === updatedTrip.id ? updatedTrip : tr)));
    await dbService.saveTrip(updatedTrip);
    showToast(
      language === 'ar'
        ? 'تم تحديث ومعايرة بيانات الرحلة بنجاح'
        : 'Trip data calibrated and saved successfully'
    );
  };

  const handleLoadDemoData = async () => {
    const demos = createDefaultDemoTrips();
    for (const d of demos) {
      // Offset timestamps slightly so they show up distinctly
      await dbService.saveTrip(d);
    }
    const updated = await dbService.getAllTrips();
    setTrips(updated);
    showToast(t.demoLoadedMsg);
  };

  const handleSelectTrip = (trip: Trip) => {
    setSelectedTrip(trip);
    setCurrentScreen('trip-details');
  };

  const lastTrip = trips.length > 0 ? trips[0] : null;
  const incompleteTrip = !activeTrip
    ? trips.find((tr) => (tr.status === 'recording' || tr.status === 'paused')) || null
    : null;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-cyan-500 selection:text-slate-950">
      {/* Top Application Header */}
      <header className="sticky top-0 z-40 bg-slate-950/85 backdrop-blur-xl border-b border-slate-800/80 px-4 py-3 sm:py-3.5">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          {/* Brand Logo & Name */}
          <div
            onClick={() => setCurrentScreen('dashboard')}
            className="flex items-center gap-2.5 cursor-pointer group"
          >
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-600 via-sky-500 to-indigo-600 p-0.5 shadow-lg shadow-cyan-950/50 group-hover:scale-105 transition-transform">
              <div className="w-full h-full bg-slate-950 rounded-[14px] flex items-center justify-center">
                <Radio className="w-5 h-5 text-cyan-400 animate-pulse" />
              </div>
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-black text-white tracking-tight flex items-center gap-1.5">
                <span>{t.appName}</span>
              </h1>
              <span className="text-[10px] text-slate-400 hidden sm:block">
                {t.appSubtitle}
              </span>
            </div>
          </div>

          {/* Header Controls: PWA Install + Speed Settings + Language Switch */}
          <div className="flex items-center gap-2">
            <PWAInstallButton language={language} />

            {/* Date & Time Verification Quick Button */}
            <button
              onClick={() => setShowVerificationModal(true)}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-cyan-500/40 bg-cyan-950/60 hover:bg-cyan-900/60 text-cyan-300 text-xs font-bold transition active:scale-95 shadow"
              title={t.verifyDateTimeDesc}
            >
              <Search className="w-4 h-4 text-cyan-400" />
              <span className="hidden md:inline">{t.verifyDateTime}</span>
            </button>

            {/* Quick Settings Icon Button */}
            <button
              onClick={() => setCurrentScreen(currentScreen === 'settings' ? 'dashboard' : 'settings')}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-xl border text-xs font-bold transition active:scale-95 ${
                currentScreen === 'settings'
                  ? 'bg-cyan-600 text-white border-cyan-500 shadow-md'
                  : 'bg-slate-900 border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white'
              }`}
              title={t.settings}
            >
              <Sliders className="w-4 h-4 text-cyan-400" />
              <span className="hidden sm:inline">{t.settings}</span>
            </button>

            {/* Language Switch Button */}
            <button
              onClick={handleLanguageToggle}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-xs font-bold text-slate-300 hover:text-white transition active:scale-95"
              title="Toggle Language"
            >
              <Languages className="w-4 h-4 text-cyan-400" />
              <span>{language === 'ar' ? 'English' : 'العربية'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-4 sm:p-6">
        {currentScreen === 'dashboard' && (
          <DashboardScreen
            activeTrip={activeTrip}
            lastTrip={lastTrip}
            language={language}
            onStartTrip={handleStartTrip}
            onStopTrip={handleStopTrip}
            onOpenLiveView={() => setCurrentScreen('live')}
            onSelectTrip={handleSelectTrip}
            onResumeTrip={handleResumeTrip}
            incompleteTrip={incompleteTrip}
            speedSettings={speedSettings}
            onOpenSettings={() => setCurrentScreen('settings')}
            onOpenVerification={() => setShowVerificationModal(true)}
          />
        )}

        {currentScreen === 'live' && activeTrip && (
          <LiveTripScreen
            trip={activeTrip}
            language={language}
            onStopTrip={handleStopTrip}
            onCancelTrip={handleCancelActiveTrip}
            speedSettings={speedSettings}
            onOpenSettings={() => setCurrentScreen('settings')}
          />
        )}

        {currentScreen === 'live' && !activeTrip && (
          <div className="p-8 text-center rounded-3xl bg-slate-900 border border-slate-800 space-y-4 max-w-md mx-auto">
            <p className="text-slate-300 font-bold text-sm">
              {language === 'ar' ? 'لا توجد رحلة قيد التسجيل حالياً.' : 'No active trip currently in progress.'}
            </p>
            {incompleteTrip ? (
              <div className="p-4 rounded-2xl bg-amber-950/40 border border-amber-500/50 space-y-2.5">
                <span className="text-xs text-amber-300 font-semibold block">
                  {language === 'ar'
                    ? `توجد رحلة محفوظة سابقة: "${incompleteTrip.name}" (${incompleteTrip.statistics.totalDistanceKm} كم)`
                    : `Saved unfinished trip found: "${incompleteTrip.name}" (${incompleteTrip.statistics.totalDistanceKm} km)`}
                </span>
                <button
                  onClick={handleResumeTrip}
                  className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-lg transition active:scale-95"
                >
                  {language === 'ar' ? 'استئناف هذه الرحلة ومتابعة التسجيل' : 'Resume Trip Recording'}
                </button>
              </div>
            ) : null}
            <div>
              <button
                onClick={() => handleStartTrip(false)}
                className="px-6 py-3 rounded-2xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs shadow-lg transition active:scale-95"
              >
                {t.startTrip}
              </button>
            </div>
          </div>
        )}

        {currentScreen === 'history' && (
          <TripHistory
            trips={trips}
            language={language}
            onSelectTrip={handleSelectTrip}
            onDeleteTrip={handleDeleteTrip}
            onDeleteAllTrips={handleDeleteAllTrips}
            onDeleteZeroValueTrips={handleDeleteZeroValueTrips}
            onLoadDemoData={handleLoadDemoData}
            initialDateFilter={historyDateFilter}
            onResumeTrip={handleResumeTrip}
            onShowToast={showToast}
          />
        )}

        {currentScreen === 'trip-details' && selectedTrip && (
          <TripDetailsView
            trip={selectedTrip}
            language={language}
            onBack={() => setCurrentScreen('history')}
            onDeleteTrip={handleDeleteTrip}
            onUpdateTrip={handleUpdateTrip}
            onShowToast={showToast}
          />
        )}

        {currentScreen === 'reports' && (
          <ReportsView
            trips={trips}
            language={language}
            onSelectTrip={handleSelectTrip}
            onNavigateToHistory={(dateFilter) => {
              setHistoryDateFilter(dateFilter);
              setCurrentScreen('history');
            }}
          />
        )}

        {currentScreen === 'settings' && (
          <SettingsScreen
            settings={speedSettings}
            language={language}
            onSaveSettings={handleSaveSpeedSettings}
          />
        )}
      </main>

      {/* Floating Offline Indicator */}
      <OfflineIndicator language={language} />

      {/* Toast Alert Notification */}
      {toastMessage && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-2xl bg-slate-900 border border-cyan-500/50 text-white text-xs font-semibold shadow-2xl backdrop-blur-md flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
          <Check className="w-4 h-4 text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Mobile-First Bottom Navigation Bar */}
      <nav className="sticky bottom-0 z-40 bg-slate-950/90 backdrop-blur-xl border-t border-slate-800/80 px-2 py-2">
        <div className="max-w-md mx-auto grid grid-cols-5 gap-1">
          {/* Dashboard Tab */}
          <button
            onClick={() => setCurrentScreen('dashboard')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-2xl transition ${
              currentScreen === 'dashboard'
                ? 'text-cyan-400 bg-cyan-950/40 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Gauge className="w-5 h-5 mb-0.5" />
            <span className="text-[10px]">{t.dashboard}</span>
          </button>

          {/* Live Trip Tab */}
          <button
            onClick={() => {
              if (activeTrip) {
                setCurrentScreen('live');
              } else {
                handleStartTrip(false);
              }
            }}
            className={`relative flex flex-col items-center justify-center py-1.5 rounded-2xl transition ${
              currentScreen === 'live'
                ? 'text-cyan-400 bg-cyan-950/40 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {activeTrip && (
              <span className="absolute top-1.5 right-6 w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
            )}
            <Navigation className="w-5 h-5 mb-0.5" />
            <span className="text-[10px]">{t.liveTrip}</span>
          </button>

          {/* History Tab */}
          <button
            onClick={() => {
              setHistoryDateFilter(undefined);
              setCurrentScreen('history');
            }}
            className={`flex flex-col items-center justify-center py-1.5 rounded-2xl transition ${
              currentScreen === 'history' || currentScreen === 'trip-details'
                ? 'text-cyan-400 bg-cyan-950/40 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <History className="w-5 h-5 mb-0.5" />
            <span className="text-[10px]">{t.tripHistory}</span>
          </button>

          {/* Reports Tab */}
          <button
            onClick={() => setCurrentScreen('reports')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-2xl transition ${
              currentScreen === 'reports'
                ? 'text-cyan-400 bg-cyan-950/40 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileText className="w-5 h-5 mb-0.5" />
            <span className="text-[10px]">{t.reports}</span>
          </button>

          {/* Settings Tab */}
          <button
            onClick={() => setCurrentScreen('settings')}
            className={`flex flex-col items-center justify-center py-1.5 rounded-2xl transition ${
              currentScreen === 'settings'
                ? 'text-cyan-400 bg-cyan-950/40 font-bold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sliders className="w-5 h-5 mb-0.5" />
            <span className="text-[10px]">{t.settings}</span>
          </button>
        </div>
      </nav>

      {/* Global Date & Time Telemetry Verification Modal */}
      {showVerificationModal && (
        <DateTimeVerificationModal
          trips={trips}
          language={language}
          onClose={() => setShowVerificationModal(false)}
          onSelectTrip={(tr) => {
            setShowVerificationModal(false);
            handleSelectTrip(tr);
          }}
        />
      )}
    </div>
  );
}
