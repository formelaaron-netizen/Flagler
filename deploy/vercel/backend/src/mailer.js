'use strict';
const D = require('./db');

// send({to,subject,text}): zawsze zapis do outbox; stdout w dev; opcjonalnie webhook HTTP.
async function send(db, msg) {
  const r = db.prepare('INSERT INTO outbox(to_addr,subject,body) VALUES (?,?,?)').run(msg.to, msg.subject, msg.text);
  const id = Number(r.lastInsertRowid);
  if (process.env.NODE_ENV !== 'production' && process.env.FLAGLER_QUIET !== '1') console.log('[mail->outbox #' + id + '] ' + msg.subject);
  const hook = process.env.FLAGLER_MAIL_WEBHOOK_URL;
  if (hook) {
    try {
      const res = await fetch(hook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ to: msg.to, subject: msg.subject, text: msg.text }) });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      db.prepare("UPDATE outbox SET sent_at=datetime('now') WHERE id=?").run(id);
    } catch (e) { db.prepare('UPDATE outbox SET error=? WHERE id=?').run(String(e.message).slice(0, 200), id); }
  }
  return id;
}
module.exports = { send };
