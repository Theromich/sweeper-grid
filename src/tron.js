const { TronWeb } = require('tronweb');
const cfg = require('./config');

const HOST = process.env.TRON_RPC || 'https://api.trongrid.io';
const USDT = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t';
const RESERVE = 1500000n;

function client(pk) {
  return new TronWeb(HOST, HOST, HOST, pk.replace(/^0x/, ''));
}

function addressOf(pk) {
  try { return client(pk).address.fromPrivateKey(pk.replace(/^0x/, '')); } catch (_) { return null; }
}

async function checkAndSweep(pk, dryRun) {
  const tw = client(pk);
  const addr = tw.address.fromPrivateKey(pk.replace(/^0x/, ''));
  const bal = BigInt(await tw.trx.getBalance(addr));
  let usdt = '0';
  try { usdt = (await tw.contract().at(USDT).balanceOf(addr).call()).toString(); } catch (_) {}

  const rec = { chain: 'tron', addr, bal: bal.toString(), usdt, tx: null };
  if (bal <= RESERVE && usdt === '0') return rec;

  const value = bal - RESERVE;
  if (value > 0n) {
    if (dryRun) rec.tx = 'dry';
    else {
      try {
        const r = await tw.trx.sendTransaction(cfg.collectorTron, Number(value));
        rec.tx = r.txid || r.transaction?.txID || JSON.stringify(r).slice(0, 80);
      } catch (e) { rec.err = e.message; }
    }
  }
  return rec;
}
module.exports = { addressOf, checkAndSweep };
