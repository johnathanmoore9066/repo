import { isoUtc, relativeTime, EPOCH_MIN_MS, EPOCH_MAX_MS } from '../util.js';

export default {
  name: 'timestamp',
  description: 'Unix timestamps in seconds, milliseconds, microseconds, or nanoseconds',
  detect(t) {
    if (!/^\d{9,19}$/.test(t)) return null;
    const n = BigInt(t);
    // The plausibility windows per unit are disjoint, so at most one fits.
    const candidates = [
      ['seconds', n * 1000n],
      ['milliseconds', n],
      ['microseconds', n / 1000n],
      ['nanoseconds', n / 1000000n],
    ];
    for (const [unit, ms] of candidates) {
      if (ms >= BigInt(EPOCH_MIN_MS) && ms <= BigInt(EPOCH_MAX_MS)) {
        const msN = Number(ms);
        return {
          summary: `Unix timestamp, ${unit}`,
          text: [
            `utc    ${isoUtc(msN)} (${relativeTime(msN)})`,
            `local  ${new Date(msN).toLocaleString()}`,
          ].join('\n'),
        };
      }
    }
    return null;
  },
};
