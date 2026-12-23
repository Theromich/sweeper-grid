const { Transaction, SystemProgram, PublicKey, sendAndConfirmTransaction } = require('@solana/web3.js');

async function sweep(conn, kp, balance, cfg) {
  const lamports = balance - cfg.feeLamports;
  if (lamports <= 0) return null;
  const tx = new Transaction().add(SystemProgram.transfer({
    fromPubkey: kp.publicKey,
    toPubkey: new PublicKey(cfg.collector),
    lamports,
  }));
  return sendAndConfirmTransaction(conn, tx, [kp], { commitment: 'confirmed' });
}
module.exports = { sweep };
