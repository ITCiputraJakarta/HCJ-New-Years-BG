import {
  DEFAULT_SETTINGS,
  HOTEL_PHOTO_PRESETS,
  type CountdownSettings,
} from '../data/presets';
import { sanitizePromoIntervalSeconds } from './promoSlide';

const STORAGE_KEY = 'hc_ny_countdown_settings_v1';

const VALID_PHOTO_IDS = new Set(HOTEL_PHOTO_PRESETS.map((p) => p.id));

function migratePhotoId(rawId: unknown): string {
  if (typeof rawId !== 'string') return DEFAULT_SETTINGS.photoId;
  if (VALID_PHOTO_IDS.has(rawId)) return rawId;
  // Migrate legacy preset IDs from earlier version cleanly
  if (rawId === 'rooftop') return 'pool';
  if (rawId === 'terrace') return 'gallery';
  return DEFAULT_SETTINGS.photoId;
}

function sanitizeOverrides(rawOverrides: unknown): Record<string, string> {
  if (!rawOverrides || typeof rawOverrides !== 'object' || Array.isArray(rawOverrides)) {
    return {};
  }
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(rawOverrides as Record<string, unknown>)) {
    if (VALID_PHOTO_IDS.has(key) && typeof value === 'string' && value.startsWith('data:image/')) {
      result[key] = value;
    }
  }
  return result;
}

export function loadSettings(): CountdownSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<CountdownSettings> & {
      customPhotoDataUrl?: string | null;
    };

    const migratedTitle =
      parsed.celebrationTitle === 'Selamat Tahun Baru'
        ? DEFAULT_SETTINGS.celebrationTitle
        : parsed.celebrationTitle ?? DEFAULT_SETTINGS.celebrationTitle;

    const migratedHotelName =
      parsed.hotelName === 'Hotel Ciputra' || !parsed.hotelName
        ? DEFAULT_SETTINGS.hotelName
        : parsed.hotelName;

    const photoOverrides = sanitizeOverrides(parsed.photoOverrides);
    // Migrate legacy single customPhotoDataUrl into the facade slot if present
    if (
      typeof parsed.customPhotoDataUrl === 'string' &&
      parsed.customPhotoDataUrl.startsWith('data:image/') &&
      !photoOverrides.facade
    ) {
      photoOverrides.facade = parsed.customPhotoDataUrl;
    }

    const safeVolume =
      typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
        ? Math.max(0, Math.min(1, parsed.volume))
        : DEFAULT_SETTINGS.volume;

    const safeYoutubeUrl =
      typeof parsed.youtubeUrl === 'string' && parsed.youtubeUrl.trim().length > 0
        ? parsed.youtubeUrl.trim()
        : DEFAULT_SETTINGS.youtubeUrl;

    const safeMusicMood =
      parsed.musicMood === 'custom'
        ? DEFAULT_SETTINGS.musicMood
        : parsed.musicMood ?? DEFAULT_SETTINGS.musicMood;

    const safeAutoStartMusic =
      typeof parsed.autoStartMusicOnFinalTen === 'boolean'
        ? parsed.autoStartMusicOnFinalTen
        : DEFAULT_SETTINGS.autoStartMusicOnFinalTen;

    const safePromoSlideEnabled =
      typeof parsed.promoSlideEnabled === 'boolean'
        ? parsed.promoSlideEnabled
        : DEFAULT_SETTINGS.promoSlideEnabled;

    const safePromoSlideInterval = sanitizePromoIntervalSeconds(
      parsed.promoSlideIntervalSeconds
    );

    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      hotelName: migratedHotelName,
      celebrationTitle: migratedTitle,
      photoId: migratePhotoId(parsed.photoId),
      photoOverrides,
      musicMood: safeMusicMood,
      youtubeUrl: safeYoutubeUrl,
      autoStartMusicOnFinalTen: safeAutoStartMusic,
      promoSlideEnabled: safePromoSlideEnabled,
      promoSlideIntervalSeconds: safePromoSlideInterval,
      volume: safeVolume,
      // Always start outside preview mode on fresh reload so the live countdown is shown
      previewCelebration: false,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/**
 * Persists settings to localStorage.
 * If the payload exceeds storage quota (e.g., 3 high-res uploaded photos),
 * falls back to saving all non-photo settings and returns persistedOverrides: false.
 */
export function saveSettings(settings: CountdownSettings): { persistedOverrides: boolean } {
  const safeSettings: CountdownSettings = {
    ...settings,
    previewCelebration: false,
  };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(safeSettings));
    return { persistedOverrides: true };
  } catch {
    try {
      const withoutPhotos: CountdownSettings = { ...safeSettings, photoOverrides: {} };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(withoutPhotos));
    } catch {
      // Ignore quota or disabled storage errors silently
    }
    return { persistedOverrides: false };
  }
}

export function resetSettingsStorage(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}
