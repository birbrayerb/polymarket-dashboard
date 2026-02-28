import { createPrivateKey, sign } from 'node:crypto';

const API_KEY_ID = process.env.PM_API_KEY_ID;
const SECRET_KEY = process.env.PM_SECRET_KEY;
const BASE_URL = process.env.PM_BASE_URL || 'https://api.polymarket.us';

let pk;
function getKey() {
  if (!pk) {
    pk = createPrivateKey({
      key: Buffer.concat([
        Buffer.from('302e020100300506032b657004220420', 'hex'),
        Buffer.from(SECRET_KEY, 'base64').subarray(0, 32)
      ]),
      format: 'der', type: 'pkcs8'
    });
  }
  return pk;
}

export function authHeaders(method, path) {
  const ts = String(Date.now());
  const sig = sign(null, Buffer.from(`${ts}${method}${path}`), getKey()).toString('base64');
  return {
    'X-PM-Access-Key': API_KEY_ID,
    'X-PM-Timestamp': ts,
    'X-PM-Signature': sig,
    'Content-Type': 'application/json'
  };
}

export async function authGet(path) {
  const r = await fetch(`${BASE_URL}${path}`, { headers: authHeaders('GET', path) });
  const t = await r.text();
  return { status: r.status, body: t };
}

export async function authPost(path, body) {
  const r = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    headers: authHeaders('POST', path),
    body: JSON.stringify(body)
  });
  const t = await r.text();
  return { status: r.status, body: t };
}
