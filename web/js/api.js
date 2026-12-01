// Cienki klient API. Bazowy adres: ta sama domena.
async function req(path, opts) {
  let res;
  try { res = await fetch(path, opts); } catch (e) { throw new Error('Brak połączenia z serwerem. Sprawdź, czy backend działa (npm start w katalogu backend).'); }
  let body = null;
  try { body = await res.json(); } catch (e) { /* brak treści */ }
  if (!res.ok) { const err = new Error((body && body.error) || ('Błąd serwera (' + res.status + ')')); err.status = res.status; throw err; }
  return body;
}
let dbPromise = null;
export function getDb(force) {
  if (!dbPromise || force) dbPromise = req('/api/flagler-db');
  return dbPromise;
}
export const getReviewQueue = () => req('/api/review-queue');
export const getSegment = (id) => req('/api/segments/' + encodeURIComponent(id));
export const getHealth = () => req('/api/health');
export const getMe = () => req('/api/auth/me').catch(() => null);
export const postWaitlist = (payload) => req('/api/waitlist', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
