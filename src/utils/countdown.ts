export type TimezoneId = 'Asia/Jakarta' | 'Asia/Makassar' | 'Asia/Jayapura' | 'local';

export interface TimezoneOption {
  id: TimezoneId;
  shortLabel: string;
  label: string;
  /** Offset in minutes relative to UTC; null means browser local timezone */
  offsetMinutes: number | null;
}

export const TIMEZONE_OPTIONS: TimezoneOption[] = [
  { id: 'Asia/Jakarta', shortLabel: 'WIB', label: 'WIB — Waktu Indonesia Barat (UTC+7)', offsetMinutes: 7 * 60 },
  { id: 'Asia/Makassar', shortLabel: 'WITA', label: 'WITA — Waktu Indonesia Tengah (UTC+8)', offsetMinutes: 8 * 60 },
  { id: 'Asia/Jayapura', shortLabel: 'WIT', label: 'WIT — Waktu Indonesia Timur (UTC+9)', offsetMinutes: 9 * 60 },
  { id: 'local', shortLabel: 'Lokal', label: 'Waktu Perangkat Lokal', offsetMinutes: null },
];

export type CountdownPhase = 'normal' | 'final-minute' | 'final-ten' | 'celebration';

export interface CountdownSnapshot {
  totalMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isComplete: boolean;
  phase: CountdownPhase;
}

export function getTimezoneOption(timezoneId: TimezoneId): TimezoneOption {
  return TIMEZONE_OPTIONS.find((tz) => tz.id === timezoneId) ?? TIMEZONE_OPTIONS[0];
}

/**
 * Computes the UTC epoch timestamp (ms) of the next January 1st 00:00:00
 * in the selected timezone relative to `nowMs`.
 */
export function getNextNewYearTarget(nowMs: number, timezoneId: TimezoneId): {
  targetYear: number;
  targetMs: number;
  shortLabel: string;
} {
  const tz = getTimezoneOption(timezoneId);

  if (tz.offsetMinutes === null) {
    const nowLocal = new Date(nowMs);
    const targetYear = nowLocal.getFullYear() + 1;
    const targetMs = new Date(targetYear, 0, 1, 0, 0, 0, 0).getTime();
    return { targetYear, targetMs, shortLabel: getLocalZoneShortLabel(nowLocal) };
  }

  const offsetMs = tz.offsetMinutes * 60_000;
  const shiftedNow = new Date(nowMs + offsetMs);
  const targetYear = shiftedNow.getUTCFullYear() + 1;
  const targetMs = Date.UTC(targetYear, 0, 1, 0, 0, 0, 0) - offsetMs;
  return { targetYear, targetMs, shortLabel: tz.shortLabel };
}

function getLocalZoneShortLabel(date: Date): string {
  const offsetHours = -date.getTimezoneOffset() / 60;
  if (offsetHours === 7) return 'WIB';
  if (offsetHours === 8) return 'WITA';
  if (offsetHours === 9) return 'WIT';
  const sign = offsetHours >= 0 ? '+' : '';
  return `UTC${sign}${offsetHours}`;
}

/**
 * Computes remaining days/hours/minutes/seconds and display phase
 * using ceiling-second precision so 00:00:01 flips cleanly to 00:00:00.
 */
export function computeCountdown(nowMs: number, targetMs: number): CountdownSnapshot {
  const rawRemaining = targetMs - nowMs;

  if (rawRemaining <= 0) {
    return {
      totalMs: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isComplete: true,
      phase: 'celebration',
    };
  }

  const totalSeconds = Math.ceil(rawRemaining / 1000);
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);
  const seconds = totalSeconds % 60;

  let phase: CountdownPhase = 'normal';
  if (totalSeconds <= 10) {
    phase = 'final-ten';
  } else if (totalSeconds <= 60) {
    phase = 'final-minute';
  }

  return {
    totalMs: rawRemaining,
    days,
    hours,
    minutes,
    seconds,
    isComplete: false,
    phase,
  };
}

export function padTwoDigits(value: number): string {
  const safe = Math.max(0, Math.floor(value));
  return safe < 10 ? `0${safe}` : String(safe);
}

/**
 * Formats the target Eve date subtitle in clean Indonesian prose, e.g.
 * "31 Desember 2026 · 00:00 WIB"
 */
export function formatEventSubtitle(targetYear: number, shortLabel: string): string {
  const eveYear = targetYear - 1;
  return `Malam 31 Desember ${eveYear} menuju 1 Januari ${targetYear} · ${shortLabel}`;
}

/**
 * Parses a datetime-local string (YYYY-MM-DDTHH:mm) into epoch ms.
 * Returns null if invalid.
 */
export function parseCustomTargetMs(input: string): number | null {
  if (!input || !input.trim()) return null;
  const parsed = Date.parse(input);
  if (Number.isNaN(parsed)) return null;
  return parsed;
}

/**
 * Returns a temporary target timestamp `seconds` ahead of `nowMs`
 * for testing the final countdown transition into the midnight celebration.
 */
export function computeTestTargetMs(nowMs: number, seconds = 10): number {
  const safeSeconds = Math.max(1, Math.floor(seconds));
  return nowMs + safeSeconds * 1000;
}
