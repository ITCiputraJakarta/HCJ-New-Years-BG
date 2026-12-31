import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PROMO_LOCKOUT_BEFORE_TARGET_MS,
  PROMO_SLIDE_DURATION_MS,
  computePromoSlideState,
  sanitizePromoIntervalSeconds,
} from './promoSlide';

const BASE_ANCHOR = Date.UTC(2026, 11, 31, 10, 0, 0); // 17:00 WIB
const TARGET_2027 = Date.UTC(2026, 11, 31, 17, 0, 0); // 2027-01-01 00:00:00 WIB

test('shows clock for interval, then promo slide for full 25s, then returns to clock', () => {
  const intervalSec = 60;
  const intervalMs = intervalSec * 1000;

  // At t=0: clock is visible, next slide in 60s
  const start = computePromoSlideState({
    enabled: true,
    clockIntervalSeconds: intervalSec,
    nowMs: BASE_ANCHOR,
    activeTargetMs: TARGET_2027,
    isCelebration: false,
    cycleAnchorMs: BASE_ANCHOR,
    manualShowUntilMs: null,
  });
  assert.equal(start.isVisible, false);
  assert.equal(start.isLockedToClock, false);
  assert.equal(start.nextSlideInSeconds, 60);

  // At t=59.9s: still clock
  const justBefore = computePromoSlideState({
    enabled: true,
    clockIntervalSeconds: intervalSec,
    nowMs: BASE_ANCHOR + intervalMs - 100,
    activeTargetMs: TARGET_2027,
    isCelebration: false,
    cycleAnchorMs: BASE_ANCHOR,
    manualShowUntilMs: null,
  });
  assert.equal(justBefore.isVisible, false);
  assert.equal(justBefore.nextSlideInSeconds, 1);

  // At t=60.0s: slide opens with 25s remaining
  const slideStart = computePromoSlideState({
    enabled: true,
    clockIntervalSeconds: intervalSec,
    nowMs: BASE_ANCHOR + intervalMs,
    activeTargetMs: TARGET_2027,
    isCelebration: false,
    cycleAnchorMs: BASE_ANCHOR,
    manualShowUntilMs: null,
  });
  assert.equal(slideStart.isVisible, true);
  assert.equal(slideStart.isManual, false);
  assert.equal(slideStart.remainingSlideSeconds, 25);

  // At t=84.9s: still on slide, 1s remaining
  const slideEnd = computePromoSlideState({
    enabled: true,
    clockIntervalSeconds: intervalSec,
    nowMs: BASE_ANCHOR + intervalMs + PROMO_SLIDE_DURATION_MS - 100,
    activeTargetMs: TARGET_2027,
    isCelebration: false,
    cycleAnchorMs: BASE_ANCHOR,
    manualShowUntilMs: null,
  });
  assert.equal(slideEnd.isVisible, true);
  assert.equal(slideEnd.remainingSlideSeconds, 1);

  // At t=85.0s: back to clock for another full 60s
  const backToClock = computePromoSlideState({
    enabled: true,
    clockIntervalSeconds: intervalSec,
    nowMs: BASE_ANCHOR + intervalMs + PROMO_SLIDE_DURATION_MS,
    activeTargetMs: TARGET_2027,
    isCelebration: false,
    cycleAnchorMs: BASE_ANCHOR,
    manualShowUntilMs: null,
  });
  assert.equal(backToClock.isVisible, false);
  assert.equal(backToClock.nextSlideInSeconds, 60);
});

test('strictly locks to countdown clock at 30 minutes or less before New Year', () => {
  // 30m + 1s remaining: slide is allowed
  const justOutside = computePromoSlideState({
    enabled: true,
    clockIntervalSeconds: 60,
    nowMs: TARGET_2027 - PROMO_LOCKOUT_BEFORE_TARGET_MS - 1000,
    activeTargetMs: TARGET_2027,
    isCelebration: false,
    cycleAnchorMs: TARGET_2027 - PROMO_LOCKOUT_BEFORE_TARGET_MS - 62_000,
    manualShowUntilMs: null,
  });
  assert.equal(justOutside.isLockedToClock, false);
  assert.equal(justOutside.isVisible, true);

  // Exactly 30m remaining: locked to clock (overrides both auto and manual!)
  const exactLock = computePromoSlideState({
    enabled: true,
    clockIntervalSeconds: 60,
    nowMs: TARGET_2027 - PROMO_LOCKOUT_BEFORE_TARGET_MS,
    activeTargetMs: TARGET_2027,
    isCelebration: false,
    cycleAnchorMs: TARGET_2027 - PROMO_LOCKOUT_BEFORE_TARGET_MS - 62_000,
    manualShowUntilMs: TARGET_2027 - PROMO_LOCKOUT_BEFORE_TARGET_MS + 25_000,
  });
  assert.equal(exactLock.isLockedToClock, true);
  assert.equal(exactLock.isVisible, false);
  assert.equal(exactLock.nextSlideInSeconds, null);

  // Final 10s test target: locked to clock
  const finalTen = computePromoSlideState({
    enabled: true,
    clockIntervalSeconds: 60,
    nowMs: BASE_ANCHOR,
    activeTargetMs: BASE_ANCHOR + 10_000,
    isCelebration: false,
    cycleAnchorMs: BASE_ANCHOR - 62_000,
    manualShowUntilMs: BASE_ANCHOR + 25_000,
  });
  assert.equal(finalTen.isLockedToClock, true);
  assert.equal(finalTen.isVisible, false);

  // Celebration screen: locked away from slide
  const celebration = computePromoSlideState({
    enabled: true,
    clockIntervalSeconds: 60,
    nowMs: BASE_ANCHOR,
    activeTargetMs: TARGET_2027,
    isCelebration: true,
    cycleAnchorMs: BASE_ANCHOR - 62_000,
    manualShowUntilMs: BASE_ANCHOR + 25_000,
  });
  assert.equal(celebration.isLockedToClock, true);
  assert.equal(celebration.isVisible, false);
});

test('manual trigger displays slide for 25s even if auto-rotation is disabled', () => {
  const manual = computePromoSlideState({
    enabled: false,
    clockIntervalSeconds: 60,
    nowMs: BASE_ANCHOR,
    activeTargetMs: TARGET_2027,
    isCelebration: false,
    cycleAnchorMs: BASE_ANCHOR,
    manualShowUntilMs: BASE_ANCHOR + 25_000,
  });
  assert.equal(manual.isVisible, true);
  assert.equal(manual.isManual, true);
  assert.equal(manual.remainingSlideSeconds, 25);

  const afterManual = computePromoSlideState({
    enabled: false,
    clockIntervalSeconds: 60,
    nowMs: BASE_ANCHOR + 25_000,
    activeTargetMs: TARGET_2027,
    isCelebration: false,
    cycleAnchorMs: BASE_ANCHOR,
    manualShowUntilMs: BASE_ANCHOR + 25_000,
  });
  assert.equal(afterManual.isVisible, false);
  assert.equal(afterManual.isManual, false);
});

test('sanitizePromoIntervalSeconds clamps out-of-range values', () => {
  assert.equal(sanitizePromoIntervalSeconds(NaN), 60);
  assert.equal(sanitizePromoIntervalSeconds(5), 15);
  assert.equal(sanitizePromoIntervalSeconds(9999), 1800);
  assert.equal(sanitizePromoIntervalSeconds(120), 120);
});
