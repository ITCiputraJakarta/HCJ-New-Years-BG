export const PROMO_SLIDE_SRC = '/assets/aistudio/Backdrop___3_x_2_m____Presentation___1__cb05189a.png';
export const PROMO_SLIDE_ALT = 'Hotel Ciputra Jakarta — Back to School Class of 2027';
export const PROMO_SLIDE_DURATION_SECONDS = 25;
export const PROMO_SLIDE_DURATION_MS = PROMO_SLIDE_DURATION_SECONDS * 1000;
export const PROMO_LOCKOUT_BEFORE_TARGET_MS = 30 * 60 * 1000; // 30 minutes
export const DEFAULT_PROMO_CLOCK_INTERVAL_SECONDS = 60;

export const PROMO_INTERVAL_OPTIONS: Array<{ seconds: number; label: string }> = [
  { seconds: 30, label: '30 dtk' },
  { seconds: 60, label: '60 dtk' },
  { seconds: 120, label: '2 mnt' },
  { seconds: 300, label: '5 mnt' },
];

export interface PromoSlideInput {
  enabled: boolean;
  clockIntervalSeconds: number;
  nowMs: number;
  activeTargetMs: number;
  isCelebration: boolean;
  /** Epoch ms when the current clock->slide cycle started */
  cycleAnchorMs: number;
  /** Optional epoch ms until which a manually triggered 25s slide should remain shown */
  manualShowUntilMs: number | null;
}

export interface PromoSlideState {
  isVisible: boolean;
  isManual: boolean;
  /** True when within 30 minutes of the target (or during celebration) */
  isLockedToClock: boolean;
  /** Seconds remaining on the active 25s slide (0 when hidden) */
  remainingSlideSeconds: number;
  /** Seconds until the next automatic slide appears (null when locked/disabled/visible) */
  nextSlideInSeconds: number | null;
}

export function sanitizePromoIntervalSeconds(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return DEFAULT_PROMO_CLOCK_INTERVAL_SECONDS;
  }
  return Math.max(15, Math.min(1800, Math.round(value)));
}

/**
 * Pure deterministic scheduler for the 25-second full-screen promo slide.
 * - Shows for 25 full seconds, then returns cleanly to the countdown clock.
 * - Strictly locks to the countdown clock once <= 30 minutes remain before New Year
 *   (or during the midnight celebration), overriding both auto and manual triggers.
 */
export function computePromoSlideState({
  enabled,
  clockIntervalSeconds,
  nowMs,
  activeTargetMs,
  isCelebration,
  cycleAnchorMs,
  manualShowUntilMs,
}: PromoSlideInput): PromoSlideState {
  const remainingTargetMs = activeTargetMs - nowMs;
  const isLockedToClock = isCelebration || remainingTargetMs <= PROMO_LOCKOUT_BEFORE_TARGET_MS;

  if (isLockedToClock) {
    return {
      isVisible: false,
      isManual: false,
      isLockedToClock: true,
      remainingSlideSeconds: 0,
      nextSlideInSeconds: null,
    };
  }

  // Manual 25-second trigger takes precedence (unless locked by the 30-min rule above)
  if (typeof manualShowUntilMs === 'number' && Number.isFinite(manualShowUntilMs) && nowMs < manualShowUntilMs) {
    return {
      isVisible: true,
      isManual: true,
      isLockedToClock: false,
      remainingSlideSeconds: Math.max(1, Math.ceil((manualShowUntilMs - nowMs) / 1000)),
      nextSlideInSeconds: null,
    };
  }

  if (!enabled) {
    return {
      isVisible: false,
      isManual: false,
      isLockedToClock: false,
      remainingSlideSeconds: 0,
      nextSlideInSeconds: null,
    };
  }

  const safeIntervalMs = sanitizePromoIntervalSeconds(clockIntervalSeconds) * 1000;
  const cycleMs = safeIntervalMs + PROMO_SLIDE_DURATION_MS;
  const elapsed = Math.max(0, nowMs - cycleAnchorMs);
  const posInCycle = elapsed % cycleMs;

  if (posInCycle >= safeIntervalMs) {
    const remainingMs = cycleMs - posInCycle;
    return {
      isVisible: true,
      isManual: false,
      isLockedToClock: false,
      remainingSlideSeconds: Math.max(1, Math.ceil(remainingMs / 1000)),
      nextSlideInSeconds: null,
    };
  }

  const untilNextMs = safeIntervalMs - posInCycle;
  return {
    isVisible: false,
    isManual: false,
    isLockedToClock: false,
    remainingSlideSeconds: 0,
    nextSlideInSeconds: Math.max(1, Math.ceil(untilNextMs / 1000)),
  };
}
