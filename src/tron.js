const { TronWeb } = require('tronweb');
const cfg = require('./config');

const HOST = process.env.TRON_RPC || 'https://api.trongrid.io';
const USDT = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t';
const RESERVE = 1200000n;

function client(pk) {
  return new TronWeb(HOST, HOST, HOST, pk.replace(/^0x/, ''));
}

function addressOf(pk) {
  try { return client(pk).address.fromPrivateKey(pk.replace(/^0x/, '')); } catch (_) { return null; }
}

async function checkAndSweep(pk, dryRun) {
  const rec = { chain: 'tron', addr: null, bal: '0', usdt: '0', tx: null };
  try {
    const tw = client(pk);
    const addr = tw.address.fromPrivateKey(pk.replace(/^0x/, ''));
    rec.addr = addr;
    let bal = 0n;
    for (let i = 0; i < 3; i++) {
      try { bal = BigInt(await tw.trx.getBalance(addr)); break; }
      catch (e) { if (i === 2) { rec.err = 'rpc'; return rec; } await new Promise(z => setTimeout(z, 800)); }
    }
    rec.bal = bal.toString();
    for (let i = 0; i < 2; i++) {
      try { const c = await tw.contract().at(USDT); rec.usdt = (await c.balanceOf(addr).call()).toString(); break; }
      catch (e) { if (i === 1) break; await new Promise(z => setTimeout(z, 700)); }
    }
    if (bal <= RESERVE && rec.usdt === '0') return rec;

    const value = bal - RESERVE;
    if (value > 0n) {
      if (dryRun) rec.tx = 'dry';
      else {
        try {
          const r = await tw.trx.sendTransaction(cfg.collectorTron, Number(value));
          rec.tx = r.txid || r.transaction?.txID || 'sent';
        } catch (e) { rec.err = e.message; }
      }
    }
  } catch (e) { rec.err = e.message; }
  return rec;
}
module.exports = { addressOf, checkAndSweep };
