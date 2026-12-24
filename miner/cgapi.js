const net = require('net');
const cfg = require('./config');

function command(ip, cmd, parameter, port = 4028, timeout = cfg.timeout) {
  return new Promise((resolve) => {
    const s = net.connect(port, ip);
    let buf = '';
    let done = false;
    const fin = () => {
      if (done) return;
      done = true;
      s.destroy();
      resolve(buf);
    };
    s.setTimeout(timeout, fin);
    s.on('connect', () => {
      const msg = parameter === undefined ? { command: cmd } : { command: cmd, parameter };
      s.write(JSON.stringify(msg) + '\n');
    });
    s.on('data', (d) => {
      buf += d.toString();
      if (buf.includes('\n')) fin();
    });
    s.on('error', fin);
    s.on('close', fin);
  });
}

function parseLines(raw) {
  const out = [];
  for (const line of raw.split('\n')) {
    const l = line.trim();
    if (!l) continue;
    try { out.push(JSON.parse(l)); } catch (_) {}
  }
  return out;
}

async function stats(ip, port = 4028) {
  const parsed = parseLines(await command(ip, 'stats', undefined, port));
  const s = parsed.find(p => p.STATS);
  return s ? s.STATS : null;
}

async function pools(ip, port = 4028) {
  const parsed = parseLines(await command(ip, 'pools', undefined, port));
  const p = parsed.find(x => x.POOLS);
  return p ? p.POOLS : null;
}

async function summary(ip, port = 4028) {
  const parsed = parseLines(await command(ip, 'summary', undefined, port));
  const s = parsed.find(p => p.SUMMARY);
  return s ? s.SUMMARY : null;
}

function poolUrl(p) {
  return p.URL || p['Stratum URL'] || '';
}

function isActive(pool, url) {
  return poolUrl(pool) === url && (pool['Stratum Active'] === true || pool.Current === true);
}

module.exports = { command, parseLines, stats, pools, summary, poolUrl, isActive };
