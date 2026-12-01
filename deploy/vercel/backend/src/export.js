'use strict';
// Eksport bazy do kształtu localStorage 'flagler.db.v3' makiety (ekrany czytają go przez FlaglerDB).
const { migrate } = require('./migrate');

const DEFAULT_MDEF = 'EBITDA';
const str = (n) => (n === null || n === undefined ? '' : String(n).replace('.', ','));
const noDemo = (s) => (s ? String(s).replace(/^DEMO:\s*/, '') : '');
const isYear = (p) => /^\d{4}$/.test(p);

function exportFlaglerDb(db) {
  migrate(db);
  const segs = db.prepare('SELECT * FROM segment ORDER BY rowid').all();
  const bindings = db.prepare("SELECT segment_id, code, classification_id FROM segment_code_binding ORDER BY (classification_id='PKD2007') DESC, rowid").all();
  const codeOf = {};
  bindings.forEach((b) => { if (!(b.segment_id in codeOf)) codeOf[b.segment_id] = b.code; });
  const obs = db.prepare(`SELECT o.*, s.name AS src_name, s.url AS src_url, s.published_on AS src_pub
    FROM observation o LEFT JOIN source_document s ON s.id = o.source_id ORDER BY o.id`).all();
  const bySeg = {}, byCo = {};
  obs.forEach((o) => {
    if (o.segment_id) (bySeg[o.segment_id] = bySeg[o.segment_id] || []).push(o);
    else if (o.company_id) (byCo[o.company_id] = byCo[o.company_id] || []).push(o);
  });
  const manual = {};
  db.prepare('SELECT segment_id, key, value_json FROM manual_input').all().forEach((m) => {
    (manual[m.segment_id] = manual[m.segment_id] || {})[m.key] = JSON.parse(m.value_json);
  });

  const nodes = segs.map((sg) => {
    const list = bySeg[sg.id] || [];
    const prim = (metric) => list.filter((o) => o.metric_id === metric && o.is_primary === 1);
    const mv = prim('market_value');
    const v20o = mv.filter((o) => o.period === '2020').pop();
    const cand = mv.filter((o) => isYear(o.period) && +o.period >= 2021 && +o.period <= 2025).sort((a, b) => (a.period < b.period ? -1 : 1));
    const v25o = cand.length ? cand[cand.length - 1] : null;
    const ebo = prim('ebitda_margin').sort((a, b) => (a.period < b.period ? -1 : 1)).pop();
    const fco = prim('forecast_cagr').pop();
    const main = v25o || v20o || ebo || fco;
    const mn = manual[sg.id] || {};
    const node = {
      id: sg.id, code: codeOf[sg.id] || '—', level: sg.level, name: sg.name, parent: sg.parent_id || null,
      v20: v20o && v20o.value !== null ? str(v20o.value) : '', v25: v25o && v25o.value !== null ? str(v25o.value) : '',
      eb: ebo && ebo.value !== null ? str(ebo.value) : '', mdef: mn.mdef || DEFAULT_MDEF,
      link: main && main.src_url ? main.src_url : '', status: main ? main.status : 'ai',
      fcg: fco && fco.value !== null ? str(fco.value) : '', bar: mn.barriers !== undefined ? String(mn.barriers) : '',
      p: !!sg.is_profiled, yLatest: v25o ? +v25o.period : null
    };
    // Rzeczywiste (nie-DEMO) obserwacje w PLN i liczbach do pokazania w UI. Kwoty w EUR nie wychodzą do klienta.
    const real = {};
    list.forEach((o) => {
      if (o.src_name === 'Dane demonstracyjne makiety (nie fakty)' || /^DEMO:/.test(o.definition_note || '')) return;
      if (o.metric_id === 'eu_turnover' || o.metric_id === 'eu_value_added' || o.metric_id === 'eu27_turnover' || o.metric_id === 'eu27_value_added' || o.metric_id === 'fx_eur_pln') return;
      (real[o.metric_id] = real[o.metric_id] || []).push({ period: o.period, value: o.value, status: o.status, source: o.src_name || '', url: o.src_url || '', locator: o.source_locator || '', note: o.definition_note || '' });
    });
    if (Object.keys(real).length) node.real = real;
    if (sg.aliases) { try { node.aliases = JSON.parse(sg.aliases).join(', '); } catch (e) { node.aliases = sg.aliases; } }
    const srcObs = v25o || v20o;
    if (srcObs && srcObs.src_name && srcObs.src_name !== 'Dane demonstracyjne makiety (nie fakty)') {
      node.src = { name: srcObs.src_name, pub: srcObs.src_pub || '', period: srcObs.period, def: noDemo(srcObs.definition_note) };
    }
    const alts = list.filter((o) => o.metric_id === 'market_value' && o.is_primary === 0 && v25o && o.period === v25o.period)
      .map((o) => ({ v: str(o.value), source: o.src_name || '', link: o.src_url || '', pub: o.src_pub || '', period: o.period, def: noDemo(o.definition_note), status: o.status }));
    if (alts.length) node.alts = alts;
    if (mn.chain) node.chain = mn.chain;
    if (mn.hyp) node.hyp = mn.hyp;
    return node;
  });

  const companies = db.prepare('SELECT * FROM company ORDER BY rowid').all().map((c) => {
    const list = byCo[c.id] || [];
    const rev = {};
    let first = null;
    list.filter((o) => o.metric_id === 'company_revenue' && o.is_primary === 1 && o.market_id).forEach((o) => {
      rev[o.market_id] = str(o.value); if (!first) first = o;
    });
    const g = list.filter((o) => o.metric_id === 'company_growth' && o.is_primary === 1).pop();
    const ref = first || g;
    return { id: c.id, name: c.name, rev, g: g ? str(g.value) : '', status: ref ? ref.status : 'ai', link: ref && ref.src_url ? ref.src_url : '' };
  });

  return { v: 3, nodes, companies };
}

module.exports = { exportFlaglerDb };
