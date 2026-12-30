import type { CountdownPhase } from './countdown';

export interface AutoStartMusicInput {
  enabled: boolean;
  phase: CountdownPhase;
  isCelebration: boolean;
  isMusicPlaying: boolean;
  activeTargetMs: number;
  lastTriggeredTargetMs: number | null;
}

/**
 * Determines whether background music should automatically start for the
 * active target timestamp when entering the final 10 seconds (real or test).
 * Fires at most once per target so a manual mute by the Operator is respected.
 */
export function shouldAutoStartMusicOnFinalTen({
  enabled,
  phase,
  isCelebration,
  isMusicPlaying,
  activeTargetMs,
  lastTriggeredTargetMs,
}: AutoStartMusicInput): boolean {
  if (!enabled) return false;
  if (isCelebration) return false;
  if (isMusicPlaying) return false;
  if (phase !== 'final-ten') return false;
  if (lastTriggeredTargetMs === activeTargetMs) return false;
  return true;
}
