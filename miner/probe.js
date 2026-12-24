const cfg = require('./config');
const api = require('./cgapi');
const { request } = require('./http');
const store = require('./store');

function firstUrl(title) {
  return title || '';
}

async function probeApi(t) {
  const rawStats = await api.command(t.ip, 'stats', undefined, t.port);
  const parsed = api.parseLines(rawStats);
  const alive = parsed.some(p => p.STATS || p.STATUS);
  if (!alive) return { alive: false };
  const stats = (parsed.find(p => p.STATS) || {}).STATS || {};
  const pools = await api.pools(t.ip, t.port);
  const current = (pools || []).find(p => p['Stratum Active'] === true || p.Current === true);
  const hasAuth = parsed.some(p => p.STATUS && p.STATUS.some(s => /unauthor|auth/i.test(s.Msg || '')));
  return {
    alive: true,
    model: stats.Type || stats['Type'] || '',
    firmware: stats['Miner'] || stats['Build'] || '',
    current: current ? api.poolUrl(current) : '',
    pools,
    authRequired: hasAuth,
  };
}

async function probeWeb(t) {
  const base = `http://${t.ip}:${t.port}`;
  let title = '';
  let server = '';
  try {
    const home = await request(base + '/', { timeout: cfg.timeout });
    const m = home.text.match(/<title>([^<]*)<\/title>/i);
    title = m ? m[1].trim() : '';
    server = home.headers.get('server') || '';
  } catch (_) {}
  let confStatus = 0;
  let confBody = '';
  let confAuth = '';
  try {
    const conf = await request(base + '/cgi-bin/get_miner_conf.cgi', { timeout: cfg.timeout });
    confStatus = conf.status;
    confBody = conf.text;
    confAuth = conf.headers.get('www-authenticate') || '';
  } catch (_) {}
  const hay = `${title} ${server} ${confBody.slice(0, 500)}`.toLowerCase();
  let conf = null;
  try { conf = JSON.parse(confBody); } catch (_) {}
  const isMiner = /antminer|whatsminer|bitmain|bmminer|cgminer|vnish|braiins/.test(hay);
  const protectedMiner = confStatus === 401 && /basic|digest/i.test(confAuth);
  const alive = (conf && typeof conf === 'object') || isMiner || protectedMiner;
  const modelMatch = `${title} ${confBody}`.match(/(antminer|whatsminer)[\s-]*[\w-]+/i);
  let current = '';
  if (conf && conf.pools && conf.pools[0]) current = conf.pools[0].url;
  return {
    alive,
    model: modelMatch ? modelMatch[0] : (t.product || ''),
    firmware: server,
    current,
    authRequired: confStatus === 401,
  };
}

async function probe(t) {
  try {
    const r = t.kind === 'api' ? await probeApi(t) : await probeWeb(t);
    return r;
  } catch (e) {
    return { alive: false, error: e.message };
  }
}

async function probeAll(targets) {
  const q = [...targets];
  let alive = 0, done = 0;
  const log = [];
  await Promise.all(Array.from({ length: cfg.concurrency }, async () => {
    while (q.length) {
      const t = q.shift();
      const r = await probe(t);
      done++;
      if (r.alive) {
        alive++;
        store.log({ ev: 'alive', id: t.id, model: r.model, current: r.current, authRequired: r.authRequired });
      } else {
        store.log({ ev: 'dead', id: t.id });
      }
      log.push({ ...t, ...r });
      if (done % 10 === 0) console.log(`проверено ${done}, живых ${alive}`);
    }
  }));
  return { done, alive, log };
}

module.exports = { probe, probeAll, firstUrl };
