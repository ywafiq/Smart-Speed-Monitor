import React, { useEffect, useState } from 'react';
import { WifiOff, Radio } from 'lucide-react';
import { Language } from '../../services/i18n';

interface Props {
  language: Language;
}

export const OfflineIndicator: React.FC<Props> = ({ language }) => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 sm:bottom-6 left-4 right-4 sm:left-auto sm:right-6 z-50 flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-amber-600 to-orange-600 px-4 py-3 text-xs font-semibold text-white shadow-2xl border border-amber-400/40 animate-bounce">
      <div className="flex items-center gap-2">
        <WifiOff className="w-4 h-4 flex-shrink-0" />
        <span>
          {language === 'ar'
            ? 'وضع بدون اتصال: يستمر تسجيل الـ GPS وحفظ الرحلات في الذاكرة المحلية (IndexedDB).'
            : 'Offline Mode: GPS recording & telemetry storage continues locally in IndexedDB.'}
        </span>
      </div>
      <Radio className="w-4 h-4 animate-pulse flex-shrink-0" />
    </div>
  );
};
