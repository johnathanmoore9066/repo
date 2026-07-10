export function makePaint(enabled) {
  const wrap = (code) =>
    enabled ? (s) => `\x1b[${code}m${s}\x1b[0m` : (s) => s;
  return {
    type: wrap('36'),
    label: wrap('1'),
    dim: wrap('90'),
  };
}

export function render(peeled, { color = false } = {}) {
  const paint = makePaint(color);
  const node = peeled.result;
  const out = [];
  out.push(headLine(node, paint));
  renderBody(node, '', out, paint);
  return out.join('\n');
}

function headLine(node, paint) {
  let s = paint.type(node.summary ?? node.type);
  if (node.note) s += paint.dim(`  (${node.note})`);
  return s;
}

function collectKids(node) {
  const kids = (node.branches ?? []).map((b) => ({ label: b.label ?? null, node: b.node ?? null }));
  if (node.child) kids.push({ label: null, node: node.child });
  return kids;
}

function renderBody(node, prefix, out, paint) {
  const kids = collectKids(node);
  if (node.text != null) {
    const cont = kids.length ? paint.dim('│') + '  ' : '   ';
    for (const line of String(node.text).split('\n')) {
      out.push(prefix + cont + paintAnnotation(line, paint));
    }
  }
  kids.forEach((kid, i) => {
    const last = i === kids.length - 1;
    const glyph = paint.dim(last ? '└─ ' : '├─ ');
    const contPrefix = prefix + (last ? '   ' : paint.dim('│') + '  ');
    const head = headOf(kid, paint);
    if (head !== null) {
      out.push(prefix + glyph + head);
      if (kid.node) renderBody(kid.node, contPrefix, out, paint);
    } else {
      const lines = String(kid.node?.text ?? '').split('\n');
      out.push(prefix + glyph + paintAnnotation(lines[0], paint));
      for (const line of lines.slice(1)) out.push(contPrefix + paintAnnotation(line, paint));
    }
  });
}

function headOf(kid, paint) {
  const n = kid.node;
  const parts = [];
  if (kid.label !== null) parts.push(paint.label(kid.label));
  if (n?.summary) parts.push(paint.type(n.summary));
  if (!parts.length) return null;
  let s = parts.join(paint.dim(' · '));
  if (n?.note) s += paint.dim(`  (${n.note})`);
  return s;
}

// Lines produced by detectors mark inline notes with "  # ...". Dim them.
function paintAnnotation(line, paint) {
  const i = line.indexOf('  # ');
  if (i === -1) return line;
  return line.slice(0, i) + '  ' + paint.dim(line.slice(i + 2));
}
