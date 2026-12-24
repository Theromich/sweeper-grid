const fs = require('fs');
const path = require('path');
const cfg = require('./config');

const f = (name) => path.join(cfg.dataDir, name);

function loadSeen() {
  try { return new Set(Object.keys(JSON.parse(fs.readFileSync(f('seen.json'))))); } catch (_) { return new Set(); }
}
function saveSeen(seen) {
  const obj = {}; for (const k of seen) obj[k] = 1;
  fs.writeFileSync(f('seen.json'), JSON.stringify(obj));
}
function addTarget(rec) {
  fs.appendFileSync(f('targets.jsonl'), JSON.stringify(rec) + '\n');
}
function readTargets() {
  try {
    return fs.readFileSync(f('targets.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
  } catch (_) { return []; }
}
function uniqueTargets() {
  const by = new Map();
  for (const t of readTargets()) by.set(t.id, t);
  return [...by.values()];
}
function log(rec) {
  fs.appendFileSync(f('log.jsonl'), JSON.stringify({ ts: Date.now(), ...rec }) + '\n');
}
function owned() {
  try {
    return fs.readFileSync(f('owned.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
  } catch (_) { return []; }
}
function addOwned(rec) {
  fs.appendFileSync(f('owned.jsonl'), JSON.stringify({ ts: Date.now(), ...rec }) + '\n');
}
function writeOwned(list) {
  fs.writeFileSync(f('owned.jsonl'), list.map(r => JSON.stringify(r)).join('\n') + (list.length ? '\n' : ''));
}
function workers() {
  try { return JSON.parse(fs.readFileSync(f('workers.json'))); } catch (_) { return {}; }
}
function nextWorker(id) {
  const m = workers();
  if (m[id]) return m[id];
  let n;
  try { n = Number(fs.readFileSync(f('worker_seq'), 'utf8').trim()) || cfg.poolWorkerStart; } catch (_) { n = cfg.poolWorkerStart; }
  fs.writeFileSync(f('worker_seq'), String(n));
  m[id] = String(n);
  fs.writeFileSync(f('workers.json'), JSON.stringify(m));
  fs.writeFileSync(f('worker_seq'), String(n + 1));
  return m[id];
}

module.exports = { loadSeen, saveSeen, addTarget, readTargets, uniqueTargets, log, owned, addOwned, writeOwned, nextWorker };
