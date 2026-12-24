const cfg = require('./config');
const { request } = require('./http');
const store = require('./store');

const QUERIES = [
  'port:4028',
  '"cgminer" port:4028',
  'product:cgminer',
  '"bmminer" port:4028',
  '"Antminer" port:80',
  'http.title:"AntMiner"',
  'http.html:"get_miner_conf"',
  '"Whatsminer" port:80',
];

const WEB_PORTS = new Set([80, 443]);

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function classify(m) {
  if (m.port === 4028) return 'api';
  const hay = `${m.product || ''} ${m.title || ''} ${m.data || ''}`.toLowerCase();
  if (WEB_PORTS.has(m.port) && /antminer|whatsminer|bmminer|cgminer|bitmain|miner/.test(hay)) return 'web';
  return 'web';
}

async function scanPage(query, page) {
  const url = 'https://api.shodan.io/shodan/host/search'
    + `?key=${encodeURIComponent(cfg.shodanKey)}`
    + `&query=${encodeURIComponent(query)}`
    + `&page=${page}`;
  const r = await request(url, { timeout: 15000 });
  if (r.status === 401) throw new Error('Shodan 401: неверный ключ');
  if (r.status === 429) throw new Error('Shodan 429: лимит запросов');
  if (!r.ok) throw new Error('Shodan ' + r.status);
  const j = JSON.parse(r.text);
  return j.matches || [];
}

async function scan() {
  if (!cfg.shodanKey) throw new Error('Нет SHODAN_KEY (см. miner/README.md)');
  const seen = store.loadSeen();
  let added = 0;
  for (const q of QUERIES) {
    for (let page = 1; page <= cfg.shodanPages; page++) {
      let matches;
      try { matches = await scanPage(q, page); }
      catch (e) { console.error(`shodan "${q}" стр.${page}: ${e.message}`); break; }
      for (const m of matches) {
        if (!m.ip_str) continue;
        const id = `${m.ip_str}:${m.port}`;
        if (seen.has(id)) continue;
        seen.add(id);
        const rec = {
          id,
          ip: m.ip_str,
          port: m.port,
          kind: classify(m),
          product: m.product || '',
          title: m.title || '',
          banner: (m.data || '').slice(0, 500),
          org: m.org || '',
          country: m.location && m.location.country_code || '',
          status: 'new',
        };
        store.addTarget(rec);
        added++;
        if (added >= cfg.maxTargets) break;
      }
      if (added >= cfg.maxTargets) break;
      await sleep(1200);
    }
    console.log(`shodan "${q}": всего новых ${added}`);
    if (added >= cfg.maxTargets) break;
    await sleep(1200);
  }
  store.saveSeen(seen);
  console.log(`скан: добавлено ${added}, в базе ${store.readTargets().length}`);
  return added;
}

module.exports = { scan };
