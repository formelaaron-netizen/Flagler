'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const RAW = path.join(__dirname, '..', '..', 'data', 'raw');
const UA = 'FlaglerEnrich/0.1 (research prototype)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Pobranie z cache na dysku (klucz = tag). Zwraca {text, cached}.
async function getCached(url, tag, opts) {
  const o = opts || {};
  const dir = path.join(RAW, o.dir || 'enrich');
  const file = path.join(dir, tag.replace(/[^A-Za-z0-9_.-]/g, '_') + '.json');
  if (!o.refresh && fs.existsSync(file)) return { text: fs.readFileSync(file, 'utf8'), cached: true, file };
  const res = await (o.fetch || fetch)(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
  const text = await res.text();
  if (!res.ok) { const e = new Error('HTTP ' + res.status + ' ' + url); e.status = res.status; throw e; }
  fs.mkdirSync(dir, { recursive: true });
  if (text.trim()) fs.writeFileSync(file, text);
  if (o.delayMs) await sleep(o.delayMs);
  return { text, cached: false, file, hash: crypto.createHash('sha256').update(text).digest('hex') };
}
module.exports = { getCached, sleep, RAW, UA };
