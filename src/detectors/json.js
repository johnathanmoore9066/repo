import { prettyJson, annotateValue, count } from '../util.js';

// String leaves inside a JSON document are only peeled with detectors that
// self-validate strongly, so ordinary prose fields stay quiet.
const NESTED_TYPES = ['jwt', 'datauri', 'base64', 'hexstring'];
const MAX_BRANCHES = 6;

export default {
  name: 'json',
  description: 'JSON documents, including escaped JSON strings',
  detect(t, ctx) {
    const first = t[0];
    if (first !== '{' && first !== '[' && first !== '"') return null;
    let value;
    try {
      value = JSON.parse(t);
    } catch {
      return null;
    }

    if (typeof value === 'string') {
      const child = ctx.recurse(value);
      // A bare quoted word decodes to itself; claiming it adds nothing.
      if (!child && !t.includes('\\')) return null;
      return {
        summary: `JSON string, ${count(value.length, 'char')}`,
        child: child ?? { type: 'text', text: value },
      };
    }

    if (value === null || typeof value !== 'object') return null;
    const arr = Array.isArray(value);
    const size = arr ? value.length : Object.keys(value).length;
    const summary = arr
      ? `JSON array, ${count(size, 'item')}`
      : `JSON object, ${count(size, 'key')}`;
    const branches = [];
    collectNested(value, '$', branches, ctx);
    return {
      summary,
      text: prettyJson(value, annotateValue),
      branches: branches.length ? branches : undefined,
    };
  },
};

function collectNested(value, path, out, ctx) {
  if (out.length >= MAX_BRANCHES) return;
  if (typeof value === 'string') {
    if (value.length >= 16) {
      const node = ctx.recurse(value, { allow: NESTED_TYPES });
      if (node) out.push({ label: path, node });
    }
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((v, i) => collectNested(v, `${path}[${i}]`, out, ctx));
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) collectNested(v, `${path}.${k}`, out, ctx);
  }
}
