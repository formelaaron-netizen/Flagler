'use strict';
// Minimalny, tolerancyjny parser XML (bez zależności). Ignoruje przestrzenie nazw (zostaje nazwa lokalna).
// Odrzuca DOCTYPE/ENTITY (ochrona przed XXE i "bombami"); dekoduje tylko 5 podstawowych encji i znaki numeryczne.
const MAX_NODES = 300000, MAX_DEPTH = 200;

function decode(s) {
  return s.replace(/&(#x[0-9a-fA-F]+|#\d+|lt|gt|amp|quot|apos);/g, (m, g) => {
    if (g[0] === '#') { const c = g[1] === 'x' ? parseInt(g.slice(2), 16) : parseInt(g.slice(1), 10); return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : ''; }
    return { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" }[g];
  });
}
const local = (n) => { const i = n.indexOf(':'); return i < 0 ? n : n.slice(i + 1); };

function parseXml(input) {
  let s = Buffer.isBuffer(input) ? input.toString('utf8') : String(input);
  if (s.charCodeAt(0) === 0xFEFF) s = s.slice(1);
  if (/<!DOCTYPE|<!ENTITY/i.test(s)) throw new Error('XML z DOCTYPE/ENTITY jest odrzucany ze względów bezpieczeństwa');
  const root = { name: '#root', attrs: {}, children: [], text: '' };
  const stack = [root];
  let i = 0, nodes = 0;
  while (i < s.length) {
    const lt = s.indexOf('<', i);
    if (lt < 0) break;
    if (lt > i) { const t = s.slice(i, lt); if (t.trim()) stack[stack.length - 1].text += decode(t.trim()); }
    if (s.startsWith('<!--', lt)) { const e = s.indexOf('-->', lt + 4); if (e < 0) throw new Error('Niezamknięty komentarz'); i = e + 3; continue; }
    if (s.startsWith('<![CDATA[', lt)) { const e = s.indexOf(']]>', lt); if (e < 0) throw new Error('Niezamknięty CDATA'); stack[stack.length - 1].text += s.slice(lt + 9, e).trim(); i = e + 3; continue; }
    if (s.startsWith('<?', lt)) { const e = s.indexOf('?>', lt); if (e < 0) throw new Error('Nieprawidłowa instrukcja'); i = e + 2; continue; }
    const gt = (() => { let q = null; for (let k = lt + 1; k < s.length; k++) { const c = s[k]; if (q) { if (c === q) q = null; } else if (c === '"' || c === "'") q = c; else if (c === '>') return k; } return -1; })();
    if (gt < 0) throw new Error('Nieprawidłowy znacznik');
    const body = s.slice(lt + 1, gt);
    if (body[0] === '/') {
      if (stack.length < 2) throw new Error('Nadmiarowy znacznik zamykający');
      stack.pop();
    } else {
      const self = body.endsWith('/');
      const m = (self ? body.slice(0, -1) : body).match(/^([^\s/>]+)([\s\S]*)$/);
      if (!m) throw new Error('Nieprawidłowy znacznik');
      const attrs = {};
      m[2].replace(/([^\s=]+)\s*=\s*("([^"]*)"|'([^']*)')/g, (_, k, __, a, b) => { attrs[local(k)] = decode(a !== undefined ? a : b); return ''; });
      const node = { name: local(m[1]), attrs, children: [], text: '', ns: (m[2].match(/xmlns(?::\w+)?\s*=\s*"([^"]*)"/) || [])[1] || '' };
      if (++nodes > MAX_NODES) throw new Error('Plik XML jest zbyt złożony');
      stack[stack.length - 1].children.push(node);
      if (!self) { stack.push(node); if (stack.length > MAX_DEPTH) throw new Error('Zbyt głębokie zagnieżdżenie XML'); }
    }
    i = gt + 1;
  }
  if (stack.length !== 1) throw new Error('Niezamknięty znacznik w XML');
  if (!root.children.length) throw new Error('Pusty dokument XML');
  return root.children[0];
}

function find(node, name) { // pierwszy potomek o nazwie lokalnej (wszerz)
  const q = [node];
  while (q.length) { const n = q.shift(); for (const c of n.children) { if (c.name === name) return c; q.push(c); } }
  return null;
}
function findAll(node, name, out) {
  out = out || [];
  node.children.forEach((c) => { if (c.name === name) out.push(c); findAll(c, name, out); });
  return out;
}
function child(node, name) { return node ? node.children.find((c) => c.name === name) || null : null; }

module.exports = { parseXml, find, findAll, child };
