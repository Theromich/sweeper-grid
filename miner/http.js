async function request(url, { method = 'GET', headers = {}, body, timeout = 6000 } = {}) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), timeout);
  try {
    const r = await fetch(url, { method, headers, body, redirect: 'follow', signal: ac.signal });
    const text = await r.text();
    return { ok: r.ok, status: r.status, headers: r.headers, text };
  } finally {
    clearTimeout(t);
  }
}

module.exports = { request };
