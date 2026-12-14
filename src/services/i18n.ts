export type Language = 'ar' | 'en';

export interface Translations {
  appName: string;
  appSubtitle: string;
  dashboard: string;
  liveTrip: string;
  tripHistory: string;
  tripDetails: string;
  speedAnalysis: string;
  reports: string;
  settings: string;
  mapMode: string;

  // Telemetry HUD
  currentSpeed: string;
  maxSpeed: string;
  avgSpeed: string;
  avgMovingSpeed: string;
  distance: string;
  duration: string;
  movingTime: string;
  stoppedTime: string;
  stops: string;
  gpsStatus: string;
  gpsAccuracy: string;
  altitude: string;
  altitudeHelp: string;
  heading: string;
  currentLocation: string;
  pointsRecorded: string;
  hideMap: string;
  showMap: string;
  speedFocusNotice: string;

  // Radars & Speed Cameras
  radarAlertsTitle: string;
  radarAlertsDesc: string;
  radarAdvanceDistance: string;
  radarAudioAlert: string;
  radarShowOnMap: string;
  addRadar: string;
  verifyDateTime: string;
  verifyDateTimeDesc: string;
  radarDetected: string;
  radarSpeedLimit: string;

  // Actions
  startTrip: string;
  stopTrip: string;
  resumeTrip: string;
  pauseTrip: string;
  confirmStopTitle: string;
  confirmStopMsg: string;
  confirmStopYes: string;
  cancel: string;
  deleteTrip: string;
  deleteTripConfirm: string;
  deleteAllTrips: string;
  deleteAllTripsConfirm: string;
  discardTrip: string;
  discardTripConfirmTitle: string;
  discardTripConfirmMsg: string;
  discardTripSuccess: string;
  cleanZeroValueTrips: string;
  cleanZeroValueTripsConfirm: string;
  cleanZeroValueTripsNone: string;
  cleanedTripsSuccess: string;
  zeroValueBadge: string;
  zeroValueHelp: string;
  exportCsv: string;
  exportJson: string;
  exportReport: string;
  exportTripModalTitle: string;
  exportTripModalDesc: string;
  exportCsvDesc: string;
  exportJsonDesc: string;
  exportGeoJson: string;
  exportGeoJsonDesc: string;
  exportSummaryHeader: string;
  exportSuccessToast: string;
  exportCopyClipboard: string;
  exportCopiedSuccess: string;
  exportPointsCount: string;
  exportApproxSize: string;
  exportFormatOptions: string;
  exportRawTabular: string;
  exportIncludeSummary: string;
  exportPrettifiedJson: string;
  exportMinifiedJson: string;
  downloadNow: string;
  viewDetails: string;
  close: string;
  filter: string;
  loadDemoData: string;
  demoLoadedMsg: string;

  // Accuracy labels
  accExcellent: string;
  accGood: string;
  accModerate: string;
  accPoor: string;
  accWarningTitle: string;
  accWarningMsg: string;

  // Filters
  filterAll: string;
  filterToday: string;
  filterYesterday: string;
  filter7Days: string;
  filter30Days: string;
  filterCustom: string;
  startDate: string;
  endDate: string;
  noTripsFound: string;
  recordingTripBanner: string;

  // Speed Timeline & Interval Analysis
  speedTimeline: string;
  selectInterval: string;
  intervalStart: string;
  intervalEnd: string;
  intervalStats: string;
  minSpeed: string;
  segmentDistance: string;
  segmentStops: string;
  resetInterval: string;
  hoverPointInfo: string;

  // Reports
  dailyReports: string;
  totalTripsCount: string;
  totalDistanceDriven: string;
  totalDrivingTime: string;
  highestSpeedRecorded: string;
  periodSummary: string;
  selectPeriod: string;
  singleDay: string;
  multiDays: string;
  allTime: string;
  viewTripsForDay: string;
  hideTrips: string;
  viewInHistory: string;
  tripsOnDate: string;
  clickToExpandDay: string;

  // Units
  kmh: string;
  mps: string;
  km: string;
  meter: string;
  seconds: string;
  minutes: string;
  hours: string;

  // Speed Limit Alert & Settings
  speedLimitAlert: string;
  speedLimitThreshold: string;
  speedLimitHelp: string;
  speedAlertEnabled: string;
  speedExceededAlert: string;
  alertVisualType: string;
  alertTypeBorderPulse: string;
  alertTypeGaugeGlow: string;
  alertTypeFullFlash: string;
  soundAlertToggle: string;
  soundAlertHelp: string;
  presetsTitle: string;
  cityLimit: string;
  highwayLimit: string;
  expressLimit: string;
  saveSettings: string;
  settingsSavedMsg: string;
  wakeLockActive: string;
  wakeLockInactive: string;
  wakeLockUnsupported: string;
  wakeLockHelp: string;

  // Auto-Stop Inactivity Settings
  autoStopTripTitle: string;
  autoStopTripDesc: string;
  autoStopTripMinutes: string;
  autoStopTripMinutesOption: string;
  autoStopToastMsg: string;
  autoStopDisabled: string;
  vehicleStoppedNotice: string;
  autoStopCountdownMsg: string;
  autoStopCancelTimer: string;
  autoStopFinishNow: string;

  // G-Force Telemetry Keys
  gForceTitle: string;
  gForceSubtitle: string;
  gForceTotal: string;
  gForceLateral: string;
  gForceLongitudinal: string;
  gForceAcceleration: string;
  gForceBraking: string;
  gForceCorneringLeft: string;
  gForceCorneringRight: string;
  gForcePeakAccel: string;
  gForcePeakBrake: string;
  gForcePeakCorner: string;
  gForceZeroTare: string;
  gForceResetPeaks: string;
  gForceCalibratedToast: string;
  gForcePeaksResetToast: string;
  gForceHardwareSensor: string;
  gForceGpsDerived: string;
  gForceCruising: string;
  gForceHardAccel: string;
  gForceHardBraking: string;
  gForceHardTurn: string;
  gForceEnableSensor: string;

  // HUD Visual Themes
  hudThemeTitle: string;
  hudThemeSubtitle: string;
  themeDefault: string;
  themeDefaultDesc: string;
  themeRacing: string;
  themeRacingDesc: string;
  themeNight: string;
  themeNightDesc: string;
  themeCyber: string;
  themeCyberDesc: string;

  // Disclaimers & PWA
  ecuDisclaimer: string;
  backgroundDisclaimer: string;
  privacyNotice: string;
  offlineNotice: string;
  permissionDeniedMsg: string;
  enableGpsPrompt: string;
  installApp: string;
  appInstalled: string;
  gpsSpeedSource: string;
  calculatedSpeedSource: string;
  tapPointToInspect: string;
}

export const translations: Record<Language, Translations> = {
  ar: {
    appName: 'مسجل الرحلات والسرعة عبر GPS',
    appSubtitle: 'نظام قياس القيادة وتحليل مسارات المركبات المتقدم',
    dashboard: 'لوحة القيادة',
    liveTrip: 'الرحلة الحية',
    tripHistory: 'سجل الرحلات',
    tripDetails: 'تفاصيل الرحلة',
    speedAnalysis: 'تحليل السرعة',
    reports: 'التقارير',
    settings: 'الإعدادات',
    mapMode: 'وضع الخريطة',

    currentSpeed: 'السرعة الحالية',
    maxSpeed: 'السرعة القصوى',
    avgSpeed: 'متوسط السرعة الكلية',
    avgMovingSpeed: 'متوسط سرعة الحركة',
    distance: 'المسافة المقطوعة',
    duration: 'المدة الزمنية',
    movingTime: 'وقت الحركة',
    stoppedTime: 'وقت التوقف',
    stops: 'عدد التوقفات',
    gpsStatus: 'حالة الـ GPS',
    gpsAccuracy: 'دقة الـ GPS',
    altitude: 'الارتفاع عن سطح البحر',
    altitudeHelp: 'الارتفاع بالمتر يعني: ارتفاع موقع السيارة الحالي فوق مستوى سطح البحر، ويُقاس تلقائياً من أقمار الـ GPS لرصد المرتفعات والجسور والتضاريس.',
    heading: 'الاتجاه',
    currentLocation: 'الموقع الحالي',
    pointsRecorded: 'نقاط مسجلة',
    hideMap: 'إخفاء الخريطة (التركيز على السرعة)',
    showMap: 'إظهار خريطة المسار',
    speedFocusNotice: 'وضع التركيز على العداد: تم إخفاء الخريطة لمنع تشتيت النظر ولرؤية واضحة للسرعة.',

    // Radars & Speed Cameras
    radarAlertsTitle: 'تنبيهات رادارات السرعة وكاميرات المراقبة',
    radarAlertsDesc: 'تنبيه مسبق قبل الرادارات بمسافة كافية لتفادي المخالفات والقيادة بأمان',
    radarAdvanceDistance: 'مسافة التنبيه المسبق',
    radarAudioAlert: 'صوت التنبيه عند الاقتراب من الرادار',
    radarShowOnMap: 'عرض مواقع الرادارات على الخريطة',
    addRadar: 'إضافة رادار جديد',
    verifyDateTime: 'التحقق بالتاريخ والوقت',
    verifyDateTimeDesc: 'فحص سرعتك وموقعك وأقرب رادار في أي لحظة سابقة بدقة',
    radarDetected: 'تم رصد رادار سرعة قادم',
    radarSpeedLimit: 'السرعة المحددة للرادار',

    startTrip: 'بدء الرحلة',
    stopTrip: 'إنهاء الرحلة',
    resumeTrip: 'استئناف الرحلة',
    pauseTrip: 'إيقاف مؤقت',
    confirmStopTitle: 'تأكيد إنهاء الرحلة',
    confirmStopMsg: 'هل أنت متأكد من رغبتك في إنهاء الرحلة الحالية وحفظ البيانات؟',
    confirmStopYes: 'نعم، أنهِ الرحلة',
    cancel: 'إلغاء',
    deleteTrip: 'حذف هذه الرحلة',
    deleteTripConfirm: 'هل تريد حذف هذه الرحلة نهائياً؟ لا يمكن التراجع عن هذا الإجراء.',
    deleteAllTrips: 'حذف جميع الرحلات',
    deleteAllTripsConfirm: 'تحذير: سيتم مسح كافة الرحلات والنقاط المخزنة محلياً بالكامل. هل توافق؟',
    discardTrip: 'إلغاء الرحلة دون حفظ (تجاهل)',
    discardTripConfirmTitle: 'تأكيد إلغاء وتجاهل الرحلة',
    discardTripConfirmMsg: 'هل تريد إلغاء هذه الرحلة تماماً دون حفظها في السجل؟ (مفيد إذا بدأت بالخطأ أو لم تكن ذات قيمة).',
    discardTripSuccess: 'تم إلغاء الرحلة وتجاهلها دون حفظ.',
    cleanZeroValueTrips: 'تنظيف الرحلات عديمة القيمة',
    cleanZeroValueTripsConfirm: 'هل تريد إزالة وتطهير جميع الرحلات عديمة القيمة (الرحلات القصيرة جداً، أو التي بدأت بالخطأ بدون حركة أو مسافة تقل عن 60 متراً)؟',
    cleanZeroValueTripsNone: 'لا توجد أي رحلات عديمة القيمة في السجل.',
    cleanedTripsSuccess: 'تم حذف الرحلات عديمة القيمة بنجاح من السجل.',
    zeroValueBadge: 'رحلة هامشية / بلا حركة',
    zeroValueHelp: 'هذه الرحلة مسافتها ضئيلة جداً أو لم تسجل حركة فعلية.',
    exportCsv: 'تصدير CSV',
    exportJson: 'تصدير JSON',
    exportReport: 'تصدير تقرير متكامل',
    exportTripModalTitle: 'تصدير بيانات الرحلة تيليميتري',
    exportTripModalDesc: 'اختر الصيغة المناسبة لتصدير نقاط الـ GPS والبيانات للنسخ الاحتياطي أو التحليل في Excel و Google Sheets والأدوات الخارجية',
    exportCsvDesc: 'جدول بيانات تفصيلي (Excel, Google Sheets, Python/Pandas) مع طوابع زمنية وسرعات ومواقع وإحصائيات توقف وترميز UTF-8',
    exportJsonDesc: 'نسخة احتياطية برمجية كاملة وشاملة لجميع بيانات ونقاط ومسار وإحصائيات الرحلة بتنسيق JSON المعياري',
    exportGeoJson: 'تصدير GeoJSON (خرائط ونظم GIS)',
    exportGeoJsonDesc: 'مسار جغرافي قياسي متوافق مع Google Earth و QGIS و Mapbox و geojson.io',
    exportSummaryHeader: 'تضمين ترويسة ملخص الرحلة في بداية الملف',
    exportSuccessToast: 'تم تحميل ملف تصدير الرحلة بنجاح',
    exportCopyClipboard: 'نسخ المحتوى إلى الحافظة',
    exportCopiedSuccess: 'تم نسخ محتوى الملف إلى الحافظة بنجاح',
    exportPointsCount: 'عدد نقاط الـ GPS',
    exportApproxSize: 'الحجم التقديري للملف',
    exportFormatOptions: 'خيارات التنسيق',
    exportRawTabular: 'بيانات جدولية بحتة (مناسبة للأكواد والتحليلات)',
    exportIncludeSummary: 'بيانات مع ترويسة ملخصة وقابلة للقراءة',
    exportPrettifiedJson: 'منسق ومقروء (Indented)',
    exportMinifiedJson: 'مضغوط لحجم أصغر (Minified)',
    downloadNow: 'تحميل الملف الآن',
    viewDetails: 'عرض التفاصيل',
    close: 'إغلاق',
    filter: 'تصفية',
    loadDemoData: 'تحميل بيانات تجريبية واقعية',
    demoLoadedMsg: 'تم إنشاء بيانات رحلات تجريبية واقعية بنجاح!',

    accExcellent: 'ممتازة',
    accGood: 'جيدة',
    accModerate: 'متوسطة',
    accPoor: 'ضعيفة',
    accWarningTitle: 'تنبيه: دقة الـ GPS منخفضة',
    accWarningMsg: 'الإشارة ضعيفة حالياً (قد تكون في نفق أو بين مبانٍ شاهقة). يتم تمييز هذه النقاط احترازياً.',

    filterAll: 'الكل',
    filterToday: 'اليوم',
    filterYesterday: 'أمس',
    filter7Days: 'آخر 7 أيام',
    filter30Days: 'آخر 30 يوماً',
    filterCustom: 'فترة مخصصة',
    startDate: 'تاريخ البدء',
    endDate: 'تاريخ الانتهاء',
    noTripsFound: 'لا توجد رحلات مسجلة في هذه الفترة.',
    recordingTripBanner: 'جاري تسجيل الرحلة حالياً...',

    speedTimeline: 'مخطط السرعة الزمني',
    selectInterval: 'تحديد فترة زمنية للتحليل',
    intervalStart: 'بداية الفترة',
    intervalEnd: 'نهاية الفترة',
    intervalStats: 'إحصائيات الفترة المحددة',
    minSpeed: 'أدنى سرعة',
    segmentDistance: 'مسافة الجزء',
    segmentStops: 'توقفات الجزء',
    resetInterval: 'إعادة ضبط الفترة',
    hoverPointInfo: 'مرر المؤشر أو المس المخطط لعرض بيانات النقطة',

    dailyReports: 'التقارير اليومية والدورية',
    totalTripsCount: 'إجمالي الرحلات',
    totalDistanceDriven: 'إجمالي المسافات',
    totalDrivingTime: 'إجمالي وقت القيادة',
    highestSpeedRecorded: 'أعلى سرعة مسجلة',
    periodSummary: 'ملخص الفترة',
    selectPeriod: 'اختر الفترة',
    singleDay: 'يوم واحد',
    multiDays: 'عدة أيام',
    allTime: 'كامل الفترة',
    viewTripsForDay: 'عرض رحلات هذا اليوم',
    hideTrips: 'إخفاء الرحلات',
    viewInHistory: 'فتح في سجل الرحلات',
    tripsOnDate: 'رحلات هذا اليوم',
    clickToExpandDay: 'انقر لعرض وتفصيل رحلات هذا اليوم',

    kmh: 'كم/س',
    mps: 'م/ث',
    km: 'كم',
    meter: 'متر',
    seconds: 'ثانية',
    minutes: 'دقيقة',
    hours: 'ساعة',

    speedLimitAlert: 'تنبيه تجاوز السرعة المحددة',
    speedLimitThreshold: 'الحد الأقصى للسرعة',
    speedLimitHelp: 'تفعيل تنبيه بصري خفيف يظهر فور تجاوز سرعتك الحالية لهذا الحد أثناء الرحلة.',
    speedAlertEnabled: 'تفعيل التنبيه عند تجاوز السرعة',
    speedExceededAlert: 'تنبيه: تم تجاوز السرعة المحددة!',
    alertVisualType: 'نمط التنبيه البصري الخفيف',
    alertTypeBorderPulse: 'نبض إطار الشاشة (Subtle Screen Pulse)',
    alertTypeGaugeGlow: 'توهج العداد باللون القرمزي (Gauge Glow)',
    alertTypeFullFlash: 'وميض لطيف لكامل الشاشة (Soft Screen Flash)',
    soundAlertToggle: 'إصدار نغمة رقيقة عند التجاوز (Web Audio Chime)',
    soundAlertHelp: 'توليد نغمة صوتية خفيفة بدون ملفات صوت خارجية للعمل دون اتصال.',
    presetsTitle: 'حدود السرعة الشائعة',
    cityLimit: 'داخل المدينة (50 كم/س)',
    highwayLimit: 'طريق سريع (80 كم/س)',
    expressLimit: 'طريق سفر رئيسي (120 كم/س)',
    saveSettings: 'حفظ الإعدادات',
    settingsSavedMsg: 'تم حفظ إعدادات تنبيه السرعة بنجاح',
    wakeLockActive: 'الشاشة قيد التشغيل المستمر (Wake Lock)',
    wakeLockInactive: 'حماية إبقاء الشاشة مفعلة',
    wakeLockUnsupported: 'المتصفح لا يدعم Screen Wake Lock مباشرة',
    wakeLockHelp: 'يتم إبقاء شاشة الهاتف مضاءة طوال فترة الرحلة النشطة لمنع إيقاف الـ GPS عند انطفاء الشاشة تلقائياً.',

    autoStopTripTitle: 'الإنهاء التلقائي عند التوقف الطويل (عدم القيادة)',
    autoStopTripDesc: 'إنهاء وحفظ الرحلة أوتوماتيكياً عند نسيان إيقافها وتوقف السيارة بالكامل لعدة دقائق.',
    autoStopTripMinutes: 'مدة التوقف قبل الإنهاء التلقائي',
    autoStopTripMinutesOption: 'دقائق',
    autoStopToastMsg: 'تم إنهاء الرحلة وحفظها تلقائياً نظراً لتوقف السيارة وعدم القيادة',
    autoStopDisabled: 'معطّل (إنهاء يدوي فقط)',
    vehicleStoppedNotice: 'تم رصد توقف السيارة وعدم وجود حركة',
    autoStopCountdownMsg: 'سيتم إنهاء وحفظ الرحلة تلقائياً خلال',
    autoStopCancelTimer: 'استمرار الرحلة',
    autoStopFinishNow: 'إنهاء الآن',

    gForceTitle: 'مقياس قوى التسارع والجاذبية (G-Force Meter)',
    gForceSubtitle: 'تحليل فوري لقوى التسارع، الكبح، والانعطاف عبر مستشعرات الحركة',
    gForceTotal: 'إجمالي القوة (Total G)',
    gForceLateral: 'القوة الجانبية (انعطاف)',
    gForceLongitudinal: 'القوة الطولية (تسارع/فرملة)',
    gForceAcceleration: 'تسارع',
    gForceBraking: 'فرملة / كبح',
    gForceCorneringLeft: 'انعطاف يسار',
    gForceCorneringRight: 'انعطاف يمين',
    gForcePeakAccel: 'أقصى تسارع',
    gForcePeakBrake: 'أقصى فرملة',
    gForcePeakCorner: 'أقصى انعطاف',
    gForceZeroTare: 'معايرة الصفر (Tare)',
    gForceResetPeaks: 'تصفير الذروات',
    gForceCalibratedToast: 'تمت معايرة وتصفير نقطة ارتكاز مقياس الـ G بنجاح',
    gForcePeaksResetToast: 'تمت إعادة تعيين قمم قوى التسارع المسجلة',
    gForceHardwareSensor: 'مستشعر تسارع حقيقي (Accelerometer)',
    gForceGpsDerived: 'فيزياء ديناميكية مشتقة من GPS',
    gForceCruising: 'سير منتظم',
    gForceHardAccel: 'تسارع قوي',
    gForceHardBraking: 'كبح شديد',
    gForceHardTurn: 'انعطاف حاد',
    gForceEnableSensor: 'تفعيل إذن مستشعر الحركة (Motion)',

    hudThemeTitle: 'سمات ومظهر شاشة القيادة (HUD Visual Theme)',
    hudThemeSubtitle: 'اختر السمة اللونية المناسبة للقيادة النهارية، الليلية، أو الرياضية عالية التباين.',
    themeDefault: 'الافتراضي (Cyber Cyan)',
    themeDefaultDesc: 'أزرق سيان كلاسيكي مع تدرجات متوازنة للقراءة النهارية المريحة.',
    themeRacing: 'وضع السباق (Racing Mode)',
    themeRacingDesc: 'تباين فائق باللون القرمزي الرياضي والأصفر الفاقع لتسليط الضوء على السرعة العالية.',
    themeNight: 'الوضع الليلي (Night Mode)',
    themeNightDesc: 'درجات البرتقالي والعنبر الدافئة المريحة للعين في كبائن السيارات المظلمة دون إبهار.',
    themeCyber: 'سايبر نيون (Cyber Emerald)',
    themeCyberDesc: 'أخضر نيون مستقبلي مستوحى من قمرات القيادة الرقمية المتقدمة.',

    ecuDisclaimer: 'تنبيه سلامة وقانوني: السرعة المعروضة مشتقة من إشارات الأقمار الصناعية (GPS) للهاتف المحمول وليست متصلة بنظام المركبة الإلكتروني (ECU/CAN Bus). لا يمكن الاعتماد عليها كبديل لعداد السيارة الميكانيكي أو لأغراض الرادار القانونية.',
    backgroundDisclaimer: 'ملاحظة التسجيل في الخلفية: يعتمد تسجيل المسار المستمر في الخلفية على سياسات توفير الطاقة في متصفحك ونظام أندرويد. في تطبيق أندرويد الإنتاجي، يوصى باستخدام Android Foreground Service مع إشعار دائم لضمان استمرار تحديد الموقع دون انقطاع.',
    privacyNotice: 'الخصوصية والأمان: تُحفظ جميع إحداثيات وبيانات القيادة محلياً في هاتفك (IndexedDB) ولا تُرسل لأي خوادم خارجية إلا إذا طلبت التصدير بنفسك.',
    offlineNotice: 'يعمل دون إنترنت: يستمر تسجيل الـ GPS وحفظ الرحلات محلياً بشكل كامل حتى لو انقطع الاتصال بالشبكة.',
    permissionDeniedMsg: 'تم رفض إذن الوصول للموقع. يرجى تفعيل إذن الموقع الجغرافي من إعدادات المتصفح لبدء تسجيل الرحلات.',
    enableGpsPrompt: 'يرجى تشغيل الـ GPS عالي الدقة للحصول على أفضل قراءة.',
    installApp: 'تثبيت التطبيق (PWA)',
    appInstalled: 'التطبيق مثبت',
    gpsSpeedSource: 'مستشعر GPS مباشر',
    calculatedSpeedSource: 'سرعة محسوبة من المسافة/الزمن',
    tapPointToInspect: 'انقر على أي نقطة في المسار لمعاينة بياناتها الدقيقة',
  },
  en: {
    appName: 'GPS Trip & Speed Logger',
    appSubtitle: 'Professional Vehicle Telemetry & Trip Analysis',
    dashboard: 'Dashboard',
    liveTrip: 'Live Trip',
    tripHistory: 'Trip History',
    tripDetails: 'Trip Details',
    speedAnalysis: 'Speed Analysis',
    reports: 'Reports',
    settings: 'Settings',
    mapMode: 'Map Mode',

    currentSpeed: 'Current Speed',
    maxSpeed: 'Max Speed',
    avgSpeed: 'Overall Avg Speed',
    avgMovingSpeed: 'Avg Moving Speed',
    distance: 'Distance',
    duration: 'Duration',
    movingTime: 'Moving Time',
    stoppedTime: 'Stopped Time',
    stops: 'Stops',
    gpsStatus: 'GPS Status',
    gpsAccuracy: 'GPS Accuracy',
    altitude: 'Altitude (Sea Level)',
    altitudeHelp: 'Altitude in meters represents your vehicle current height above sea level, computed via GPS satellites to reflect bridges, hills, and road gradients.',
    heading: 'Heading',
    currentLocation: 'Current Location',
    pointsRecorded: 'Recorded Points',
    hideMap: 'Hide Map (Speed Focus)',
    showMap: 'Show Route Map',
    speedFocusNotice: 'Speed Focus Mode: Map is hidden to prevent distraction and maximize speedometer visibility.',

    // Radars & Speed Cameras
    radarAlertsTitle: 'Speed Cameras & Radar Warnings',
    radarAlertsDesc: 'Advance warning before speed cameras to prevent traffic fines and drive safely',
    radarAdvanceDistance: 'Advance Alert Distance',
    radarAudioAlert: 'Audio Chime on Approaching Radar',
    radarShowOnMap: 'Display Speed Cameras on Map',
    addRadar: 'Add Speed Camera',
    verifyDateTime: 'Verify by Date & Time',
    verifyDateTimeDesc: 'Verify your exact GPS speed, stops, and nearest radar at any timestamp',
    radarDetected: 'Upcoming Speed Camera Detected',
    radarSpeedLimit: 'Camera Speed Limit',

    startTrip: 'START TRIP',
    stopTrip: 'STOP TRIP',
    resumeTrip: 'Resume Trip',
    pauseTrip: 'Pause Trip',
    confirmStopTitle: 'Confirm End Trip',
    confirmStopMsg: 'Are you sure you want to finish the current trip and save its telemetry data?',
    confirmStopYes: 'Yes, End Trip',
    cancel: 'Cancel',
    deleteTrip: 'Delete This Trip',
    deleteTripConfirm: 'Are you sure you want to permanently delete this trip?',
    deleteAllTrips: 'Delete All Trips',
    deleteAllTripsConfirm: 'WARNING: All locally stored trips and GPS points will be permanently cleared. Proceed?',
    discardTrip: 'Discard Trip Without Saving',
    discardTripConfirmTitle: 'Confirm Discard Trip',
    discardTripConfirmMsg: 'Are you sure you want to completely cancel and discard this trip without saving it? (Useful if started accidentally or has no driving value).',
    discardTripSuccess: 'Trip was cancelled and discarded without saving.',
    cleanZeroValueTrips: 'Purge Valueless Trips',
    cleanZeroValueTripsConfirm: 'Do you want to clean and remove all zero-value trips (accidental starts, zero movement, or distance under 60 meters)?',
    cleanZeroValueTripsNone: 'No valueless or accidental trips found in history.',
    cleanedTripsSuccess: 'Valueless trips were successfully removed from history.',
    zeroValueBadge: 'Negligible / No Movement',
    zeroValueHelp: 'This trip recorded zero or negligible movement.',
    exportCsv: 'Export CSV',
    exportJson: 'Export JSON',
    exportReport: 'Export Full Report',
    exportTripModalTitle: 'Export Trip Telemetry',
    exportTripModalDesc: 'Select an export format to backup or analyze your GPS route, speed profiles, and vehicle stop telemetry in external software',
    exportCsvDesc: 'Tabular spreadsheet (Excel, Sheets, Pandas) with timestamps, coordinates, speeds, distances, and stop flags (UTF-8 with BOM)',
    exportJsonDesc: 'Complete structured raw telemetry data and metadata containing all trip properties, points, and statistics',
    exportGeoJson: 'Export GeoJSON (GIS / Maps)',
    exportGeoJsonDesc: 'Geospatial vector format compatible with Google Earth, QGIS, ArcGIS, Mapbox, and geojson.io',
    exportSummaryHeader: 'Include trip summary metadata in file header',
    exportSuccessToast: 'Trip export file downloaded successfully',
    exportCopyClipboard: 'Copy Data to Clipboard',
    exportCopiedSuccess: 'Export data copied to clipboard',
    exportPointsCount: 'GPS Telemetry Points',
    exportApproxSize: 'Estimated File Size',
    exportFormatOptions: 'Format Options',
    exportRawTabular: 'Raw Tabular Data (Best for code scripts & Pandas)',
    exportIncludeSummary: 'Formatted with Metadata Summary Header',
    exportPrettifiedJson: 'Indented & Human-Readable',
    exportMinifiedJson: 'Minified (Compact File Size)',
    downloadNow: 'Download Export File',
    viewDetails: 'View Details',
    close: 'Close',
    filter: 'Filter',
    loadDemoData: 'Load Realistic Demo Trips',
    demoLoadedMsg: 'Realistic demo trips loaded successfully!',

    accExcellent: 'Excellent',
    accGood: 'Good',
    accModerate: 'Moderate',
    accPoor: 'Poor',
    accWarningTitle: 'Warning: Low GPS Accuracy',
    accWarningMsg: 'Signal is weak (e.g. tunnel or urban canyon). These points are flagged accordingly.',

    filterAll: 'All',
    filterToday: 'Today',
    filterYesterday: 'Yesterday',
    filter7Days: 'Last 7 Days',
    filter30Days: 'Last 30 Days',
    filterCustom: 'Custom Period',
    startDate: 'Start Date',
    endDate: 'End Date',
    noTripsFound: 'No trips found for this time range.',
    recordingTripBanner: 'Trip recording currently in progress...',

    speedTimeline: 'Speed Timeline',
    selectInterval: 'Select Time Interval',
    intervalStart: 'Interval Start',
    intervalEnd: 'Interval End',
    intervalStats: 'Interval Statistics',
    minSpeed: 'Min Speed',
    segmentDistance: 'Segment Distance',
    segmentStops: 'Segment Stops',
    resetInterval: 'Reset Interval',
    hoverPointInfo: 'Hover or tap chart to inspect point telemetry',

    dailyReports: 'Daily & Period Reports',
    totalTripsCount: 'Total Trips',
    totalDistanceDriven: 'Total Distance',
    totalDrivingTime: 'Total Driving Time',
    highestSpeedRecorded: 'Highest Recorded Speed',
    periodSummary: 'Period Summary',
    selectPeriod: 'Select Period',
    singleDay: 'Single Day',
    multiDays: 'Multiple Days',
    allTime: 'All Time',
    viewTripsForDay: 'View trips for this day',
    hideTrips: 'Hide trips',
    viewInHistory: 'View in Trip History',
    tripsOnDate: 'Trips on this day',
    clickToExpandDay: 'Click to expand trips for this date',

    kmh: 'km/h',
    mps: 'm/s',
    km: 'km',
    meter: 'm',
    seconds: 's',
    minutes: 'min',
    hours: 'hr',

    speedLimitAlert: 'Speed Limit Alert',
    speedLimitThreshold: 'Speed Limit Threshold',
    speedLimitHelp: 'Trigger a subtle visual alert (screen flash or icon color change) whenever your speed exceeds this threshold during a trip.',
    speedAlertEnabled: 'Enable Speed Limit Alert',
    speedExceededAlert: 'Speed Limit Exceeded!',
    alertVisualType: 'Visual Alert Style',
    alertTypeBorderPulse: 'Subtle Screen Border Pulse',
    alertTypeGaugeGlow: 'Crimson Gauge Glow & Icon Change',
    alertTypeFullFlash: 'Soft Ambient Screen Flash',
    soundAlertToggle: 'Subtle Audio Chime (Web Audio API)',
    soundAlertHelp: 'Generates a soft offline chime when exceeding the configured limit.',
    presetsTitle: 'Quick Speed Presets',
    cityLimit: 'City Zone (50 km/h)',
    highwayLimit: 'Highway (80 km/h)',
    expressLimit: 'Expressway (120 km/h)',
    saveSettings: 'Save Settings',
    settingsSavedMsg: 'Speed threshold settings saved successfully',
    wakeLockActive: 'Screen Kept Awake (Wake Lock)',
    wakeLockInactive: 'Screen Stay Awake Protection On',
    wakeLockUnsupported: 'Screen Wake Lock not supported in this browser',
    wakeLockHelp: 'Device screen will stay awake continuously during active trip recording so GPS tracking is never stopped by device sleep.',

    autoStopTripTitle: 'Auto-Finish Trip on Inactivity (No Driving Speed)',
    autoStopTripDesc: 'Automatically finish and save the trip if forgotten and no vehicular driving is detected.',
    autoStopTripMinutes: 'Stationary duration before auto-finish',
    autoStopTripMinutesOption: 'minutes',
    autoStopToastMsg: 'Trip automatically completed and saved due to vehicle stillness',
    autoStopDisabled: 'Disabled (Manual stop only)',
    vehicleStoppedNotice: 'Vehicle stoppage detected (no movement)',
    autoStopCountdownMsg: 'Trip will auto-save and finish in',
    autoStopCancelTimer: 'Keep Driving',
    autoStopFinishNow: 'End Now',

    gForceTitle: 'Real-Time G-Force Meter',
    gForceSubtitle: 'Live acceleration, braking, and cornering lateral/longitudinal dynamics',
    gForceTotal: 'Total G-Force',
    gForceLateral: 'Lateral G (Cornering)',
    gForceLongitudinal: 'Longitudinal G (Accel/Brake)',
    gForceAcceleration: 'Acceleration',
    gForceBraking: 'Braking Force',
    gForceCorneringLeft: 'Cornering Left',
    gForceCorneringRight: 'Cornering Right',
    gForcePeakAccel: 'Peak Accel',
    gForcePeakBrake: 'Peak Brake',
    gForcePeakCorner: 'Peak Cornering',
    gForceZeroTare: 'Zero / Tare',
    gForceResetPeaks: 'Reset Peaks',
    gForceCalibratedToast: 'G-Force sensor zero point calibrated successfully',
    gForcePeaksResetToast: 'Recorded peak G values have been reset',
    gForceHardwareSensor: 'Hardware Accelerometer (60Hz)',
    gForceGpsDerived: 'GPS Dynamic Physics Telemetry',
    gForceCruising: 'Cruising / Neutral',
    gForceHardAccel: 'Hard Acceleration',
    gForceHardBraking: 'Heavy Braking',
    gForceHardTurn: 'High Lateral G Turn',
    gForceEnableSensor: 'Enable Motion Sensor',

    hudThemeTitle: 'HUD Visual Theme',
    hudThemeSubtitle: 'Select a custom instrument cluster color profile optimized for daylight, night driving, or high-contrast racing.',
    themeDefault: 'Default (Cyber Cyan)',
    themeDefaultDesc: 'Balanced high-tech cyan gradient with clean contrast for general daylight driving.',
    themeRacing: 'Racing Mode',
    themeRacingDesc: 'High-contrast sport scarlet red & luminous yellow accents focused on speed & performance.',
    themeNight: 'Night Mode',
    themeNightDesc: 'Warm amber and soft orange tones tailored to reduce glare and cockpit eye strain at night.',
    themeCyber: 'Cyber Emerald',
    themeCyberDesc: 'Futuristic digital cockpit inspired by aerodynamic sports car dashboards.',

    ecuDisclaimer: 'CRITICAL LIMITATION: The speed shown is derived from smartphone GPS signals and is NOT connected to the vehicle ECU or CAN bus. Never treat GPS speed as vehicle mechanical speedometer speed or for certified radar enforcement.',
    backgroundDisclaimer: 'BACKGROUND RECORDING RESTRICTIONS: Continuous background tracking in mobile browsers is throttled by Android power-management policies. For production Android deployment, use a native Android Foreground Service with a sticky notification.',
    privacyNotice: 'PRIVACY & SECURITY: All location telemetry is stored strictly locally in your browser (IndexedDB) and is never sent to external servers unless you export it manually.',
    offlineNotice: '100% OFFLINE CAPABLE: GPS recording, speed calculation, and storage continue seamlessly even without network connection.',
    permissionDeniedMsg: 'Location permission was denied. Please allow GPS access in your browser settings to record vehicle trips.',
    enableGpsPrompt: 'Please enable high-accuracy GPS for optimal readings.',
    installApp: 'Install App (PWA)',
    appInstalled: 'App Installed',
    gpsSpeedSource: 'Direct GPS Sensor',
    calculatedSpeedSource: 'Calculated from Delta Dist/Time',
    tapPointToInspect: 'Tap any route point to inspect timestamp, speed & accuracy',
  },
};
