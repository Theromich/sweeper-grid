const { extract } = require('./extract');

const PAGES = Number(process.env.PASTE_PAGES || 5);

async function ids() {
  const set = new Set();
  for (let p = 1; p <= PAGES; p++) {
    try {
      const r = await fetch('https://pastebin.com/archive?page=' + p, { headers: { 'user-agent': 'Mozilla/5.0' } });
      if (!r.ok) continue;
      const html = await r.text();
      for (const m of html.matchAll(/href="\/([A-Za-z0-9]{8})[^"]*"/g)) set.add(m[1]);
      await new Promise(z => setTimeout(z, 300));
    } catch (_) {}
  }
  return [...set];
}

async function one(id) {
  try {
    const r = await fetch('https://pastebin.com/raw/' + id, { headers: { 'user-agent': 'Mozilla/5.0' } });
    if (!r.ok) return null;
    const t = await r.text();
    if (t.length > 200000) return null;
    const e = extract(t);
    if (!e.keys.length && !e.hex.length && !e.arrays.length && !e.mnemonics.length) return null;
    return { src: 'paste:' + id, text: t };
  } catch (_) { return null; }
}

async function* stream() {
  let list = [];
  try { list = await ids(); } catch (e) { console.error('paste fail', e.message); return; }
  const q = [...list];
  while (q.length) {
    const batch = q.splice(0, 12);
    const res = await Promise.all(batch.map(one));
    for (const r of res) if (r) yield r;
  }
}
module.exports = { stream };
