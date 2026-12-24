const cfg = require('./config');
const paste = require('./paste');

const SOL_RX = '/[1-9A-HJ-NP-Za-km-z]{87,88}/';
const EVM_RX = '/(?:0x)?[0-9a-fA-F]{64}/';

const SOL_TERMS = ['keypair.json', 'id.json', 'solana-keygen', 'devnet keypair', 'phantom keypair', 'solana wallet json', 'privateKey solana', '"secret key" solana', 'anchor wallet', 'PRIVATE_KEY solana', 'sk.json solana', 'repo:has.topic(solana)', 'json fixture solana', 'tests keypair solana', 'keypair json devnet', 'solana wallet export', 'id.json program', 'keypair array json', 'solana private key json', 'wallet keypair backup', 'phantom wallet json', 'airdrop claim wallet', 'mainnet keypair json', 'personal wallet keypair', 'solana devnet wallet json', 'solana-keygen new', 'solana config set keypair', 'id.json airdrop', 'phantom seed phrase', 'solana mnemonic phrase', '12 word solana', 'secret recovery phrase solana'];
const EVM_TERMS = ['PRIVATE_KEY=', 'privateKey 0x', '.env private key', 'WALLET_PRIVATE_KEY', 'DEPLOYER_PRIVATE_KEY', 'private key 0x', 'PK 0x', 'secret key 0x', 'PRIVKEY', 'ETH_PRIVATE_KEY', 'leaked private key', 'private keys txt', 'wallet dump', 'crypto private key list', 'account private key', 'PRIVATE_KEY 0x', 'private key export'];

const GH_SOL = ['filename:id.json solana', 'filename:keypair.json', 'filename:id.json anchor', 'filename:keypair.json devnet', 'solana keypair json', 'solana id.json airdrop', 'solana phantom export', 'solana wallet backup json', 'solana keypair array', 'solana devnet wallet'];
const GH_EVM = ['filename:.env PRIVATE_KEY', 'filename:.env.example PRIVATE_KEY', 'PRIVATE_KEY 0x filename:.env', 'wallet private key 0x', 'filename:.env WALLET_PRIVATE_KEY', 'filename:.env DEPLOYER_KEY', 'private key 0x filename:.json', 'mnemonic filename:.env'];

const since = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);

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

function shuffle(a) { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; }

function makeSgStream(rx, terms) {
  return async function* stream() {
    const pick = shuffle(terms).slice(0, 24);
    const batches = await Promise.all(pick.map(async term => {
      try { return await sourcegraph(`count:${cfg.pages * 40} ${rx} ${term} fork:yes archived:yes type:file`); }
      catch (e) { console.error('source fail', e.message); return []; }
    }));
    const hits = shuffle(batches.flat());
    const texts = await pool(hits, 10, raw);
    for (let i = 0; i < hits.length; i++) yield { src: 'sg:' + hits[i].file.repository.name + '/' + hits[i].file.path, text: texts[i] };
  };
}

function ghToken() {
  if (process.env.GH_SEARCH_TOKEN) return process.env.GH_SEARCH_TOKEN;
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;
  try { return require('child_process').execSync('gh auth token', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch (_) { return ''; }
}

async function ghSearch(q, page, retried) {
  const token = ghToken(); if (!token) return [];
  const url = 'https://api.github.com/search/code?per_page=100&page=' + page + '&q=' + encodeURIComponent(q);
  const r = await fetch(url, { headers: { authorization: 'Bearer ' + token, accept: 'application/vnd.github+json', 'user-agent': 'sweeper' } });
  if (r.status === 429 && !retried) { await new Promise(z => setTimeout(z, 4000)); return ghSearch(q, page, true); }
  if (r.status === 403 || r.status === 422) return [];
  if (!r.ok) throw new Error('github ' + r.status);
  const j = await r.json();
  return (j.items || []).map(it => ({ repo: it.repository.full_name, path: it.path }));
}

async function ghRaw(it) {
  const token = ghToken();
  const url = 'https://api.github.com/repos/' + it.repo + '/contents/' + it.path.split('/').map(encodeURIComponent).join('/');
  try {
    const r = await fetch(url, { headers: { authorization: 'Bearer ' + token, accept: 'application/vnd.github.raw', 'user-agent': 'sweeper' } });
    if (r.ok) { const t = await r.text(); if (t.length < 200000) return t; }
  } catch (_) {}
  return '';
}

function makeGhStream(queries) {
  return async function* stream() {
    const shuffled = shuffle(queries);
    for (const q of shuffled) {
      const page = 1 + Math.floor(Math.random() * Math.max(1, cfg.pages));
      let items = [];
      try { items = await ghSearch(`${q} pushed:>${since}`, page); } catch (e) { console.error('gh fail', e.message); continue; }
      if (!items.length) continue;
      const texts = await pool(items, 8, ghRaw);
      for (let i = 0; i < items.length; i++) if (texts[i]) yield { src: 'gh:' + items[i].repo + '/' + items[i].path, text: texts[i] };
      await new Promise(r => setTimeout(r, 1200));
    }
  };
}

async function* merge(a, b, c) { for await (const x of a()) yield x; for await (const x of b()) yield x; if (c) for await (const x of c()) yield x; }

module.exports = {
  solStream: () => merge(makeGhStream(GH_SOL), makeSgStream(SOL_RX, SOL_TERMS), paste.stream),
  evmStream: () => merge(makeGhStream(GH_EVM), makeSgStream(EVM_RX, EVM_TERMS), paste.stream),
};
