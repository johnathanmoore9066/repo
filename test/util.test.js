import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  relativeTime,
  formatBytes,
  prettyJson,
  epochToMs,
  truncate,
  count,
  decodeUtf8,
} from '../src/util.js';

test('relativeTime picks a readable unit in both directions', () => {
  const now = Date.UTC(2026, 0, 1);
  assert.equal(relativeTime(now - 5000, now), '5 seconds ago');
  assert.equal(relativeTime(now + 90000, now), 'in 2 minutes');
  assert.equal(relativeTime(now - 2 * 31557600000, now), '2 years ago');
  assert.equal(relativeTime(now + 500, now), 'now');
});

test('epochToMs accepts seconds and milliseconds inside the window', () => {
  assert.equal(epochToMs(1700000000), 1700000000000);
  assert.equal(epochToMs(1700000000000), 1700000000000);
  assert.equal(epochToMs(42), null);
  assert.equal(epochToMs(NaN), null);
});

test('formatBytes', () => {
  assert.equal(formatBytes(1), '1 byte');
  assert.equal(formatBytes(512), '512 bytes');
  assert.equal(formatBytes(2048), '2.0 KiB');
});

test('count pluralizes', () => {
  assert.equal(count(1, 'key'), '1 key');
  assert.equal(count(3, 'key'), '3 keys');
});

test('truncate keeps short strings intact', () => {
  assert.equal(truncate('abc', 10), 'abc');
  assert.equal(truncate('abcdefghij', 5), 'abcd…');
});

test('prettyJson appends annotations from the callback', () => {
  const out = prettyJson({ iat: 5, list: [1] }, (k) => (k === 'iat' ? 'then' : null));
  assert.equal(out, '{\n  "iat": 5,  # then\n  "list": [\n    1\n  ]\n}');
});

test('decodeUtf8 rejects control bytes and invalid sequences', () => {
  assert.equal(decodeUtf8(Buffer.from('hello world')), 'hello world');
  assert.equal(decodeUtf8(Buffer.from([0x00, 0x01])), null);
  assert.equal(decodeUtf8(Buffer.from([0xc4, 0x00])), null);
  assert.equal(decodeUtf8(Buffer.from('multi\nline\ttext')), 'multi\nline\ttext');
});
