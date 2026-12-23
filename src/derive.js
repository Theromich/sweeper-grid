const { Keypair } = require('@solana/web3.js');
const bip39 = require('bip39');
const { derivePath } = require('ed25519-hd-key');
const bs58 = require('bs58').default || require('bs58');

const PATHS = ["m/44'/501'/0'/0'", "m/44'/501'/0'", "m/44'/501'"];

function fromRaw(raw) {
  if (raw.length === 64) return [Keypair.fromSecretKey(Uint8Array.from(raw))];
  if (raw.length === 65) return [Keypair.fromSecretKey(Uint8Array.from(raw.slice(0, 64)))];
  return [];
}

function fromSecret(str) {
  try {
    const raw = bs58.decode(str);
    const out = fromRaw(raw);
    if (out.length) return out;
    for (const cut of [str.slice(0, -1), str.slice(1)]) {
      try {
        const r = fromRaw(bs58.decode(cut));
        if (r.length) return r;
      } catch (_) {}
    }
  } catch (_) {}
  return [];
}

function fromArray(arr) {
  if (arr.length !== 64 || arr.some(n => n < 0 || n > 255)) return [];
  try { return [Keypair.fromSecretKey(Uint8Array.from(arr))]; } catch (_) { return []; }
}

function fromMnemonic(m) {
  const out = [];
  const seed = bip39.mnemonicToSeedSync(m);
  for (const p of PATHS) {
    try { out.push(Keypair.fromSeed(derivePath(p, seed.toString('hex')).key)); } catch (_) {}
  }
  return out;
}

module.exports = { fromSecret, fromArray, fromMnemonic };
