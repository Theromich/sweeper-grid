const bip39 = require('bip39');

const B58_SECRET = /[1-9A-HJ-NP-Za-km-z]{87,88}/g;
const HEX64 = /(?:0x)?[0-9a-fA-F]{64}/g;
const JSON_ARR = /\[\s*(?:\d{1,3}\s*,\s*){63}\d{1,3}\s*\]/g;
const WORD_RUN = /(?:\b[a-z]{3,8}\b[ \t]+){11,23}\b[a-z]{3,8}\b/g;

function extract(text) {
  const keys = new Set(text.match(B58_SECRET) || []);
  const hex = new Set();
  for (const m of text.matchAll(HEX64)) {
    const ctx = text.slice(Math.max(0, m.index - 70), m.index + 70);
    if (/(private|secret|privkey|privatekey|pk\b|key)/i.test(ctx)) hex.add(m[0].replace(/^0x/, '').toLowerCase());
  }
  const arrays = [];
  for (const a of text.match(JSON_ARR) || []) {
    try { const v = JSON.parse(a); if (v.length === 64) arrays.push(v); } catch (_) {}
  }
  const mnemonics = new Set();
  for (const run of text.match(WORD_RUN) || []) {
    const words = run.trim().split(/[ \t]+/);
    for (const size of [24, 12]) {
      for (let i = 0; i + size <= words.length; i++) {
        const m = words.slice(i, i + size).join(' ');
        if (bip39.validateMnemonic(m)) mnemonics.add(m);
      }
    }
  }
  return { keys: [...keys], hex: [...hex], arrays, mnemonics: [...mnemonics] };
}
module.exports = { extract };
