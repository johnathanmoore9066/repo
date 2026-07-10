import { isoUtc, relativeTime } from '../util.js';

const ISO_RE = /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?(Z|[+-]\d{2}:?\d{2})?)?$/;

export default {
  name: 'isodate',
  description: 'ISO 8601 dates and datetimes, converted to Unix time',
  detect(t) {
    if (!ISO_RE.test(t)) return null;
    const ms = Date.parse(t.includes(' ') ? t.replace(' ', 'T') : t);
    if (!Number.isFinite(ms)) return null;
    return {
      summary: 'ISO 8601 date',
      text: [
        `utc    ${isoUtc(ms)} (${relativeTime(ms)})`,
        `unix   ${Math.floor(ms / 1000)} seconds, ${ms} ms`,
      ].join('\n'),
    };
  },
};
