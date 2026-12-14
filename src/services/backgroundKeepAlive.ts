/**
 * Background Keep-Alive Service for Mobile Browsers.
 * 
 * Mobile operating systems (iOS Safari and Android Chrome) aggressively
 * throttle or freeze JavaScript execution and GPS sensor polling when
 * a tab is sent to the background or when the device screen locks.
 * 
 * By maintaining a genuine, non-zero volume silent audio stream
 * and registering media session handlers, the operating system treats
 * the tracking session as an active navigation/media service, allowing
 * continuous GPS watchPosition telemetry to continue in the background and through standby.
 */

// Generate a valid 5-second silent PCM 8000Hz WAV blob URL in memory
function createSilentWavBlobUrl(durationSeconds = 5): string {
  try {
    const sampleRate = 8000;
    const numChannels = 1;
    const bitsPerSample = 8;
    const numSamples = sampleRate * durationSeconds;
    const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
    const blockAlign = (numChannels * bitsPerSample) / 8;
    const dataSize = numSamples * blockAlign;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);

    // RIFF identifier
    view.setUint32(0, 0x52494646, false); // "RIFF"
    view.setUint32(4, 36 + dataSize, true); // file length - 8
    view.setUint32(8, 0x57415645, false); // "WAVE"
    // fmt sub-chunk
    view.setUint32(12, 0x666d7420, false); // "fmt "
    view.setUint32(16, 16, true); // Subchunk1Size (16 for PCM)
    view.setUint16(20, 1, true); // AudioFormat (1 = PCM)
    view.setUint16(22, numChannels, true); // NumChannels
    view.setUint32(24, sampleRate, true); // SampleRate
    view.setUint32(28, byteRate, true); // ByteRate
    view.setUint16(32, blockAlign, true); // BlockAlign
    view.setUint16(34, bitsPerSample, true); // BitsPerSample
    // data sub-chunk
    view.setUint32(36, 0x64617461, false); // "data"
    view.setUint32(40, dataSize, true); // Subchunk2Size

    // 8-bit PCM silence is 128 (0x80)
    const u8 = new Uint8Array(buffer, 44, dataSize);
    u8.fill(128);

    const blob = new Blob([buffer], { type: 'audio/wav' });
    return URL.createObjectURL(blob);
  } catch (e) {
    // Fallback base64 wav
    return 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
  }
}

class BackgroundKeepAliveService {
  private audioCtx: AudioContext | null = null;
  private oscillator: OscillatorNode | null = null;
  private gainNode: GainNode | null = null;
  private isRunning: boolean = false;
  private silentAudioElement: HTMLAudioElement | null = null;
  private silentWavUrl: string | null = null;
  private wakeIntervalId: any = null;

  /**
   * Synchronous preparation: must be callable directly inside user click handler (e.g. Start Trip)
   * so the browser grants autoplay permission without requiring a separate user gesture.
   */
  public prepareSync(): void {
    if (typeof window === 'undefined') return;

    if (!this.silentAudioElement) {
      if (!this.silentWavUrl) {
        this.silentWavUrl = createSilentWavBlobUrl(5);
      }
      const audio = new Audio();
      audio.src = this.silentWavUrl;
      audio.loop = true;
      audio.autoplay = true;
      audio.volume = 0.001; // extremely low volume, inaudible, but prevents OS mute-optimizations
      audio.setAttribute('playsinline', 'true');
      audio.setAttribute('webkit-playsinline', 'true');
      audio.style.display = 'none';

      // Auto-restart if browser pauses it
      audio.onpause = () => {
        if (this.isRunning && document.visibilityState === 'visible') {
          audio.play().catch(() => {});
        }
      };

      document.body.appendChild(audio);
      this.silentAudioElement = audio;
    }

    // Trigger immediate playback inside user gesture
    this.silentAudioElement.play().catch((err) => {
      console.log('[KeepAlive] Audio element initial play request:', err);
    });

    // Also prime Web Audio context if supported
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioContextClass && !this.audioCtx) {
      try {
        this.audioCtx = new AudioContextClass();
        if (this.audioCtx.state === 'suspended') {
          this.audioCtx.resume().catch(() => {});
        }
      } catch {}
    }
  }

  /**
   * Start silent background keepalive carrier
   */
  public async start(): Promise<void> {
    if (this.isRunning) return;
    this.isRunning = true;

    // 1. Ensure HTML5 Audio element is playing
    this.prepareSync();

    // 2. Web Audio API sub-audible carrier
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass) {
        if (!this.audioCtx || this.audioCtx.state === 'closed') {
          this.audioCtx = new AudioContextClass();
        }
        if (this.audioCtx.state === 'suspended') {
          await this.audioCtx.resume();
        }

        if (!this.oscillator) {
          this.oscillator = this.audioCtx.createOscillator();
          this.gainNode = this.audioCtx.createGain();

          this.oscillator.type = 'sine';
          this.oscillator.frequency.setValueAtTime(35, this.audioCtx.currentTime);
          this.gainNode.gain.setValueAtTime(0.00001, this.audioCtx.currentTime);

          this.oscillator.connect(this.gainNode);
          this.gainNode.connect(this.audioCtx.destination);
          this.oscillator.start();
        }
      }
    } catch (e) {
      console.warn('[KeepAlive] Web Audio carrier setup:', e);
    }

    // 3. Register MediaSession API to prevent OS standby hibernation
    try {
      if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: 'AutoTelemetry Pro - تتبع المسار نشط',
          artist: 'مستمر في الخلفية وأثناء قفل الشاشة لحساب السرعة والمسافة',
          album: 'GPS Telemetry Active',
        });
        navigator.mediaSession.playbackState = 'playing';

        // Register dummy action handlers to prevent system from discarding the session
        navigator.mediaSession.setActionHandler('play', () => {
          if (this.silentAudioElement) {
            this.silentAudioElement.play().catch(() => {});
          }
        });
        navigator.mediaSession.setActionHandler('pause', () => {
          // Do not pause the GPS keepalive even if pause is tapped on lockscreen
          if (this.silentAudioElement) {
            this.silentAudioElement.play().catch(() => {});
          }
        });
      }
    } catch {}

    // 4. Background pulse timer
    if (this.wakeIntervalId) {
      clearInterval(this.wakeIntervalId);
    }
    this.wakeIntervalId = setInterval(() => {
      if (this.isRunning) {
        // Keep audio context from sleeping
        if (this.audioCtx && this.audioCtx.state === 'suspended') {
          this.audioCtx.resume().catch(() => {});
        }
        if (this.silentAudioElement && this.silentAudioElement.paused) {
          this.silentAudioElement.play().catch(() => {});
        }
      }
    }, 5000);
  }

  /**
   * Stop silent background keepalive carrier
   */
  public stop(): void {
    if (!this.isRunning) return;
    this.isRunning = false;

    if (this.wakeIntervalId) {
      clearInterval(this.wakeIntervalId);
      this.wakeIntervalId = null;
    }

    try {
      if (this.oscillator) {
        this.oscillator.stop();
        this.oscillator.disconnect();
        this.oscillator = null;
      }
      if (this.gainNode) {
        this.gainNode.disconnect();
        this.gainNode = null;
      }
      if (this.audioCtx && this.audioCtx.state !== 'closed') {
        this.audioCtx.close().catch(() => {});
        this.audioCtx = null;
      }
    } catch {}

    try {
      if (this.silentAudioElement) {
        this.silentAudioElement.pause();
        this.silentAudioElement.currentTime = 0;
      }
    } catch {}

    try {
      if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'none';
      }
    } catch {}
  }

  /**
   * Check if running
   */
  public isActive(): boolean {
    return this.isRunning;
  }
}

export const backgroundKeepAlive = new BackgroundKeepAliveService();
