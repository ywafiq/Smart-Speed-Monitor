import { useState, useEffect, useRef, useCallback } from 'react';

export interface WakeLockState {
  isSupported: boolean;
  isActive: boolean;
  error: string | null;
  mode: 'native' | 'fallback' | 'none';
  requestWakeLock: () => Promise<boolean>;
  releaseWakeLock: () => Promise<void>;
}

/**
 * Robust Screen Wake Lock hook with fallback for mobile devices.
 * 
 * Uses the standard Navigator Screen Wake Lock API (`navigator.wakeLock.request('screen')`).
 * Also provides:
 * 1. Automatic re-acquisition on document visibility change (e.g. user toggles apps or screen awakens).
 * 2. User-interaction recovery fallback (touches/clicks re-acquire if suspended).
 * 3. Video element / silent looping video fallback if Native Wake Lock is rejected or unsupported on older browsers/webviews.
 * 4. Continuous state reflection so user and telemetry engine know screen is protected.
 */
export function useScreenWakeLock(enabled: boolean = true): WakeLockState {
  const [isSupported, setIsSupported] = useState<boolean>(() => {
    return typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  });
  const [isActive, setIsActive] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<'native' | 'fallback' | 'none'>('none');

  const sentinelRef = useRef<any>(null);
  const fallbackVideoRef = useRef<HTMLVideoElement | null>(null);
  const enabledRef = useRef<boolean>(enabled);
  enabledRef.current = enabled;

  // Cleanup fallback hidden video
  const stopFallbackVideo = useCallback(() => {
    if (fallbackVideoRef.current) {
      try {
        fallbackVideoRef.current.pause();
        fallbackVideoRef.current.removeAttribute('src');
        fallbackVideoRef.current.load();
        if (fallbackVideoRef.current.parentNode) {
          fallbackVideoRef.current.parentNode.removeChild(fallbackVideoRef.current);
        }
      } catch {}
      fallbackVideoRef.current = null;
    }
  }, []);

  // Helper to start fallback video for browsers where Screen Wake Lock API is not supported
  const startFallbackVideo = useCallback(() => {
    if (fallbackVideoRef.current) return;
    try {
      // Tiny 1x1 blank looping video canvas to prevent mobile sleep on older mobile WebViews
      const canvas = document.createElement('canvas');
      canvas.width = 2;
      canvas.height = 2;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, 2, 2);
      }
      
      const stream = (canvas as any).captureStream ? (canvas as any).captureStream(1) : null;
      if (stream) {
        const video = document.createElement('video');
        video.muted = true;
        video.playsInline = true;
        video.loop = true;
        (video as any).srcObject = stream;
        video.style.position = 'fixed';
        video.style.top = '-100px';
        video.style.left = '-100px';
        video.style.width = '1px';
        video.style.height = '1px';
        video.style.opacity = '0.01';
        video.style.pointerEvents = 'none';
        document.body.appendChild(video);
        video.play().catch(() => {});
        fallbackVideoRef.current = video;
        setMode('fallback');
        setIsActive(true);
      }
    } catch {
      // Fallback best-effort
    }
  }, []);

  const requestWakeLock = useCallback(async (): Promise<boolean> => {
    if (!enabledRef.current) return false;

    // Check Native Wake Lock API first
    if (typeof navigator !== 'undefined' && 'wakeLock' in navigator) {
      // If already active and valid, keep it
      if (sentinelRef.current && !sentinelRef.current.released) {
        setIsActive(true);
        setMode('native');
        return true;
      }

      try {
        const sentinel = await (navigator as any).wakeLock.request('screen');
        sentinelRef.current = sentinel;
        setIsActive(true);
        setMode('native');
        setError(null);

        sentinel.addEventListener('release', () => {
          sentinelRef.current = null;
          // Auto re-acquire if still enabled and document is visible
          if (enabledRef.current && document.visibilityState === 'visible') {
            requestWakeLock().catch(() => {});
          } else {
            setIsActive(false);
            setMode('none');
          }
        });

        stopFallbackVideo();
        return true;
      } catch (err: any) {
        console.warn('Native Wake Lock request failed:', err?.message || err);
        setError(err?.message || 'Wake Lock request rejected');
        // Fallback to video wake keepalive if native fails (common in battery saver or certain permissions)
        startFallbackVideo();
        return false;
      }
    } else {
      // Not supported natively, use fallback
      setIsSupported(false);
      startFallbackVideo();
      return true;
    }
  }, [startFallbackVideo, stopFallbackVideo]);

  const releaseWakeLock = useCallback(async (): Promise<void> => {
    try {
      if (sentinelRef.current) {
        await sentinelRef.current.release();
        sentinelRef.current = null;
      }
    } catch (err: any) {
      console.warn('Wake Lock release error:', err?.message || err);
    } finally {
      stopFallbackVideo();
      setIsActive(false);
      setMode('none');
    }
  }, [stopFallbackVideo]);

  // Listen to enabled state changes
  useEffect(() => {
    if (enabled) {
      requestWakeLock().catch(() => {});
    } else {
      releaseWakeLock().catch(() => {});
    }

    return () => {
      releaseWakeLock().catch(() => {});
    };
  }, [enabled, requestWakeLock, releaseWakeLock]);

  // Handle page visibility change (when user returns to the browser / wakes phone)
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && enabledRef.current) {
        requestWakeLock().catch(() => {});
      }
    };

    let lastInteractionTime = 0;
    const handleUserInteraction = () => {
      const now = Date.now();
      if (now - lastInteractionTime < 1000) return; // debounce 1s
      lastInteractionTime = now;

      // On iOS / Android, user gesture can grant wakeLock if it failed or was released
      if (enabledRef.current && (!sentinelRef.current || sentinelRef.current.released)) {
        requestWakeLock().catch(() => {});
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleVisibilityChange);
    window.addEventListener('pageshow', handleVisibilityChange);
    document.addEventListener('touchstart', handleUserInteraction, { passive: true });
    document.addEventListener('click', handleUserInteraction, { passive: true });
    document.addEventListener('pointerdown', handleUserInteraction, { passive: true });

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleVisibilityChange);
      window.removeEventListener('pageshow', handleVisibilityChange);
      document.removeEventListener('touchstart', handleUserInteraction);
      document.removeEventListener('click', handleUserInteraction);
      document.removeEventListener('pointerdown', handleUserInteraction);
    };
  }, [requestWakeLock]);

  return {
    isSupported,
    isActive,
    error,
    mode,
    requestWakeLock,
    releaseWakeLock,
  };
}
