import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const BIN = fileURLToPath(new URL('../bin/peel.js', import.meta.url));

function runCli(args, input) {
  return spawnSync(process.execPath, [BIN, ...args], { input, encoding: 'utf8' });
}

test('decodes an argument', () => {
  const r = runCli(['aGVsbG8gd29ybGQ=']);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /hello world/);
});

test('reads stdin', () => {
  const r = runCli([], '1700000000');
  assert.equal(r.status, 0);
  assert.match(r.stdout, /2023-11-14T22:13:20Z/);
});

test('json output round-trips', () => {
  const r = runCli(['--json', 'aGVsbG8gd29ybGQ=']);
  assert.equal(r.status, 0);
  const doc = JSON.parse(r.stdout);
  assert.equal(doc.result.type, 'base64');
  assert.equal(doc.result.child.text, 'hello world');
});

test('multiple values are separated by a blank line', () => {
  const r = runCli(['1700000000', 'aGVsbG8gd29ybGQ=']);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /\n\n/);
});

test('exit 1 when nothing is detected', () => {
  const r = runCli(['hello']);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /no known encoding/);
});

test('exit 2 on an unknown flag', () => {
  const r = runCli(['--nope']);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /unknown option/);
});

test('--list names every detector', () => {
  const r = runCli(['--list']);
  assert.equal(r.status, 0);
  for (const name of ['json', 'jwt', 'base64', 'timestamp', 'uuid', 'hexstring']) {
    assert.match(r.stdout, new RegExp(`^${name}`, 'm'));
  }
});

test('--help exits 0', () => {
  const r = runCli(['--help']);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /usage/);
});
