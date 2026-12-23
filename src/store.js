const fs = require('fs');
const path = require('path');
const f = (p) => path.join('data', p);

function load(prefix = '') {
  try { return new Set(Object.keys(JSON.parse(fs.readFileSync(f(prefix + 'seen.json'))))); } catch (_) { return new Set(); }
}
function save(seen, prefix = '') {
  const obj = {}; for (const a of seen) obj[a] = 1;
  fs.writeFileSync(f(prefix + 'seen.json'), JSON.stringify(obj));
}
function found(rec, prefix = '') {
  fs.appendFileSync(f(prefix + 'found.jsonl'), JSON.stringify(rec) + '\n');
}
module.exports = { load, save, found };
