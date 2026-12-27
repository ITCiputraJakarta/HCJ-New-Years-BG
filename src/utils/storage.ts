import { DEFAULT_SETTINGS, type CountdownSettings } from '../data/presets';

const STORAGE_KEY = 'hc_ny_countdown_settings_v1';

export function loadSettings(): CountdownSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<CountdownSettings>;
    const migratedTitle =
      parsed.celebrationTitle === 'Selamat Tahun Baru'
        ? DEFAULT_SETTINGS.celebrationTitle
        : parsed.celebrationTitle ?? DEFAULT_SETTINGS.celebrationTitle;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      celebrationTitle: migratedTitle,
      // Always start outside preview mode on fresh reload so the live countdown is shown
      previewCelebration: false,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/**
 * Persists settings to localStorage.
 * If the payload exceeds storage quota (e.g., large uploaded photo),
 * falls back to saving all settings except customPhotoDataUrl and reports false.
 */
export function saveSettings(settings: CountdownSettings): { persistedCustomPhoto: boolean } {
  const safeSettings: CountdownSettings = {
    ...settings,
    previewCelebration: false,
  };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(safeSettings));
    return { persistedCustomPhoto: Boolean(settings.customPhotoDataUrl) };
  } catch {
    try {
      const withoutPhoto: CountdownSettings = { ...safeSettings, customPhotoDataUrl: null };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(withoutPhoto));
    } catch {
      // Ignore quota or disabled storage errors silently
    }
    return { persistedCustomPhoto: false };
  }
}

export function resetSettingsStorage(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}
