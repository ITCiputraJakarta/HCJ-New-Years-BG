import type { CountdownSettings, FireworkIntensity } from '../data/presets';
import type { TimezoneId } from './countdown';

export const PRESENT_CHANNEL_NAME = 'hcj-new-year-present-v1';
export const PRESENT_STORAGE_KEY = 'hcj_new_year_present_state_v1';

export interface PresentStateSnapshot {
  hotelName: string;
  headline: string;
  celebrationTitle: string;
  celebrationSubtitle: string;
  timezone: TimezoneId;
  photoId: string;
  photoOverrides: Record<string, string>;
  autoCyclePhotos: boolean;
  fireworkIntensity: FireworkIntensity;
  previewCelebration: boolean;
  testTargetMs: number | null;
  promoSlideEnabled?: boolean;
  promoSlideIntervalSeconds?: number;
  promoSlideAnchorMs?: number;
  promoSlideManualUntilMs?: number | null;
  /** Epoch ms of when the operator pushed this snapshot */
  updatedAt: number;
  /** Monotonic sequence counter to reject out-of-order messages */
  seq: number;
}

export type PresentMessage =
  | { type: 'SYNC_STATE'; payload: PresentStateSnapshot }
  | { type: 'FIRE_SALVO'; count: number; sentAt: number }
  | { type: 'REQUEST_SYNC'; sentAt: number }
  | { type: 'TV_ALIVE'; sentAt: number }
  | { type: 'TV_BYE'; sentAt: number };

export function isPresentModeUrl(search: string): boolean {
  try {
    const params = new URLSearchParams(search);
    return params.get('mode') === 'present';
  } catch {
    return false;
  }
}

export function buildPresentSnapshot(
  settings: CountdownSettings,
  testTargetMs: number | null,
  seq: number,
  nowMs = Date.now(),
  promoMeta?: {
    anchorMs?: number;
    manualUntilMs?: number | null;
  }
): PresentStateSnapshot {
  return {
    hotelName: settings.hotelName,
    headline: settings.headline,
    celebrationTitle: settings.celebrationTitle,
    celebrationSubtitle: settings.celebrationSubtitle,
    timezone: settings.timezone,
    photoId: settings.photoId,
    photoOverrides: { ...settings.photoOverrides },
    autoCyclePhotos: settings.autoCyclePhotos,
    fireworkIntensity: settings.fireworkIntensity,
    previewCelebration: settings.previewCelebration,
    testTargetMs: typeof testTargetMs === 'number' && Number.isFinite(testTargetMs) ? testTargetMs : null,
    promoSlideEnabled: settings.promoSlideEnabled,
    promoSlideIntervalSeconds: settings.promoSlideIntervalSeconds,
    promoSlideAnchorMs:
      typeof promoMeta?.anchorMs === 'number' && Number.isFinite(promoMeta.anchorMs)
        ? promoMeta.anchorMs
        : nowMs,
    promoSlideManualUntilMs:
      typeof promoMeta?.manualUntilMs === 'number' && Number.isFinite(promoMeta.manualUntilMs)
        ? promoMeta.manualUntilMs
        : null,
    updatedAt: nowMs,
    seq,
  };
}

/**
 * Accepts an incoming snapshot only if it is structurally valid
 * and strictly newer than the last applied snapshot.
 */
export function shouldAcceptSnapshot(
  incoming: unknown,
  lastUpdatedAt: number,
  lastSeq: number
): incoming is PresentStateSnapshot {
  if (!incoming || typeof incoming !== 'object') return false;
  const candidate = incoming as Partial<PresentStateSnapshot>;
  if (typeof candidate.hotelName !== 'string') return false;
  if (typeof candidate.photoId !== 'string') return false;
  if (typeof candidate.updatedAt !== 'number' || !Number.isFinite(candidate.updatedAt)) return false;
  if (typeof candidate.seq !== 'number' || !Number.isFinite(candidate.seq)) return false;
  if (!candidate.photoOverrides || typeof candidate.photoOverrides !== 'object') return false;

  if (candidate.updatedAt > lastUpdatedAt) return true;
  if (candidate.updatedAt === lastUpdatedAt && candidate.seq > lastSeq) return true;
  return false;
}

export function savePresentSnapshot(snapshot: PresentStateSnapshot): void {
  try {
    window.localStorage.setItem(PRESENT_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Fallback without photo overrides if storage quota is full
    try {
      const compact: PresentStateSnapshot = { ...snapshot, photoOverrides: {} };
      window.localStorage.setItem(PRESENT_STORAGE_KEY, JSON.stringify(compact));
    } catch {
      // Ignore storage errors silently
    }
  }
}

export function loadPresentSnapshot(): PresentStateSnapshot | null {
  try {
    const raw = window.localStorage.getItem(PRESENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!shouldAcceptSnapshot(parsed, -1, -1)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export interface PresentTransport {
  post: (message: PresentMessage) => void;
  close: () => void;
}

/**
 * Creates a same-origin BroadcastChannel transport with safe fallback
 * for browsers where BroadcastChannel is unavailable.
 */
export function createPresentTransport(
  onMessage: (message: PresentMessage) => void
): PresentTransport {
  let channel: BroadcastChannel | null = null;
  try {
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      channel = new BroadcastChannel(PRESENT_CHANNEL_NAME);
      channel.onmessage = (event: MessageEvent<PresentMessage>) => {
        if (event.data && typeof event.data === 'object' && typeof event.data.type === 'string') {
          onMessage(event.data);
        }
      };
    }
  } catch {
    channel = null;
  }

  const handleStorage = (event: StorageEvent) => {
    if (event.key !== PRESENT_STORAGE_KEY || !event.newValue) return;
    try {
      const parsed = JSON.parse(event.newValue) as unknown;
      if (shouldAcceptSnapshot(parsed, -1, -1)) {
        onMessage({ type: 'SYNC_STATE', payload: parsed });
      }
    } catch {
      // Ignore malformed storage events
    }
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', handleStorage);
  }

  return {
    post: (message: PresentMessage) => {
      if (message.type === 'SYNC_STATE') {
        savePresentSnapshot(message.payload);
      }
      if (channel) {
        try {
          channel.postMessage(message);
        } catch {
          // Ignore disconnected channel errors
        }
      }
    },
    close: () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('storage', handleStorage);
      }
      if (channel) {
        try {
          channel.close();
        } catch {
          // Ignore close errors
        }
        channel = null;
      }
    },
  };
}
