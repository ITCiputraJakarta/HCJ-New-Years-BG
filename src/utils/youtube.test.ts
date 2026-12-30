import test from 'node:test';
import assert from 'node:assert/strict';
import { getYouTubeErrorMessage, parseYouTubeVideo } from './youtube';

test('parseYouTubeVideo extracts ohMO-rZXies and strips RD mix/radio params', () => {
  const raw = 'https://www.youtube.com/watch?v=ohMO-rZXies&list=RDohMO-rZXies&start_radio=1';
  const parsed = parseYouTubeVideo(raw);
  assert.ok(parsed);
  assert.equal(parsed.videoId, 'ohMO-rZXies');
  assert.equal(parsed.hadRadioOrPlaylist, true);
  assert.equal(parsed.canonicalUrl, 'https://www.youtube.com/watch?v=ohMO-rZXies');
  assert.ok(parsed.embedUrl.includes('start=2'));
  assert.ok(!parsed.embedUrl.includes('loop=1'));
  assert.ok(!parsed.embedUrl.includes('playlist='));
  assert.ok(!parsed.embedUrl.includes('RDohMO-rZXies'));
});

test('parseYouTubeVideo supports youtu.be, embed, shorts, and raw ID', () => {
  assert.equal(parseYouTubeVideo('https://youtu.be/ohMO-rZXies')?.videoId, 'ohMO-rZXies');
  assert.equal(parseYouTubeVideo('https://www.youtube.com/embed/ohMO-rZXies')?.videoId, 'ohMO-rZXies');
  assert.equal(parseYouTubeVideo('https://youtube.com/shorts/ohMO-rZXies')?.videoId, 'ohMO-rZXies');
  assert.equal(parseYouTubeVideo('ohMO-rZXies')?.videoId, 'ohMO-rZXies');
});

test('parseYouTubeVideo rejects invalid URLs and non-YouTube hosts', () => {
  assert.equal(parseYouTubeVideo(''), null);
  assert.equal(parseYouTubeVideo('https://example.com/watch?v=ohMO-rZXies'), null);
  assert.equal(parseYouTubeVideo('https://www.youtube.com/watch?v=short'), null);
  assert.equal(parseYouTubeVideo('not-a-url'), null);
});

test('getYouTubeErrorMessage returns clear Indonesian messages', () => {
  assert.match(getYouTubeErrorMessage(150), /embed/i);
  assert.match(getYouTubeErrorMessage(100), /pribadi/i);
  assert.match(getYouTubeErrorMessage(999), /internet/i);
});
