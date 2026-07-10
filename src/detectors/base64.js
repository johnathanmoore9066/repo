import { gunzipSync, inflateSync } from 'node:zlib';
import { decodeUtf8, formatBytes, hexPreview, count } from '../util.js';

const STD = /^[A-Za-z0-9+/]+={0,2}$/;
const URLSAFE = /^[A-Za-z0-9_-]+$/;

// Last-resort detector: almost any token matches the base64 charset, so a
// claim requires the decoded bytes to mean something (valid text or a known
// compression magic). Opaque binary is only claimed when the input carries
// explicit base64 signals (+, /, or = padding).
export default {
  name: 'base64',
  description: 'base64 and base64url, with gzip and zlib payloads inflated',
  detect(t, ctx) {
    const compact = t.replace(/\s+/g, '');
    if (compact.length < 8 || /^\d+$/.test(compact)) return null;
    let variant = null;
    if (compact.length % 4 === 0 && STD.test(compact)) variant = 'base64';
    else if (compact.length % 4 !== 1 && URLSAFE.test(compact)) variant = 'base64url';
    if (!variant) return null;

    const buf = Buffer.from(compact, variant === 'base64' ? 'base64' : 'base64url');
    if (buf.length === 0) return null;

    let payload = buf;
    let codec = null;
    if (buf[0] === 0x1f && buf[1] === 0x8b) {
      try {
        payload = gunzipSync(buf);
        codec = 'gzip';
      } catch {
        // not actually gzip; fall through with the raw bytes
      }
    } else if (buf[0] === 0x78 && [0x01, 0x5e, 0x9c, 0xda].includes(buf[1])) {
      try {
        payload = inflateSync(buf);
        codec = 'zlib';
      } catch {
        // not actually zlib
      }
    }

    const text = decodeUtf8(payload);
    const summary = `${variant}, ${count(buf.length, 'byte')}`;

    if (text === null && !codec) {
      if (!/[+/=]/.test(compact) || buf.length < 8) return null;
      return { summary, note: 'binary', text: hexPreview(buf) };
    }

    const inner =
      text === null
        ? { type: 'binary', note: 'binary', summary: `${count(payload.length, 'byte')}`, text: hexPreview(payload) }
        : ctx.recurse(text) ?? { type: 'text', text };

    if (codec) {
      return {
        summary,
        child: {
          type: codec,
          summary: `${codec}, ${formatBytes(payload.length)} inflated`,
          ...(text === null ? { note: 'binary', text: hexPreview(payload) } : { child: inner }),
        },
      };
    }
    return { summary, child: inner };
  },
};
