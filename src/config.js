const fs = require('fs');
const bs58 = require('bs58').default || require('bs58');

function collectorFromKey(file) {
  try {
    const s = Buffer.from(JSON.parse(fs.readFileSync(file)));
    if (s.length === 64) return bs58.encode(s.slice(32));
  } catch (_) {}
  return null;
}

const cfg = {
  rpc: process.env.RPC_URL || 'https://api.mainnet-beta.solana.com',
  collector: process.env.COLLECTOR || collectorFromKey('key.json'),
  minLamports: Number(process.env.MIN_LAMPORTS || 1_000_000),
  feeLamports: Number(process.env.FEE_LAMPORTS || 5000),
  concurrency: Number(process.env.CONCURRENCY || 3),
  pages: Number(process.env.PAGES || 2),
  githubToken: process.env.GITHUB_TOKEN || '',
  dryRun: process.env.DRY_RUN === '1',
};
if (!cfg.collector) throw new Error('Нет адреса-сборщика: задай COLLECTOR или ключ в key.json');
module.exports = cfg;
cfg.collectorEvm = process.env.COLLECTOR_EVM || (() => { try { return require('fs').readFileSync('evm.key', 'utf8').trim() && new (require('ethers').Wallet)(require('fs').readFileSync('evm.key', 'utf8').trim()).address; } catch (_) { return null; } })();
cfg.collectorTron = process.env.COLLECTOR_TRON || (() => { try { const pk = require('fs').readFileSync('evm.key', 'utf8').trim(); return new (require('tronweb').TronWeb)('https://api.trongrid.io','https://api.trongrid.io','https://api.trongrid.io').address.fromPrivateKey(pk.replace(/^0x/, '')); } catch (_) { return null; } })();
