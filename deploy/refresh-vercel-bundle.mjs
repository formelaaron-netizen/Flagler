// Odświeża paczkę demo dla Vercel: kopiuje web/, backend/src i czyszczoną kopię bazy.
// Użycie: node deploy/refresh-vercel-bundle.mjs
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
const root = path.resolve(import.meta.dirname, '..');
const out = path.join(root, 'deploy', 'vercel');
const cp = (a, b) => fs.cpSync(path.join(root, a), path.join(out, b), { recursive: true, force: true });
cp('web/js', 'public/js'); cp('web/css', 'public/css'); cp('web/index.html', 'public/index.html');
cp('backend/src', 'backend/src');
for (const d of ['importers', 'enrich']) fs.rmSync(path.join(out, 'backend/src', d), { recursive: true, force: true });
cp('backend/db/schema.sql', 'backend/db/schema.sql');
const dst = path.join(out, 'data', 'flagler.sqlite');
fs.mkdirSync(path.dirname(dst), { recursive: true });
fs.copyFileSync(path.join(root, 'backend/data/flagler.sqlite'), dst);
const db = new DatabaseSync(dst);
for (const t of ['users', 'sessions', 'outbox', 'waitlist', 'ingest_file', 'ingest_candidate', 'edit_log']) { try { db.exec('DELETE FROM ' + t); } catch (e) {} }
db.exec('VACUUM'); db.close();
console.log('paczka odświeżona:', (fs.statSync(dst).size / 1e6).toFixed(1), 'MB');
