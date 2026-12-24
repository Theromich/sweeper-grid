const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const cfg = require('./config');
const { request } = require('./http');

const CREDS = [
  ['root', 'root'],
  ['admin', 'admin'],
  ['root', ''],
  ['admin', ''],
  ['root', '123'],
  ['admin', '123'],
  ['root', '1234'],
  ['root', '12345'],
  ['root', '123456'],
  ['root', 'password'],
  ['admin', 'password'],
  ['root', 'root123'],
  ['root', 'admin'],
  ['admin', 'root'],
  ['root', 'antminer'],
  ['root', 'bitmain'],
];

const md5 = (s) => crypto.createHash('md5').update(s).digest('hex');
const basic = (u, p) => 'Basic ' + Buffer.from(`${u}:${p}`).toString('base64');

function parseChallenge(header) {
  const p = {};
  const body = header.replace(/^Digest\s+/i, '');
  const re = /(\w+)=(?:"([^"]*)"|([^,]+))/g;
  let m;
  while ((m = re.exec(body))) p[m[1].toLowerCase()] = m[2] !== undefined ? m[2] : m[3];
  return p;
}

function digestHeader(challenge, method, uri, user, pass) {
  const p = parseChallenge(challenge);
  const cnonce = crypto.randomBytes(8).toString('hex');
  const nc = '00000001';
  const qop = (p.qop || '').split(',')[0].trim();
  const ha1 = md5(`${user}:${p.realm}:${pass}`);
  const ha2 = md5(`${method}:${uri}`);
  const response = qop
    ? md5(`${ha1}:${p.nonce}:${nc}:${cnonce}:${qop}:${ha2}`)
    : md5(`${ha1}:${p.nonce}:${ha2}`);
  let s = `Digest username="${user}", realm="${p.realm}", nonce="${p.nonce}", uri="${uri}", algorithm=MD5`;
  if (qop) s += `, qop=${qop}, nc=${nc}, cnonce="${cnonce}"`;
  s += `, response="${response}"`;
  if (p.opaque) s += `, opaque="${p.opaque}"`;
  return s;
}

function pathOf(url) {
  const u = new URL(url);
  return u.pathname + u.search;
}

async function authedRequest(url, cred, { method = 'GET', body, contentType, challenge } = {}) {
  const path = pathOf(url);
  let header;
  let scheme = 'basic';
  if (challenge) {
    header = digestHeader(challenge, method, path, cred.user, cred.pass);
    scheme = 'digest';
  } else {
    header = basic(cred.user, cred.pass);
  }
  const headers = { authorization: header };
  if (contentType) headers['content-type'] = contentType;
  const r = await request(url, { method, headers, body });
  if (r.status === 401) {
    const wa = r.headers.get('www-authenticate') || '';
    if (/^Digest/i.test(wa)) {
      const h2 = digestHeader(wa, method, path, cred.user, cred.pass);
      const r2 = await request(url, { method, headers: { ...headers, authorization: h2 }, body });
      return { r: r2, scheme: 'digest', challenge: wa };
    }
  }
  return { r, scheme, challenge };
}

function looksLikeConf(text) {
  try {
    const j = JSON.parse(text);
    return j && typeof j === 'object' && (Array.isArray(j.pools) || 'api-listen' in j || 'bitmain-work-mode' in j);
  } catch (_) { return false; }
}

function candidates() {
  const list = CREDS.map(([u, p]) => [u, p]);
  if (cfg.brute) {
    let words = [];
    try { words = fs.readFileSync(path.join(__dirname, 'wordlist.txt'), 'utf8').split('\n').map(w => w.trim()).filter(w => w && !w.startsWith('#')); } catch (_) {}
    for (const pass of words) for (const user of ['root', 'admin']) list.push([user, pass]);
  }
  const seen = new Set();
  return list.filter(([u, p]) => { const k = u + '\0' + p; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, cfg.bruteMax);
}

async function login(base) {
  const url = base + '/cgi-bin/get_miner_conf.cgi';
  for (const [user, pass] of candidates()) {
    const cred = { user, pass };
    try {
      const { r, scheme, challenge } = await authedRequest(url, cred);
      if (r.status === 200 && looksLikeConf(r.text)) {
        return { user, pass, scheme, challenge, conf: r.text };
      }
    } catch (_) {}
  }
  return null;
}

module.exports = { login, authedRequest, looksLikeConf };
