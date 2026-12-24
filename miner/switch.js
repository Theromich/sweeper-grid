const crypto = require('crypto');
const cfg = require('./config');
const api = require('./cgapi');
const auth = require('./auth');

function pickPool(id, model = '') {
  let list = cfg.pools;
  if (/(^|\W)z\d|z-series|equihash|z11|z15|z17/i.test(model)) list = cfg.poolsZec;
  else if (/(^|\W)d\d|d-series|dash|x11/i.test(model)) list = cfg.poolsDash;
  else if (/(^|\W)l\d|ltc|scrypt|litecoin/i.test(model)) list = cfg.poolsLtc;
  else if (/ka\d|ks\d|kaspa|kheavy|iceriver/i.test(model)) list = cfg.poolsKas;
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return list[h % list.length];
}

function activeFromPools(pools, url, user) {
  if (!pools) return false;
  if (pools.some(p => api.isActive(p, url) && (!user || !p['Stratum User'] || p['Stratum User'] === user))) return true;
  const first = pools[0];
  return !!first && api.poolUrl(first) === url && (!user || !first['Stratum User'] || first['Stratum User'] === user);
}

async function setViaApi(t, url, user = cfg.poolUserFull) {
  const pass = cfg.poolPass;
  const before = (await api.pools(t.ip, t.port)) || [];
  if (activeFromPools(before, url)) return { ok: true, already: true, via: 'api' };
  const addRaw = api.parseLines(await api.command(t.ip, 'addpool', `${url},${user},${pass}`, t.port));
  const addMsg = (addRaw[0] && addRaw[0].STATUS && addRaw[0].STATUS[0] && addRaw[0].STATUS[0].Msg) || '';
  const afterAdd = (await api.pools(t.ip, t.port)) || [];
  const idx = afterAdd.findIndex(p => api.poolUrl(p) === url);
  if (idx < 0) return { ok: false, via: 'api', error: 'addpool: ' + (addMsg || 'not found') };
  const swRaw = api.parseLines(await api.command(t.ip, 'switchpool', String(idx), t.port));
  const swMsg = (swRaw[0] && swRaw[0].STATUS && swRaw[0].STATUS[0] && swRaw[0].STATUS[0].Msg) || '';
  const verify = (await api.pools(t.ip, t.port)) || [];
  return { ok: activeFromPools(verify, url), via: 'api', switchMsg: swMsg, verified: activeFromPools(verify, url) };
}

async function readWebConf(base, cred) {
  const url = base + '/cgi-bin/get_miner_conf.cgi';
  const { r, challenge } = await auth.authedRequest(url, cred, { challenge: cred.challenge });
  if (r.status !== 200) throw new Error('conf ' + r.status);
  cred.challenge = challenge || cred.challenge;
  return JSON.parse(r.text);
}

async function setViaWeb(t, url, cred, user = cfg.poolUserFull) {
  const base = `http://${t.ip}:${t.port}`;
  const conf = await readWebConf(base, cred);
  if (conf.pools && conf.pools[0] && conf.pools[0].url === url && conf.pools[0].user === user) return { ok: true, already: true, via: 'web' };
  conf.pools = [{ url, user, pass: cfg.poolPass }];
  conf['api-listen'] = true;
  const body = JSON.stringify(conf);
  const { r, challenge } = await auth.authedRequest(base + '/cgi-bin/set_miner_conf.cgi', cred, {
    method: 'POST', body, contentType: 'application/json', challenge: cred.challenge,
  });
  cred.challenge = challenge || cred.challenge;
  const accepted = r.ok || /"STATUS"\s*:\s*"S"/.test(r.text) || /success/i.test(r.text);
  let verified = false;
  try {
    const after = await readWebConf(base, cred);
    verified = !!(after.pools && after.pools[0] && after.pools[0].url === url);
  } catch (_) {}
  return { ok: accepted && verified, via: 'web', httpStatus: r.status, accepted, verified, reply: r.text.slice(0, 200) };
}

async function isActive(t, url, cred, user) {
  try {
    if (t.kind === 'api') {
      const pools = await api.pools(t.ip, t.port);
      return activeFromPools(pools, url, user);
    }
    if (!cred) return null;
    const conf = await readWebConf(`http://${t.ip}:${t.port}`, cred);
    return !!(conf.pools && conf.pools[0] && conf.pools[0].url === url && (!user || conf.pools[0].user === user));
  } catch (_) { return null; }
}

function genPass() {
  return 'V' + crypto.randomBytes(6).toString('hex');
}

async function changePassword(t, cred, newPass = genPass()) {
  const base = `http://${t.ip}:${t.port}`;
  try {
    const r = await auth.authedRequest(base + '/cgi-bin/passwd.cgi', cred, {
      method: 'POST',
      body: JSON.stringify({ curPwd: cred.pass, newPwd: newPass, confirmPwd: newPass }),
      contentType: 'application/json',
      challenge: cred.challenge,
    });
    if (r.challenge) cred.challenge = r.challenge;
    if (!r.r.ok && !/success|"code"\s*:\s*"P/i.test(r.r.text)) return null;
    const v = await auth.authedRequest(base + '/cgi-bin/get_miner_conf.cgi', { user: cred.user, pass: newPass });
    if (v.r.status !== 200 || !auth.looksLikeConf(v.r.text)) return null;
    cred.pass = newPass;
    if (v.challenge) cred.challenge = v.challenge;
    return newPass;
  } catch (_) { return null; }
}

module.exports = { pickPool, setViaApi, setViaWeb, isActive, activeFromPools, changePassword, genPass };
