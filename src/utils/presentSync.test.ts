import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SETTINGS } from '../data/presets';
import {
  buildPresentSnapshot,
  isPresentModeUrl,
  shouldAcceptSnapshot,
} from './presentSync';

test('isPresentModeUrl detects ?mode=present accurately', () => {
  assert.equal(isPresentModeUrl('?mode=present'), true);
  assert.equal(isPresentModeUrl('?foo=bar&mode=present'), true);
  assert.equal(isPresentModeUrl('?mode=operator'), false);
  assert.equal(isPresentModeUrl(''), false);
});

test('buildPresentSnapshot copies settings and sanitizes invalid testTargetMs', () => {
  const snap = buildPresentSnapshot(DEFAULT_SETTINGS, Number.NaN, 3, 1_000_000);
  assert.equal(snap.hotelName, 'Hotel Ciputra Jakarta');
  assert.equal(snap.testTargetMs, null);
  assert.equal(snap.seq, 3);
  assert.equal(snap.updatedAt, 1_000_000);

  const withTest = buildPresentSnapshot(DEFAULT_SETTINGS, 2_000_000, 4, 1_000_500);
  assert.equal(withTest.testTargetMs, 2_000_000);
});

test('shouldAcceptSnapshot rejects stale, out-of-order, or malformed payloads', () => {
  const s1 = buildPresentSnapshot(DEFAULT_SETTINGS, null, 1, 1000);
  const s2 = buildPresentSnapshot(DEFAULT_SETTINGS, null, 2, 1000);
  const s3 = buildPresentSnapshot(DEFAULT_SETTINGS, null, 1, 2000);

  assert.equal(shouldAcceptSnapshot(s1, -1, -1), true);
  assert.equal(shouldAcceptSnapshot(s2, 1000, 1), true);
  assert.equal(shouldAcceptSnapshot(s1, 1000, 2), false);
  assert.equal(shouldAcceptSnapshot(s3, 1000, 99), true);
  assert.equal(shouldAcceptSnapshot(s1, 2000, 1), false);
  assert.equal(shouldAcceptSnapshot(null, -1, -1), false);
  assert.equal(shouldAcceptSnapshot({ hotelName: 'x' }, -1, -1), false);
});
