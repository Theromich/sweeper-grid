const crypto = require('crypto');
const fs = require('fs');
const A='123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function b58(buf){let n=BigInt('0x'+buf.toString('hex'));let s='';while(n>0n){s=A[Number(n%58n)]+s;n/=58n;}for(const b of buf){if(b===0)s='1'+s;else break;}return s;}
const {publicKey,privateKey}=crypto.generateKeyPairSync('ed25519');
const pub=publicKey.export({format:'der',type:'spki'}).slice(-32);
const seed=privateKey.export({format:'der',type:'pkcs8'}).slice(-32);
const secret=Buffer.concat([seed,pub]);
fs.writeFileSync('key.json',JSON.stringify(Array.from(secret)));
console.log('ADDRESS:',b58(pub));
