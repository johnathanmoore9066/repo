const TIME_UNITS = [
  ['year', 31557600000],
  ['month', 2629800000],
  ['week', 604800000],
  ['day', 86400000],
  ['hour', 3600000],
  ['minute', 60000],
  ['second', 1000],
];

export function relativeTime(msEpoch, now = Date.now()) {
  const diff = msEpoch - now;
  const abs = Math.abs(diff);
  if (abs < 1000) return 'now';
  for (const [name, size] of TIME_UNITS) {
    if (abs >= size) {
      const n = Math.round(abs / size);
      const unit = n === 1 ? name : `${name}s`;
      return diff < 0 ? `${n} ${unit} ago` : `in ${n} ${unit}`;
    }
  }
  return 'now';
}

export function isoUtc(msEpoch) {
  return new Date(msEpoch).toISOString().replace('.000Z', 'Z');
}

export function count(n, word) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

export function formatBytes(n) {
  if (n < 1024) return count(n, 'byte');
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KiB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MiB`;
}

export function truncate(s, max = 60) {
  return s.length <= max ? s : `${s.slice(0, max - 1)}…`;
}

// Returns the decoded string only when the bytes are valid UTF-8 with no
// control characters beyond tab/newline/return; otherwise null.
export function decodeUtf8(buf) {
  let s;
  try {
    s = new TextDecoder('utf-8', { fatal: true }).decode(buf);
  } catch {
    return null;
  }
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if ((c < 32 && c !== 9 && c !== 10 && c !== 13) || c === 127) return null;
  }
  return s;
}

export function hexPreview(buf, max = 32) {
  const shown = buf.subarray(0, max);
  const hex = [...shown].map((b) => b.toString(16).padStart(2, '0')).join(' ');
  return buf.length > max ? `${hex} … (${count(buf.length, 'byte')} total)` : hex;
}

// Plausibility window for epoch values: 1990-01-01 to 2100-01-01.
export const EPOCH_MIN_MS = 631152000000;
export const EPOCH_MAX_MS = 4102444800000;

export function epochToMs(n) {
  if (!Number.isFinite(n)) return null;
  if (n * 1000 >= EPOCH_MIN_MS && n * 1000 <= EPOCH_MAX_MS) return n * 1000;
  if (n >= EPOCH_MIN_MS && n <= EPOCH_MAX_MS) return n;
  return null;
}

const TIME_KEY = /(^|[_-])(exp|expires?|expiry|expiration|iat|nbf|ts|time|timestamp|date|created|updated|modified|deleted|issued|at)([_-]|$)/i;
const CAMEL_TIME_KEY = /(At|Time|Date|Timestamp|Expiry|Expires)$/;
const ISO_LIKE = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/;

// Annotates JSON leaf values that carry a time: epoch numbers under
// time-shaped keys, and ISO 8601 strings anywhere.
export function annotateValue(key, value) {
  if (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    typeof key === 'string' &&
    (TIME_KEY.test(key) || CAMEL_TIME_KEY.test(key))
  ) {
    const ms = epochToMs(value);
    if (ms !== null) return `${isoUtc(ms)} (${relativeTime(ms)})`;
  }
  if (typeof value === 'string' && ISO_LIKE.test(value)) {
    const ms = Date.parse(value);
    if (Number.isFinite(ms)) return relativeTime(ms);
  }
  return null;
}

// JSON pretty-printer that can append a "  # note" per scalar line via the
// annotate(key, value) callback.
export function prettyJson(value, annotate = null) {
  const lines = [];
  emit(value, null, 0, false);
  return lines.join('\n');

  function emit(v, key, indent, comma) {
    const pad = '  '.repeat(indent);
    const keyPart = key === null ? '' : `${JSON.stringify(key)}: `;
    const tail = comma ? ',' : '';
    if (v !== null && typeof v === 'object') {
      const arr = Array.isArray(v);
      const size = arr ? v.length : Object.keys(v).length;
      const [open, close] = arr ? ['[', ']'] : ['{', '}'];
      if (size === 0) {
        lines.push(pad + keyPart + open + close + tail);
        return;
      }
      lines.push(pad + keyPart + open);
      if (arr) {
        v.forEach((item, i) => emit(item, null, indent + 1, i < v.length - 1));
      } else {
        const entries = Object.entries(v);
        entries.forEach(([k, val], i) => emit(val, k, indent + 1, i < entries.length - 1));
      }
      lines.push(pad + close + tail);
    } else {
      const note = annotate ? annotate(key, v) : null;
      lines.push(pad + keyPart + JSON.stringify(v) + tail + (note ? `  # ${note}` : ''));
    }
  }
}
