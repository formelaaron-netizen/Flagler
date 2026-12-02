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
// Wskaźniki rynku (GUS/Eurostat, PLN) i technologie w branży.
const cache = {};
function cached(key, path) {
  if (!cache[key]) cache[key] = req(path).catch((e) => { delete cache[key]; throw e; });
  return cache[key];
}
export const getMarketStats = (id) => cached('s:' + id, '/api/market-stats/' + encodeURIComponent(id));
export const getMarketList = (level) => cached('l:' + level, '/api/market-stats?level=' + encodeURIComponent(level) + '&sort=turnover_pln');
export const getListed = (segment) => cached('g:' + segment, '/api/listed?sort=revenue&segment=' + encodeURIComponent(segment));
export const getCapital = () => cached('capital', '/api/capital');
