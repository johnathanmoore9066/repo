import detectors from './detectors/index.js';

// A detection result is a node:
//   {
//     type: string        detector name, or a sub-type set by the detector
//     summary: string     one-line description of the layer
//     note?: string       short caveat shown dimmed next to the summary
//     text?: string       decoded or pretty-printed body
//     child?: node        the next layer down, when peeling continues
//     branches?: [{ label: string, node?: node }]   named sub-parts
//   }

export function peel(input, { depth = 8 } = {}) {
  const text = String(input).trim();
  return { input: text, result: detect(text, depth) };
}

export function detect(text, depth, allow = null) {
  if (depth <= 0 || typeof text !== 'string') return null;
  const t = text.trim();
  if (!t) return null;
  const ctx = {
    depth,
    recurse: (s, opts = {}) => detect(s, depth - 1, opts.allow ?? null),
  };
  for (const d of detectors) {
    if (allow && !allow.includes(d.name)) continue;
    let node = null;
    try {
      node = d.detect(t, ctx);
    } catch {
      node = null;
    }
    if (node) {
      node.type ??= d.name;
      return node;
    }
  }
  return null;
}

export { detectors };
