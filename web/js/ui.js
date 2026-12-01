import { STATUS_LABEL, STATUS_HINT } from './model.js';
// h(tag, attrs, ...children): tworzy DOM bez innerHTML, więc tekst jest zawsze bezpieczny.
export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) for (const k of Object.keys(attrs)) {
    const v = attrs[k];
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') throw new Error('html zabronione');
    else el.setAttribute(k, v === true ? '' : v);
  }
  add(el, kids);
  return el;
}
function add(el, kids) {
  kids.forEach((k) => {
    if (k === null || k === undefined || k === false) return;
    if (Array.isArray(k)) add(el, k);
    else if (k instanceof Node) el.appendChild(k);
    else el.appendChild(document.createTextNode(String(k)));
  });
}
export const svgNS = 'http://www.w3.org/2000/svg';
export function svg(tag, attrs, ...kids) {
  const el = document.createElementNS(svgNS, tag);
  if (attrs) for (const k of Object.keys(attrs)) el.setAttribute(k, attrs[k]);
  kids.forEach((k) => { if (k) el.appendChild(typeof k === 'string' ? document.createTextNode(k) : k); });
  return el;
}
export function badge(status, extra) {
  const s = status || 'ai';
  return h('span', { class: 'badge b-' + s, title: STATUS_HINT[s] || '' }, STATUS_LABEL[s] || s, extra ? ' ' + extra : '');
}
export const demoBadge = () => h('span', { class: 'badge b-demo', title: 'Wartość demonstracyjna, nie fakt.' }, 'DEMO');
export function card(title, ...body) { return h('section', { class: 'card' }, title ? h('h2', null, title) : null, ...body); }
export function note(kind, ...txt) { return h('div', { class: 'note n-' + kind, role: kind === 'err' ? 'alert' : null }, ...txt); }
export function loading() { return h('p', { class: 'muted', role: 'status' }, 'Ładowanie danych...'); }
export function link(href, text, attrs) { return h('a', Object.assign({ href }, attrs || {}), text); }
export function ext(href, text) { return h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text); }

// stan w sessionStorage (z fallbackiem do pamięci)
const mem = {};
export function store(key, val) {
  try {
    if (val === undefined) { const r = sessionStorage.getItem(key); return r === null ? (mem[key] ?? null) : JSON.parse(r); }
    sessionStorage.setItem(key, JSON.stringify(val));
  } catch (e) { if (val === undefined) return mem[key] ?? null; mem[key] = val; }
  return val;
}
export const getSelected = () => store('flagler.sel');
export const setSelected = (id) => store('flagler.sel', id);
export const getCompare = () => store('flagler.cmp') || [];
export const setCompare = (ids) => store('flagler.cmp', ids.slice(0, 5));
