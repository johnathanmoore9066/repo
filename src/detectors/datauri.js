import { decodeUtf8, formatBytes, hexPreview } from '../util.js';

export default {
  name: 'datauri',
  description: 'data: URIs, with the payload decoded',
  detect(t, ctx) {
    const m = /^data:([^,]*),([\s\S]*)$/.exec(t);
    if (!m) return null;
    let meta = m[1];
    const isB64 = /;base64$/i.test(meta);
    if (isB64) meta = meta.replace(/;base64$/i, '');
    const mediatype = meta || 'text/plain';
    let buf;
    try {
      buf = isB64
        ? Buffer.from(m[2], 'base64')
        : Buffer.from(decodeURIComponent(m[2]), 'utf8');
    } catch {
      return null;
    }
    const text = decodeUtf8(buf);
    const summary = `data URI, ${mediatype}${isB64 ? ', base64' : ''}, ${formatBytes(buf.length)}`;
    if (text === null) {
      return { summary, note: 'binary payload', text: hexPreview(buf) };
    }
    return { summary, child: ctx.recurse(text) ?? { type: 'text', text } };
  },
};
