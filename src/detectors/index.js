import json from './json.js';
import jwt from './jwt.js';
import datauri from './datauri.js';
import url from './url.js';
import uuid from './uuid.js';
import isodate from './isodate.js';
import timestamp from './timestamp.js';
import querystring from './querystring.js';
import percent from './percent.js';
import hexstring from './hexstring.js';
import base64 from './base64.js';

// Priority order: first detector to claim the input wins. Specific and
// self-validating formats come first; base64 is last because almost any
// alphanumeric string matches its charset.
export default [
  json,
  jwt,
  datauri,
  url,
  uuid,
  isodate,
  timestamp,
  querystring,
  percent,
  hexstring,
  base64,
];
