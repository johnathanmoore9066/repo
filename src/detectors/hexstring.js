import { decodeUtf8, count } from '../util.js';

const DIGEST_NAME = { 32: 'MD5', 40: 'SHA-1', 64: 'SHA-256', 96: 'SHA-384', 128: 'SHA-512' };

export default {
  name: 'hexstring',
  description: 'hex-encoded bytes, plus digest-shaped strings',
  detect(t, ctx) {
    const body = t.replace(/^0[xX]/, '');
    if (body.length < 8 || body.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(body)) return null;
    const buf = Buffer.from(body, 'hex');
    const text = decodeUtf8(buf);
    if (text !== null) {
      return {
        summary: `hex, ${count(buf.length, 'byte')}`,
        child: ctx.recurse(text) ?? { type: 'text', text },
      };
    }
    const digest = DIGEST_NAME[body.length];
    if (digest) {
      return {
        summary: `hex, ${count(buf.length, 'byte')}`,
        note: `${digest} sized, likely a digest`,
      };
    }
    return null;
  },
};
