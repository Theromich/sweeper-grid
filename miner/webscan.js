const cfg = require('./config');
const { request } = require('./http');
const store = require('./store');

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36';

const COUNTRIES = ['CN', 'US', 'RU', 'DE', 'FR', 'NL', 'SG', 'CA', 'GB', 'IN', 'BR', 'IR', 'UA', 'PL', 'TR', 'VN', 'TH', 'ID', 'MY', 'KR', 'JP', 'KZ', 'BY', 'UZ', 'AM', 'GE', 'AZ', 'MD', 'BG', 'RO', 'RS', 'HR', 'SI', 'SK', 'CZ', 'AT', 'CH', 'IT', 'ES', 'PT', 'SE', 'NO', 'FI', 'DK', 'BE', 'IE', 'GR', 'HU', 'LT', 'LV', 'EE', 'MX', 'AR', 'CL', 'CO', 'PE', 'ZA', 'EG', 'NG', 'KE', 'MA', 'SA', 'AE', 'IL', 'PK', 'BD', 'LK', 'NP', 'PH', 'AU', 'NZ'];

const QUERIES = (() => {
  const out = [
    { q: 'port:4028', kind: 'api', ports: [4028] },
    { q: '"cgminer" port:4028', kind: 'api', ports: [4028] },
    { q: '"bmminer" port:4028', kind: 'api', ports: [4028] },
    { q: '"Antminer" port:4028', kind: 'api', ports: [4028] },
    { q: '"Antminer" port:80', kind: 'web', ports: [80] },
    { q: 'http.title:"AntMiner"', kind: 'web', ports: [80, 443] },
    { q: '"Whatsminer" port:80', kind: 'web', ports: [80] },
    { q: '"Antminer L7"', kind: 'web', ports: [80, 443] },
    { q: '"Antminer L3"', kind: 'web', ports: [80, 443] },
    { q: '"Antminer D7"', kind: 'web', ports: [80, 443] },
    { q: '"Antminer D3"', kind: 'web', ports: [80, 443] },
    { q: 'http.title:"AntMiner L"', kind: 'web', ports: [80, 443] },
    { q: '"Antminer KS"', kind: 'web', ports: [80, 443] },
    { q: '"IceRiver"', kind: 'web', ports: [80, 443] },
  ];
  for (const c of COUNTRIES) {
    out.push({ q: `port:4028 country:${c}`, kind: 'api', ports: [4028] });
    out.push({ q: `"Antminer" port:80 country:${c}`, kind: 'web', ports: [80] });
  }
  const HEAVY = ['CN', 'US', 'RU', 'KZ', 'IR', 'UA', 'BR', 'SG', 'CA', 'GB', 'DE', 'FR', 'NL', 'TR', 'VN', 'TH', 'ID', 'MY', 'KR', 'JP', 'IL', 'AU', 'HK', 'TW'];
  for (const c of HEAVY) {
    out.push({ q: `http.title:"AntMiner" country:${c}`, kind: 'web', ports: [80, 443] });
    out.push({ q: `http.title:"Whatsminer" country:${c}`, kind: 'web', ports: [80, 443] });
    out.push({ q: `"VNISH" country:${c}`, kind: 'web', ports: [80, 443] });
    out.push({ q: `"Antminer L" country:${c}`, kind: 'web', ports: [80, 443] });
    out.push({ q: `"Antminer D" country:${c}`, kind: 'web', ports: [80, 443] });
  }
  return out;
})();

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function fetchPage(query, page) {
  const url = `https://www.shodan.io/search?query=${encodeURIComponent(query)}&page=${page}`;
  const r = await request(url, {
    timeout: 20000,
    headers: {
      cookie: cfg.shodanCookie,
      'user-agent': UA,
      accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'accept-language': 'ru-RU,ru;q=0.9,en;q=0.8',
      referer: 'https://www.shodan.io/',
    },
  });
  if (r.status === 403 || r.status === 429) throw new Error('Shodan web ' + r.status);
  if (/Please log in/i.test(r.text)) throw new Error('Shodan: сессия истекла');
  return r.text;
}

function hosts(html) {
  const out = new Set();
  for (const m of html.matchAll(/href="\/host\/(\d{1,3}(?:\.\d{1,3}){3})"/g)) out.add(m[1]);
  return [...out];
}

async function scan() {
  if (!cfg.shodanCookie) throw new Error('Нет SHODAN_COOKIE');
  const seen = store.loadSeen();
  let added = 0;
  for (const { q, kind, ports } of QUERIES) {
    for (let page = 1; page <= cfg.shodanPages; page++) {
      let html;
      try { html = await fetchPage(q, page); }
      catch (e) { console.error(`web "${q}" стр.${page}: ${e.message}`); if (/сессия/.test(e.message)) throw e; break; }
      const found = hosts(html);
      if (!found.length) break;
      for (const ip of found) {
        for (const port of ports) {
          const id = `${ip}:${port}`;
          if (seen.has(id)) continue;
          seen.add(id);
          store.addTarget({ id, ip, port, kind, product: '', title: '', banner: '', org: '', country: '', status: 'new' });
          added++;
          if (added >= cfg.maxTargets) break;
        }
        if (added >= cfg.maxTargets) break;
      }
      console.log(`web "${q}" стр.${page}: +${found.length} хостов, всего новых ${added}`);
      if (added >= cfg.maxTargets) break;
      await sleep(1800);
    }
    if (added >= cfg.maxTargets) break;
    await sleep(1200);
  }
  store.saveSeen(seen);
  console.log(`скан: добавлено ${added}, в базе ${store.readTargets().length}`);
  return added;
}

module.exports = { scan };
