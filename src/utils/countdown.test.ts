import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCountdown,
  computeTestTargetMs,
  formatEventSubtitle,
  getNextNewYearTarget,
  padTwoDigits,
  parseCustomTargetMs,
} from './countdown';

test('getNextNewYearTarget computes Jan 1 midnight in WIB (UTC+7)', () => {
  // 2026-12-27 10:00:00 UTC === 2026-12-27 17:00:00 WIB
  const nowMs = Date.UTC(2026, 11, 27, 10, 0, 0);
  const target = getNextNewYearTarget(nowMs, 'Asia/Jakarta');

  assert.equal(target.targetYear, 2027);
  assert.equal(target.shortLabel, 'WIB');
  // 2027-01-01 00:00:00 WIB === 2026-12-31 17:00:00 UTC
  assert.equal(target.targetMs, Date.UTC(2026, 11, 31, 17, 0, 0));
});

test('getNextNewYearTarget rolls over to next year right after midnight in WITA (UTC+8)', () => {
  // 2026-12-31 16:00:01 UTC === 2027-01-01 00:00:01 WITA
  const nowMs = Date.UTC(2026, 11, 31, 16, 0, 1);
  const target = getNextNewYearTarget(nowMs, 'Asia/Makassar');

  assert.equal(target.targetYear, 2028);
  assert.equal(target.shortLabel, 'WITA');
  assert.equal(target.targetMs, Date.UTC(2027, 11, 31, 16, 0, 0));
});

test('getNextNewYearTarget supports WIT (UTC+9)', () => {
  // 2026-12-31 14:59:50 UTC === 2026-12-31 23:59:50 WIT
  const nowMs = Date.UTC(2026, 11, 31, 14, 59, 50);
  const target = getNextNewYearTarget(nowMs, 'Asia/Jayapura');

  assert.equal(target.targetYear, 2027);
  assert.equal(target.shortLabel, 'WIT');
  assert.equal(target.targetMs - nowMs, 10_000);
});

test('computeCountdown breaks down days, hours, minutes, and seconds cleanly', () => {
  const targetMs = Date.UTC(2026, 11, 31, 17, 0, 0);
  const nowMs = targetMs - (2 * 86_400 + 5 * 3_600 + 14 * 60 + 9) * 1000;
  const snap = computeCountdown(nowMs, targetMs);

  assert.equal(snap.days, 2);
  assert.equal(snap.hours, 5);
  assert.equal(snap.minutes, 14);
  assert.equal(snap.seconds, 9);
  assert.equal(snap.isComplete, false);
  assert.equal(snap.phase, 'normal');
});

test('computeCountdown detects final-minute and final-ten phases', () => {
  const targetMs = 1_000_000;

  assert.equal(computeCountdown(targetMs - 60_000, targetMs).phase, 'final-minute');
  assert.equal(computeCountdown(targetMs - 11_000, targetMs).phase, 'final-minute');
  assert.equal(computeCountdown(targetMs - 10_000, targetMs).phase, 'final-ten');
  assert.equal(computeCountdown(targetMs - 100, targetMs).phase, 'final-ten');
  assert.equal(computeCountdown(targetMs - 100, targetMs).seconds, 1);
});

test('computeCountdown clamps to zero and enters celebration phase at or past target', () => {
  const targetMs = 1_000_000;
  const exact = computeCountdown(targetMs, targetMs);
  assert.equal(exact.isComplete, true);
  assert.equal(exact.phase, 'celebration');
  assert.equal(exact.days, 0);
  assert.equal(exact.hours, 0);
  assert.equal(exact.minutes, 0);
  assert.equal(exact.seconds, 0);

  const past = computeCountdown(targetMs + 50_000, targetMs);
  assert.equal(past.isComplete, true);
  assert.equal(past.totalMs, 0);
});

test('padTwoDigits and formatEventSubtitle produce clean Indonesian strings', () => {
  assert.equal(padTwoDigits(0), '00');
  assert.equal(padTwoDigits(7), '07');
  assert.equal(padTwoDigits(12), '12');
  assert.equal(padTwoDigits(-3), '00');
  assert.equal(
    formatEventSubtitle(2027, 'WIB'),
    'Malam 31 Desember 2026 menuju 1 Januari 2027 · WIB'
  );
});

test('parseCustomTargetMs validates date strings cleanly', () => {
  assert.equal(parseCustomTargetMs(''), null);
  assert.equal(parseCustomTargetMs('not-a-date'), null);
  assert.equal(typeof parseCustomTargetMs('2027-01-01T00:00'), 'number');
});

test('computeTestTargetMs builds a 10-second test target and clamps invalid values', () => {
  const nowMs = 1_000_000;
  const target10 = computeTestTargetMs(nowMs);
  assert.equal(target10, nowMs + 10_000);

  const snap = computeCountdown(nowMs, target10);
  assert.equal(snap.phase, 'final-ten');
  assert.equal(snap.seconds, 10);
  assert.equal(snap.isComplete, false);

  assert.equal(computeTestTargetMs(nowMs, 0), nowMs + 1_000);
});

test('locked Jakarta WIB target transitions cleanly from 10s -> 1s -> 00:00 celebration', () => {
  // Opened on 2026-12-31 23:59:00 WIB (16:59:00 UTC)
  const locked = getNextNewYearTarget(Date.UTC(2026, 11, 31, 16, 59, 0), 'Asia/Jakarta');
  assert.equal(locked.targetYear, 2027);
  assert.equal(locked.shortLabel, 'WIB');
  assert.equal(locked.targetMs, Date.UTC(2026, 11, 31, 17, 0, 0));

  // At 23:59:50.000 WIB -> final-ten, showing 10
  const at10 = computeCountdown(Date.UTC(2026, 11, 31, 16, 59, 50, 0), locked.targetMs);
  assert.equal(at10.phase, 'final-ten');
  assert.equal(at10.seconds, 10);
  assert.equal(at10.isComplete, false);

  // At 23:59:59.900 WIB -> final-ten, showing 1
  const at1 = computeCountdown(Date.UTC(2026, 11, 31, 16, 59, 59, 900), locked.targetMs);
  assert.equal(at1.phase, 'final-ten');
  assert.equal(at1.seconds, 1);
  assert.equal(at1.isComplete, false);

  // At 00:00:00.100 WIB (2027-01-01) -> stays in celebration mode for 2027!
  const afterMidnight = computeCountdown(Date.UTC(2026, 11, 31, 17, 0, 0, 100), locked.targetMs);
  assert.equal(afterMidnight.isComplete, true);
  assert.equal(afterMidnight.phase, 'celebration');
});
