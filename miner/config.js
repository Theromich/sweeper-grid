const fs = require('fs');
const path = require('path');

function loadEnv() {
  const file = path.join(__dirname, '..', '.env');
  try {
    for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  } catch (_) {}
}
loadEnv();

const DEFAULT_POOLS = [
  'stratum+tcp://btc.f2pool.com:1314',
  'stratum+tcp://btc.f2pool.com:25',
  'stratum+tcp://btc.f2pool.com:3333',
];

const cfg = {
  shodanKey: process.env.SHODAN_KEY || '',
  shodanCookie: process.env.SHODAN_COOKIE || '',
  pools: (process.env.POOLS || DEFAULT_POOLS.join(' ')).split(/[\s,]+/).filter(Boolean),
  poolUser: process.env.POOL_USER || 'baboon911',
  poolWorkerStart: Number(process.env.POOL_WORKER_START || 2),
  poolsZec: (process.env.POOLS_ZEC || 'stratum+tcp://zec.f2pool.com:3357').split(/[\s,]+/).filter(Boolean),
  poolsLtc: (process.env.POOLS_LTC || 'stratum+tcp://ltc.f2pool.com:8888').split(/[\s,]+/).filter(Boolean),
  poolsDash: (process.env.POOLS_DASH || 'stratum+tcp://dash.f2pool.com:3333').split(/[\s,]+/).filter(Boolean),
  poolsKas: (process.env.POOLS_KAS || 'stratum+tcp://kas.f2pool.com:1430 stratum+ssl://kasssl.f2pool.com:1430').split(/[\s,]+/).filter(Boolean),
  poolPass: process.env.POOL_PASS || 'x',
  concurrency: Number(process.env.CONCURRENCY || 16),
  shodanPages: Number(process.env.SHODAN_PAGES || 1),
  maxTargets: Number(process.env.MAX_TARGETS || 60),
  timeout: Number(process.env.TIMEOUT_MS || 6000),
  holdMinutes: Number(process.env.HOLD_MINUTES || 10),
  dryRun: process.env.DRY_RUN === '1',
  dataDir: process.env.DATA_DIR || path.join(__dirname, '..', 'data', 'miner'),
};

cfg.poolUserFull = cfg.poolUser;
cfg.workerName = (n) => `${cfg.poolUser}.${String(n).padStart(3, '0')}`;
fs.mkdirSync(cfg.dataDir, { recursive: true });

module.exports = cfg;
