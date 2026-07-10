import { readFileSync } from 'node:fs';
import { peel, detectors } from './peel.js';
import { render } from './render.js';
import { truncate } from './util.js';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

const HELP = `peel ${pkg.version}: recursively decode developer strings

usage:
  peel <value> [<value>...]   decode each value
  <command> | peel            decode stdin

options:
  -d, --depth <n>   maximum layers to peel (default 8)
      --json        print the layer tree as JSON
      --color       force color on
      --no-color    force color off
      --list        list detectors in priority order
  -V, --version     print version
  -h, --help        show this help

detects: JSON, JWTs, base64 and base64url (gzip and zlib payloads inflated),
percent-encoding, query strings, URLs, data URIs, UUIDs, Unix and ISO 8601
timestamps, and hex.

exit codes: 0 decoded, 1 nothing detected, 2 usage error`;

export async function run(argv = process.argv.slice(2)) {
  const opts = {
    depth: 8,
    json: false,
    color: Boolean(process.stdout.isTTY) && !process.env.NO_COLOR,
  };
  const inputs = [];

  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') opts.json = true;
    else if (a === '--color') opts.color = true;
    else if (a === '--no-color') opts.color = false;
    else if (a === '-d' || a === '--depth') {
      opts.depth = Number(argv[++i]);
      if (!Number.isInteger(opts.depth) || opts.depth < 1) {
        return usageError('depth must be a positive integer');
      }
    } else if (a === '--list') {
      for (const d of detectors) console.log(`${d.name.padEnd(12)} ${d.description}`);
      return 0;
    } else if (a === '-h' || a === '--help') {
      console.log(HELP);
      return 0;
    } else if (a === '-V' || a === '--version') {
      console.log(pkg.version);
      return 0;
    } else if (a === '-') {
      inputs.push(await readStdin());
    } else if (a.startsWith('-') && a.length > 1) {
      return usageError(`unknown option ${a}`);
    } else {
      inputs.push(a);
    }
  }

  if (inputs.length === 0) {
    if (process.stdin.isTTY) {
      console.log(HELP);
      return 2;
    }
    inputs.push(await readStdin());
  }

  const results = inputs.map((x) => peel(x, { depth: opts.depth }));

  if (opts.json) {
    console.log(JSON.stringify(results.length === 1 ? results[0] : results, null, 2));
  } else {
    results.forEach((r, i) => {
      if (i > 0) console.log('');
      if (r.result) console.log(render(r, { color: opts.color }));
      else console.log(`no known encoding detected: ${truncate(r.input, 60)}`);
    });
  }
  return results.every((r) => r.result) ? 0 : 1;
}

function usageError(msg) {
  console.error(`peel: ${msg} (try --help)`);
  return 2;
}

async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}
