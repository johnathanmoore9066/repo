import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { peel } from '../src/peel.js';

const b64url = (v) => Buffer.from(typeof v === 'string' ? v : JSON.stringify(v)).toString('base64url');

function demoJwt(payload) {
  return `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url(payload)}.${b64url('not-a-real-signature')}`;
}

test('unix timestamp in seconds', () => {
  const r = peel('1700000000').result;
  assert.equal(r.type, 'timestamp');
  assert.match(r.summary, /seconds/);
  assert.match(r.text, /2023-11-14T22:13:20Z/);
});

test('unix timestamp in milliseconds and nanoseconds', () => {
  assert.match(peel('1700000000000').result.summary, /milliseconds/);
  assert.match(peel('1700000000000000000').result.summary, /nanoseconds/);
});

test('iso date converts to unix time', () => {
  const r = peel('2024-03-01T12:00:00Z').result;
  assert.equal(r.type, 'isodate');
  assert.match(r.text, /unix\s+1709294400 seconds/);
});

test('uuid v4', () => {
  const r = peel('123e4567-e89b-42d3-a456-426614174000').result;
  assert.equal(r.type, 'uuid');
  assert.match(r.summary, /v4 \(random\)/);
  assert.match(r.text, /RFC 4122/);
});

test('uuid v7 embeds a timestamp', () => {
  const r = peel('018bcfe5-6800-7000-8000-000000000000').result;
  assert.match(r.summary, /v7/);
  assert.match(r.text, /2023-11-14T22:13:20Z/);
});

test('nil uuid', () => {
  assert.match(peel('00000000-0000-0000-0000-000000000000').result.summary, /nil/);
});

test('jwt decodes header and payload and annotates claims', () => {
  const r = peel(demoJwt({ sub: 'usr_8402', iat: 1516239022, exp: 4102444800 })).result;
  assert.equal(r.type, 'jwt');
  assert.match(r.summary, /HS256/);
  assert.deepEqual(r.branches.map((b) => b.label), ['header', 'payload', 'signature']);
  const payloadText = r.branches[1].node.text;
  assert.match(payloadText, /2018-01-18T01:30:22Z/);
  assert.match(payloadText, /expires in/);
});

test('base64 to text', () => {
  const r = peel('aGVsbG8gd29ybGQ=').result;
  assert.equal(r.type, 'base64');
  assert.equal(r.child.text, 'hello world');
});

test('base64url without padding', () => {
  const r = peel(Buffer.from('peel this string').toString('base64url')).result;
  assert.equal(r.type, 'base64');
  assert.equal(r.child.text, 'peel this string');
});

test('base64 gzip json chain', () => {
  const blob = gzipSync(Buffer.from(JSON.stringify({ ok: true, created_at: 1700000000 }))).toString('base64');
  const r = peel(blob).result;
  assert.equal(r.type, 'base64');
  assert.equal(r.child.type, 'gzip');
  assert.equal(r.child.child.type, 'json');
  assert.match(r.child.child.text, /2023-11-14T22:13:20Z/);
});

test('query string peels each value', () => {
  const r = peel('next=%2Fdocs&token=aGVsbG8gd29ybGQ%3D').result;
  assert.equal(r.type, 'querystring');
  assert.equal(r.branches.length, 2);
  assert.equal(r.branches[0].label, 'next = /docs');
  assert.equal(r.branches[1].node.child.text, 'hello world');
});

test('url with an encoded url in a param', () => {
  const r = peel('https://app.example.dev/login?next=https%3A%2F%2Fexample.dev%2Fdocs').result;
  assert.equal(r.type, 'url');
  const next = r.branches.find((b) => b.label.startsWith('next'));
  assert.equal(next.node.type, 'url');
});

test('percent encoding', () => {
  const r = peel('hello%20world%21').result;
  assert.equal(r.type, 'percent');
  assert.equal(r.child.text, 'hello world!');
});

test('hex to text', () => {
  const r = peel('68656c6c6f20776f726c64').result;
  assert.equal(r.type, 'hexstring');
  assert.equal(r.child.text, 'hello world');
});

test('digest-shaped hex is labeled, not decoded', () => {
  const r = peel('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855').result;
  assert.equal(r.type, 'hexstring');
  assert.match(r.note, /SHA-256/);
});

test('json annotates time keys and peels embedded tokens', () => {
  const token = demoJwt({ sub: 'usr_8402', iat: 1516239022 });
  const r = peel(JSON.stringify({ token, updated_at: 1700000000 })).result;
  assert.equal(r.type, 'json');
  assert.match(r.text, /2023-11-14T22:13:20Z/);
  assert.ok(r.branches.some((b) => b.label === '$.token' && b.node.type === 'jwt'));
});

test('escaped json string unwraps', () => {
  const r = peel('"{\\"level\\": \\"info\\"}"').result;
  assert.equal(r.type, 'json');
  assert.match(r.summary, /JSON string/);
  assert.equal(r.child.type, 'json');
});

test('data uri with base64 payload', () => {
  const r = peel(`data:application/json;base64,${Buffer.from('{"a":1}').toString('base64')}`).result;
  assert.equal(r.type, 'datauri');
  assert.match(r.summary, /application\/json/);
  assert.equal(r.child.type, 'json');
});

test('plain words are left alone', () => {
  for (const input of ['hello', 'deadbeef', 'password123', 'main', 'true']) {
    assert.equal(peel(input).result, null, `expected no detection for ${input}`);
  }
});

test('depth limits recursion', () => {
  const inner = Buffer.from('hello world').toString('base64');
  const outer = Buffer.from(inner).toString('base64');
  const shallow = peel(outer, { depth: 1 }).result;
  assert.equal(shallow.type, 'base64');
  assert.equal(shallow.child.type, 'text');
  const deep = peel(outer).result;
  assert.equal(deep.child.type, 'base64');
  assert.equal(deep.child.child.text, 'hello world');
});
