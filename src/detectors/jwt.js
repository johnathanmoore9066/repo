import { prettyJson, annotateValue, isoUtc, relativeTime, count } from '../util.js';

const JWT_RE = /^([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]*)$/;
const TIME_CLAIMS = new Set(['exp', 'iat', 'nbf', 'auth_time']);

function b64urlJson(part) {
  try {
    const obj = JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));
    return obj && typeof obj === 'object' ? obj : null;
  } catch {
    return null;
  }
}

// RFC 7519 NumericDate claims are seconds; annotate without a range check.
function annotateClaim(key, value) {
  if (TIME_CLAIMS.has(key) && typeof value === 'number' && Number.isFinite(value)) {
    const ms = value * 1000;
    const when = isoUtc(ms);
    if (key === 'exp') {
      const rel = relativeTime(ms);
      return ms < Date.now() ? `${when}, expired ${rel}` : `${when}, expires ${rel}`;
    }
    return `${when} (${relativeTime(ms)})`;
  }
  return annotateValue(key, value);
}

export default {
  name: 'jwt',
  description: 'JSON Web Tokens (decodes header and payload, does not verify)',
  detect(t) {
    const m = JWT_RE.exec(t);
    if (!m) return null;
    const header = b64urlJson(m[1]);
    if (!header || typeof header.alg !== 'string') return null;
    const payload = b64urlJson(m[2]);
    if (!payload) return null;
    const sigBytes = m[3] ? Buffer.from(m[3], 'base64url').length : 0;
    return {
      summary: `JWT, alg ${header.alg}`,
      note: 'signature not verified',
      branches: [
        {
          label: 'header',
          node: {
            type: 'json',
            summary: `JSON object, ${count(Object.keys(header).length, 'key')}`,
            text: prettyJson(header),
          },
        },
        {
          label: 'payload',
          node: {
            type: 'json',
            summary: `JSON object, ${count(Object.keys(payload).length, 'key')}`,
            text: prettyJson(payload, annotateClaim),
          },
        },
        {
          label: 'signature',
          node: {
            type: 'binary',
            summary: sigBytes ? count(sigBytes, 'byte') : 'empty',
          },
        },
      ],
    };
  },
};
