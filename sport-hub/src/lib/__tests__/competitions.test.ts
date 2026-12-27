import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getCompetitionImages, getCompetitionStatus } from '../../utils/competitions';

const now = new Date('2026-06-15T18:00:00Z');

test('a competition is upcoming before its first day', () => {
  assert.equal(getCompetitionStatus('2026-06-16', '2026-06-18', now), 'UPCOMING');
});

test('a competition is live from its first day through its last', () => {
  assert.equal(getCompetitionStatus('2026-06-15', '2026-06-17', now), 'LIVE');
  assert.equal(getCompetitionStatus('2026-06-13', '2026-06-15', now), 'LIVE');
  assert.equal(getCompetitionStatus('2026-06-15', undefined, now), 'LIVE');
});

test('a competition is recent after its last day', () => {
  assert.equal(getCompetitionStatus('2026-06-12', '2026-06-14', now), 'RECENT');
  assert.equal(getCompetitionStatus('2026-06-14', '', now), 'RECENT');
});

test('full timestamps count as their calendar day', () => {
  assert.equal(getCompetitionStatus('2026-06-13T00:00:00.000Z', '2026-06-15T00:00:00.000Z', now), 'LIVE');
});

test('the thumbnail comes first, then the event picture', () => {
  assert.deepEqual(
    getCompetitionImages({ profileUrl: 'https://example.org/p.jpg', thumbnailUrl: 'https://example.org/t.jpg' }),
    ['https://example.org/t.jpg', 'https://example.org/p.jpg'],
  );
});

test('empty and repeated pictures are skipped', () => {
  assert.deepEqual(getCompetitionImages({}), []);
  assert.deepEqual(getCompetitionImages({ profileUrl: ' ', thumbnailUrl: '' }), []);
  assert.deepEqual(getCompetitionImages({ profileUrl: 'https://e.org/a.jpg', thumbnailUrl: 'https://e.org/a.jpg' }), ['https://e.org/a.jpg']);
});

test('text that is not a picture link is skipped', () => {
  assert.deepEqual(getCompetitionImages({ profileUrl: 'https://', thumbnailUrl: 'not a url' }), []);
  assert.deepEqual(getCompetitionImages({ profileUrl: '/local.png', thumbnailUrl: 'foo/bar.jpg' }), ['/local.png']);
});

test('a YouTube link becomes the still of the video', () => {
  assert.deepEqual(
    getCompetitionImages({ thumbnailUrl: 'https://www.youtube.com/watch?v=abc123' }),
    ['https://img.youtube.com/vi/abc123/hqdefault.jpg'],
  );
});
