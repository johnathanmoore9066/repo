# peel

Zero-dependency Node CLI that recursively decodes developer strings (JWTs,
base64, gzip, percent-encoding, query strings, URLs, UUIDs, timestamps, hex).
ESM throughout, Node >= 18.17, no runtime or dev dependencies.

## Commands

- `npm test` runs the suite with node:test (`node --test`, no install step)
- `node bin/peel.js <value>` runs the CLI from the checkout

## Architecture

- `src/peel.js` is the engine: it walks the detector list, takes the first
  claim, and recurses on decoded output up to a depth limit. The node shape
  every detector returns is documented at the top of this file.
- `src/detectors/index.js` is the registry. Array order is detection
  priority; first match wins. Specific, self-validating formats go first and
  base64 stays last because almost anything matches its charset.
- `src/detectors/*.js` are one detector per file: `{ name, description,
  detect(input, ctx) }`. Return `null` to pass. `ctx.recurse(text)` continues
  peeling; `ctx.recurse(text, { allow: [...] })` restricts which detectors may
  claim (used for string leaves inside JSON, where only strong formats should
  fire).
- `src/render.js` renders the node tree with box-drawing glyphs. Lines
  containing `  # ` carry an inline annotation; the renderer dims that suffix.
- `src/util.js` holds shared helpers: time formatting, epoch plausibility
  window, UTF-8 validation, the annotating JSON pretty-printer.

## Conventions

- False negatives beat false positives. A detector claims input only when the
  decoded result is demonstrably meaningful (valid printable UTF-8, a known
  magic number, a date inside the 1990 to 2100 window). When unsure, return
  null and let the input fall through.
- Every new detector needs a positive test and a rejection test in
  `test/detectors.test.js`, and its `--list` entry comes from `description`.
- Tests assert on stable substrings (ISO dates, type names), never on relative
  times or locale-formatted output.
