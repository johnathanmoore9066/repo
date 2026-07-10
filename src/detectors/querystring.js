import { truncate, count } from '../util.js';

const SHAPE = /^[^&=\s]+=[^&]*(&[^&=\s]+=[^&]*)*$/;

export default {
  name: 'querystring',
  description: 'URL query strings, each value peeled on its own',
  detect(t, ctx) {
    const body = t.startsWith('?') ? t.slice(1) : t;
    if (!SHAPE.test(body)) return null;
    const pairs = body.split('&');
    // A single k=v with no leading ? is as likely an equation or assignment.
    if (!t.startsWith('?') && pairs.length < 2) return null;
    const branches = [];
    for (const [k, v] of new URLSearchParams(body)) {
      const node = v ? ctx.recurse(v) : null;
      branches.push({ label: `${k} = ${truncate(v, 80)}`, node: node ?? undefined });
    }
    return { summary: `query string, ${count(branches.length, 'param')}`, branches };
  },
};
