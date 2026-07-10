import { isoUtc, relativeTime } from '../util.js';

const UUID_RE = /^\{?([0-9a-f]{8})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{12})\}?$/i;

// 100 ns ticks between the Gregorian epoch (1582-10-15) and the Unix epoch.
const GREGORIAN_OFFSET = 122192928000000000n;

const KIND = {
  1: 'time-based',
  3: 'MD5 name-based',
  4: 'random',
  5: 'SHA-1 name-based',
  6: 'reordered time',
  7: 'Unix time-based',
  8: 'custom',
};

export default {
  name: 'uuid',
  description: 'UUIDs: version, variant, embedded timestamps for v1 and v7',
  detect(t) {
    const m = UUID_RE.exec(t);
    if (!m) return null;
    const hex = (m[1] + m[2] + m[3] + m[4] + m[5]).toLowerCase();
    if (/^0+$/.test(hex)) return { summary: 'UUID, nil (all zeros)' };
    if (/^f+$/.test(hex)) return { summary: 'UUID, max (all ones)' };

    const version = parseInt(hex[12], 16);
    const variantNibble = parseInt(hex[16], 16);
    const variant =
      variantNibble < 8 ? 'reserved (NCS)'
      : variantNibble < 12 ? 'RFC 4122'
      : variantNibble < 14 ? 'Microsoft'
      : 'future';

    const lines = [`variant  ${variant}`];
    if (version === 1) {
      const ticks = BigInt('0x' + hex.slice(13, 16) + hex.slice(8, 12) + hex.slice(0, 8));
      const ms = Number((ticks - GREGORIAN_OFFSET) / 10000n);
      lines.push(`time     ${isoUtc(ms)} (${relativeTime(ms)})`);
      lines.push(`node     ${hex.slice(20).match(/../g).join(':')}`);
    } else if (version === 7) {
      const ms = parseInt(hex.slice(0, 12), 16);
      lines.push(`time     ${isoUtc(ms)} (${relativeTime(ms)})`);
    }
    const kind = KIND[version];
    return {
      summary: `UUID v${version}${kind ? ` (${kind})` : ''}`,
      text: lines.join('\n'),
    };
  },
};
