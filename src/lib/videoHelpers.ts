import { VALIDATION_LIMITS, VisualPreset } from '../types/reel';

const VIDEO_EXT_RE = /\.(mp4|mov|webm|m4v|3gp|mkv|ogg|avi)$/i;

export const STUDIO_VISUAL_PRESETS: { id: VisualPreset; label: string; cover: string }[] = [
  {
    id: 'tokyo-rain',
    label: 'Tokyo Rain',
    cover: '/src/assets/images/reel_tokyo_rain_1797453443600.jpg',
  },
  {
    id: 'synth-studio',
    label: 'Analog Synth',
    cover: '/src/assets/images/reel_synth_studio_1797453444233.jpg',
  },
  {
    id: 'skate-golden',
    label: 'Golden Skate',
    cover: '/src/assets/images/reel_skate_golden_1797453443538.jpg',
  },
  {
    id: 'alpine-trail',
    label: 'Alpine Trail',
    cover: '/src/assets/images/reel_alpine_trail_1797453446240.jpg',
  },
  {
    id: 'noir-motion',
    label: 'Noir Kinetic',
    cover: '',
  },
  {
    id: 'amber-pulse',
    label: 'Amber Pulse',
    cover: '',
  },
  {
    id: 'cobalt-drift',
    label: 'Cobalt Drift',
    cover: '',
  },
];

export function isVideoFile(file: File): boolean {
  if (file.type && file.type.startsWith('video/')) return true;
  return VIDEO_EXT_RE.test(file.name);
}

export function clampDurationSec(rawSec: number, fallback = 15): number {
  if (!Number.isFinite(rawSec) || rawSec <= 0) return fallback;
  return Math.max(
    VALIDATION_LIMITS.durationMin,
    Math.min(VALIDATION_LIMITS.durationMax, Math.round(rawSec)),
  );
}

export function probeVideoDuration(url: string, fallback = 15): Promise<number> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    let settled = false;

    const finish = (sec: number) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      video.removeAttribute('src');
      video.load();
      resolve(sec);
    };

    const timer = window.setTimeout(() => finish(fallback), 2500);

    video.preload = 'metadata';
    video.muted = true;
    video.onloadedmetadata = () => {
      finish(clampDurationSec(video.duration, fallback));
    };
    video.onerror = () => {
      finish(fallback);
    };
    video.src = url;
  });
}

export function formatPublishError(error: unknown): string {
  if (error instanceof Error) {
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed && typeof parsed.error === 'string') {
        if (parsed.error.toLowerCase().includes('permission')) {
          return 'Cloud permission denied. Make sure you are signed in with a verified Google account or sign out for local session mode.';
        }
        return parsed.error;
      }
    } catch {
      // plain error message
    }
    return error.message;
  }
  return 'Could not publish video. Please check your inputs and try again.';
}
