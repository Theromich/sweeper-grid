const cfg = require('./config');

const SOL_RX = '/[1-9A-HJ-NP-Za-km-z]{87,88}/';
const EVM_RX = '/(?:0x)?[0-9a-fA-F]{64}/';
const SOL_TERMS = ['keypair.json', 'id.json', 'solana-keygen', 'devnet keypair', 'phantom keypair', 'solana wallet json', 'privateKey solana', '"secret key" solana', 'anchor wallet', 'PRIVATE_KEY solana', 'sk.json solana', 'repo:has.topic(solana)', 'json fixture solana', 'tests keypair solana', 'keypair json devnet', 'solana wallet export', 'id.json program', 'keypair array json', 'solana private key json', 'wallet keypair backup', 'phantom wallet json', 'airdrop claim wallet', 'mainnet keypair json', 'personal wallet keypair', 'solana devnet wallet json', 'solana-keygen new', 'solana config set keypair', 'id.json airdrop', 'phantom seed phrase', 'solana mnemonic phrase', '12 word solana', 'secret recovery phrase solana'];
const EVM_TERMS = ['PRIVATE_KEY=', 'privateKey 0x', '.env private key', 'WALLET_PRIVATE_KEY', 'DEPLOYER_PRIVATE_KEY', 'private key 0x', 'PK 0x', 'secret key 0x', 'PRIVKEY', 'ETH_PRIVATE_KEY','leaked private key','private keys txt','wallet dump','crypto private key list','account private key','PRIVATE_KEY 0x','private key export'];

const GQL = `query($q:String!){search(query:$q,version:V3){results{results{__typename ... on FileMatch{file{path url repository{name}} lineMatches{preview}}}}}}`;

async function sourcegraph(q) {
  const r = await fetch('https://sourcegraph.com/.api/graphql', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query: GQL, variables: { q } }),
  });
  if (!r.ok) throw new Error('sourcegraph ' + r.status);
  const j = await r.json();
  return (j?.data?.search?.results?.results || []).filter(h => h.__typename === 'FileMatch');
}

async function raw(h) {
  const preview = (h.lineMatches || []).map(l => l.preview).join('\n');
  try {
    const r = await fetch('https://sourcegraph.com' + h.file.url.replace('/-/blob/', '/-/raw/'), { redirect: 'follow' });
    if (r.ok) { const t = await r.text(); if (t.length < 200000) return t; }
  } catch (_) {}
  return preview;
}

async function pool(items, n, fn) {
  const q = [...items]; const out = [];
  await Promise.all(Array.from({ length: n }, async () => { while (q.length) { const it = q.shift(); out.push(await fn(it)); } }));
  return out;
}

function makeStream(rx, terms) {
  return async function* stream() {
    const batches = await Promise.all(terms.map(async term => {
      try { return await sourcegraph(`count:${cfg.pages * 40} ${rx} ${term} fork:yes archived:yes type:file`); }
      catch (e) { console.error('source fail', e.message); return []; }
    }));
    const hits = batches.flat();
    const texts = await pool(hits, 10, raw);
    for (let i = 0; i < hits.length; i++) yield { src: 'sg:' + hits[i].file.repository.name + '/' + hits[i].file.path, text: texts[i] };
  };
}

module.exports = {
  solStream: makeStream(SOL_RX, SOL_TERMS),
  evmStream: makeStream(EVM_RX, EVM_TERMS),
};
