import type { CountdownPhase } from './countdown';

export interface AutoStartMusicInput {
  enabled: boolean;
  phase: CountdownPhase;
  isCelebration: boolean;
  isMusicPlaying: boolean;
  isMusicArmed: boolean;
  activeTargetMs: number;
  lastTriggeredTargetMs: number | null;
}

export type MusicButtonMode = 'play-now' | 'arm-standby' | 'cancel-standby' | 'stop-playing';

/**
 * Computes what the top-bar Music button should do based on countdown phase:
 * - Before the final 10 seconds (when auto-start is enabled): toggles Standby/Armed
 *   instead of immediately playing audio.
 * - During the final 10 seconds or midnight celebration (or when auto-start is disabled):
 *   toggles audible playback immediately.
 */
export function resolveMusicButtonMode(params: {
  autoStartEnabled: boolean;
  phase: CountdownPhase;
  isCelebration: boolean;
  isMusicPlaying: boolean;
  isMusicArmed: boolean;
}): MusicButtonMode {
  if (params.isMusicPlaying) return 'stop-playing';
  const canWaitInStandby =
    params.autoStartEnabled && params.phase !== 'final-ten' && !params.isCelebration;
  if (canWaitInStandby) {
    return params.isMusicArmed ? 'cancel-standby' : 'arm-standby';
  }
  return 'play-now';
}

/**
 * Determines whether background music should automatically start from 0:00
 * when entering the final 10 seconds (real 2027 countdown or ?test=10).
 * Fires at most once per target timestamp so a manual mute is respected.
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
