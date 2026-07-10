export default {
  name: 'percent',
  description: 'percent-encoded (URL-encoded) text',
  detect(t, ctx) {
    if (!/%[0-9A-Fa-f]{2}/.test(t)) return null;
    let out;
    try {
      out = decodeURIComponent(t);
    } catch {
      return null;
    }
    if (out === t) return null;
    return {
      summary: 'percent-encoded',
      child: ctx.recurse(out) ?? { type: 'text', text: out },
    };
  },
};
