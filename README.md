# peel

A command-line tool that recursively decodes the opaque strings you meet in
development work. Hand it a JWT, a base64 blob, a URL-encoded callback, a Unix
timestamp, a UUID, or a hex dump, and it identifies the encoding, decodes one
layer, then looks at the result and keeps going until it reaches something
readable.

Zero dependencies. One file per detector. Node 18.17 or newer.

```
$ peel eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c3JfODQwMiIsImlzcyI6...

JWT, alg HS256  (signature not verified)
├─ header · JSON object, 2 keys
│     {
│       "alg": "HS256",
│       "typ": "JWT"
│     }
├─ payload · JSON object, 5 keys
│     {
│       "sub": "usr_8402",
│       "iss": "https://auth.example.dev",
│       "iat": 1751500800,  # 2025-07-03T00:00:00Z (1 year ago)
│       "exp": 1783036800,  # 2026-07-03T00:00:00Z, expired 1 week ago
│       "scope": "repos:read"
│     }
└─ signature · 25 bytes
```

The `exp` line is the point: peel answers "why is this request failing" in one
paste, without a round trip to a browser tool or a one-off script.

## More examples

Layers unwrap recursively. Base64 wrapping gzip wrapping JSON is one call, and
time-shaped keys inside any JSON get annotated:

```
$ peel H4sIAAAAAAAACjXLSwqAIBQF0L3csYX2JTcTlq96YBppQkR7b9SZnweUySdoWDpcuMuFPceN...

base64, 103 bytes
└─ gzip, 94 bytes inflated
   └─ JSON object, 4 keys
         {
           "event": "deploy.finished",
           "service": "billing-api",
           "duration_ms": 412,
           "finished_at": 1751913600  # 2025-07-07T18:40:00Z (1 year ago)
         }
```

Query parameters are peeled one by one, so an OAuth callback explains itself:

```
$ peel "https://app.example.dev/oauth/callback?state=eyJyZXR1cm5fdG8iOiIvYmlsbGluZyIsIm5vbmNlIjoiZjQ4YzYifQ%3D%3D&code=SplxlOBeZQQYbYS6WxSbIA"

URL, https
│  host  app.example.dev
│  path  /oauth/callback
├─ state = eyJyZXR1cm5fdG8iOiIvYmlsbGluZyIsIm5vbmNlIjoiZjQ4YzYifQ== · base64, 40 bytes
│  └─ JSON object, 2 keys
│        {
│          "return_to": "/billing",
│          "nonce": "f48c6"
│        }
└─ code = SplxlOBeZQQYbYS6WxSbIA
```

Timestamps and UUIDs turn into dates:

```
$ peel 1700000000
Unix timestamp, seconds
   utc    2023-11-14T22:13:20Z (3 years ago)
   local  11/14/2023, 5:13:20 PM

$ peel 018f2a3b-5c6d-7e8f-9a0b-1c2d3e4f5a6b
UUID v7 (Unix time-based)
   variant  RFC 4122
   time     2024-04-29T14:21:24.461Z (2 years ago)
```

## Install

Not on npm yet. Clone and link:

```
git clone https://github.com/johnathanmoore9066/repo.git peel
cd peel
npm link
```

Or run it directly with `node bin/peel.js <value>`.

## Usage

```
peel <value> [<value>...]   decode each value
<command> | peel            decode stdin

-d, --depth <n>   maximum layers to peel (default 8)
    --json        print the layer tree as JSON for scripting
    --color       force color on
    --no-color    force color off
    --list        list detectors in priority order
```

Exit codes: 0 when something decoded, 1 when nothing matched, 2 on a usage
error. `--json` emits the full layer tree, so you can pull a specific field
out with `jq`:

```
$ peel --json aGVsbG8gd29ybGQ= | jq -r .result.child.text
hello world
```

## What it detects

| Detector    | Claims                                                              |
| ----------- | ------------------------------------------------------------------- |
| json        | Objects, arrays, and escaped JSON strings; annotates time-shaped keys and peels embedded tokens |
| jwt         | Header and payload decoded, `exp`/`iat`/`nbf` turned into dates; does not verify signatures |
| datauri     | `data:` URIs, payload decoded or previewed as hex                    |
| url         | Host, path, fragment; each query parameter peeled on its own         |
| uuid        | Version and variant; embedded timestamps for v1 and v7               |
| isodate     | ISO 8601 dates, converted to Unix seconds and milliseconds           |
| timestamp   | 9 to 19 digit epochs; unit inferred from magnitude                   |
| querystring | `k=v&k2=v2` shapes, values decoded and peeled                        |
| percent     | `%20`-style URL encoding                                             |
| hexstring   | Hex bytes decoded to text; digest-length strings labeled (MD5, SHA-1, SHA-256, SHA-384, SHA-512) |
| base64      | Standard and URL-safe; gzip and zlib payloads inflated               |

Detection favors silence over guessing: a detector claims input only when the
decoded result is meaningful (valid UTF-8 text, a known magic number, a
plausible date range). Plain words like `deadbeef` or `password123` fall
through every detector and exit with code 1.

## Library use

The engine is importable and the CLI is a thin wrapper around it:

```js
import { peel } from 'peel-cli';

const { result } = peel('aGVsbG8gd29ybGQ=');
// { type: 'base64', summary: 'base64, 11 bytes', child: { type: 'text', text: 'hello world' } }
```

## Adding a detector

Each detector is one file in `src/detectors/` exporting `{ name, description,
detect(input, ctx) }`. Return `null` to pass, or a node describing the layer.
Call `ctx.recurse(decoded)` to keep peeling. Register it in
`src/detectors/index.js`; position in that array is detection priority.

Formats on the wishlist: PEM blocks and certificates, protobuf wire format,
MessagePack, ULID/KSUID/Snowflake ids, cron expressions, punycode, color
values, chmod octal, JWT signature verification against a provided key.

## Development

```
npm test    # node:test, no dependencies to install
```

## License

MIT
