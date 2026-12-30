import test from 'node:test';
import assert from 'node:assert/strict';
import { computeCountdown, getNextNewYearTarget, computeTestTargetMs } from './countdown';
import { resolveMusicButtonMode, shouldAutoStartMusicOnFinalTen } from './musicTrigger';

test('music button enters Standby (not immediate play) when >10s remain and auto-start is enabled', () => {
  assert.equal(
    resolveMusicButtonMode({
      autoStartEnabled: true,
      phase: 'normal',
      isCelebration: false,
      isMusicPlaying: false,
      isMusicArmed: false,
    }),
    'arm-standby'
  );

  assert.equal(
    resolveMusicButtonMode({
      autoStartEnabled: true,
      phase: 'final-minute',
      isCelebration: false,
      isMusicPlaying: false,
      isMusicArmed: true,
    }),
    'cancel-standby'
  );

  // Inside final 10s or celebration, button plays immediately
  assert.equal(
    resolveMusicButtonMode({
      autoStartEnabled: true,
      phase: 'final-ten',
      isCelebration: false,
      isMusicPlaying: false,
      isMusicArmed: false,
    }),
    'play-now'
  );

  assert.equal(
    resolveMusicButtonMode({
      autoStartEnabled: false,
      phase: 'normal',
      isCelebration: false,
      isMusicPlaying: false,
      isMusicArmed: false,
    }),
    'play-now'
  );

  assert.equal(
    resolveMusicButtonMode({
      autoStartEnabled: true,
      phase: 'final-ten',
      isCelebration: false,
      isMusicPlaying: true,
      isMusicArmed: false,
    }),
    'stop-playing'
  );
});

test('auto-starts music when real Jakarta WIB clock enters final 10 seconds', () => {
  const locked = getNextNewYearTarget(Date.UTC(2026, 11, 31, 16, 59, 0), 'Asia/Jakarta');

  const at11 = computeCountdown(Date.UTC(2026, 11, 31, 16, 59, 49, 0), locked.targetMs);
  assert.equal(
    shouldAutoStartMusicOnFinalTen({
      enabled: true,
      phase: at11.phase,
      isCelebration: at11.isComplete,
      isMusicPlaying: false,
      isMusicArmed: true,
      activeTargetMs: locked.targetMs,
      lastTriggeredTargetMs: null,
    }),
    false
  );

  const at10 = computeCountdown(Date.UTC(2026, 11, 31, 16, 59, 50, 0), locked.targetMs);
  assert.equal(at10.phase, 'final-ten');
  assert.equal(
    shouldAutoStartMusicOnFinalTen({
      enabled: true,
      phase: at10.phase,
      isCelebration: at10.isComplete,
      isMusicPlaying: false,
      isMusicArmed: true,
      activeTargetMs: locked.targetMs,
      lastTriggeredTargetMs: null,
    }),
    true
  );
});

test('does not re-trigger after firing for the same target (respects manual mute)', () => {
  const targetMs = computeTestTargetMs(1_000_000, 10);
  const at7 = computeCountdown(1_003_000, targetMs);
  assert.equal(at7.phase, 'final-ten');

  assert.equal(
    shouldAutoStartMusicOnFinalTen({
      enabled: true,
      phase: at7.phase,
      isCelebration: at7.isComplete,
      isMusicPlaying: false,
      isMusicArmed: false,
      activeTargetMs: targetMs,
      lastTriggeredTargetMs: targetMs,
    }),
    false
  );
});

test('fires again for a brand new test target timestamp and respects disabled setting', () => {
  const oldTarget = computeTestTargetMs(1_000_000, 10);
  const newTarget = computeTestTargetMs(1_050_000, 10);

  assert.equal(
    shouldAutoStartMusicOnFinalTen({
      enabled: true,
      phase: 'final-ten',
      isCelebration: false,
      isMusicPlaying: false,
      isMusicArmed: true,
      activeTargetMs: newTarget,
      lastTriggeredTargetMs: oldTarget,
    }),
    true
  );

  assert.equal(
    shouldAutoStartMusicOnFinalTen({
      enabled: false,
      phase: 'final-ten',
      isCelebration: false,
      isMusicPlaying: false,
      isMusicArmed: false,
      activeTargetMs: newTarget,
      lastTriggeredTargetMs: null,
    }),
    false
  );
});
