import { truncate } from '../util.js';

export default {
  name: 'url',
  description: 'URLs, split into parts with query parameters peeled',
  detect(t, ctx) {
    if (!/^[a-z][a-z0-9+.-]*:\/\/\S+$/i.test(t)) return null;
    let u;
    try {
      u = new URL(t);
    } catch {
      return null;
    }
    const lines = [`host  ${u.host}`];
    if (u.username) lines.push(`user  ${u.username}`);
    let path = u.pathname;
    try {
      const decoded = decodeURIComponent(path);
      if (decoded !== path) path += `  # ${decoded}`;
    } catch {
      // leave the raw path when it is not valid percent-encoding
    }
    lines.push(`path  ${path}`);

    const branches = [];
    for (const [k, v] of u.searchParams) {
      const node = v ? ctx.recurse(v) : null;
      branches.push({ label: `${k} = ${truncate(v, 80)}`, node: node ?? undefined });
    }
    if (u.hash) {
      const body = u.hash.slice(1);
      const node = ctx.recurse(body);
      if (node) branches.push({ label: 'fragment', node });
      else lines.push(`frag  ${body}`);
    }
    return {
      summary: `URL, ${u.protocol.slice(0, -1)}`,
      text: lines.join('\n'),
      branches: branches.length ? branches : undefined,
    };
  },
};
