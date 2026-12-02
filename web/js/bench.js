// Porównanie firmy użytkownika z branżą (czysta logika, bez DOM; testowana w web/test/bench.mjs).
// Zasada: porównujemy tylko wskaźniki o zgodnych definicjach i zawsze mówimy, z jakiego roku i zakresu
// pochodzi wartość branżowa. Dane użytkownika mają status "wpisane przez Ciebie".

// kpis: [{period:'2024', metric:'revenue_pln'|'net_profit_pln'|'employees', value}] -> { '2024': {revenue_pln, ...} }
export function byYear(kpis) {
  const out = {};
  (kpis || []).forEach((k) => { (out[k.period] = out[k.period] || {})[k.metric] = Number(k.value); });
  return out;
}
const pick = (arr, id) => (arr || []).find((m) => m.metric === id) || null;
const rel = (a, b) => (b ? (a - b) / Math.abs(b) : null);
// Dla kwot: "podobnie" = różnica do 10%. Dla wskaźników w % (marża, dynamika): różnica do 1 punktu procentowego.
function verdict(you, branch, higherIsBetter, pp) {
  if (you === null || branch === null || (!pp && branch === 0)) return 'unknown';
  const d = pp ? you - branch : rel(you, branch);
  if (Math.abs(d) < (pp ? 1 : 0.1)) return 'similar';
  return (d > 0) === higherIsBetter ? 'better' : 'worse';
}

// stats: odpowiedź /api/market-stats/:id dla działu firmy. Zwraca listę porównań (bez formatowania tekstu).
export function compare(kpis, stats) {
  const Y = byYear(kpis);
  const years = Object.keys(Y).filter((y) => Y[y].revenue_pln > 0).sort();
  const last = years[years.length - 1] || null;
  const prev = last ? String(+last - 1) : null;
  const u = last ? Y[last] : {};
  const out = [];
  if (!stats) return { year: last, items: out };
  const K = stats.kpi || [], F = stats.fin || [];
  const turnover = pick(K, 'turnover_pln'), avgFirm = pick(K, 'avg_revenue_per_firm_pln'), perEmp = pick(K, 'revenue_per_employee_pln');
  const netMargin = pick(F, 'gus_fin_net_margin_pct');
  const branchMeta = (m) => (m && m.latest ? { period: m.latest.period, status: m.latest.derived ? 'calc' : m.latest.status, url: m.latest.url || '', inherited: m.inherited ? m.inherited.node_name : null } : null);

  if (last && avgFirm && avgFirm.latest) {
    const you = u.revenue_pln / 1e6, br = avgFirm.latest.value;
    out.push({ key: 'size', label: 'Przychody vs przeciętna firma w branży', you, branch: br, unit: 'mln zł', ratio: br ? you / br : null,
      verdict: verdict(you, br, true), youPeriod: last, branchMeta: branchMeta(avgFirm),
      note: 'Średni przychód na przedsiębiorstwo w dziale (obrót / liczba firm). Większość firm to mikroprzedsiębiorstwa, więc średnia jest niska.' });
  }
  if (last && turnover && turnover.latest) {
    const you = u.revenue_pln / 1e6, br = turnover.latest.value;
    out.push({ key: 'share', label: 'Udział w obrocie branży', you: br ? 100 * you / br : null, branch: null, unit: '%',
      verdict: 'info', youPeriod: last, branchMeta: branchMeta(turnover), extra: { turnover_mln: br },
      note: 'Twoje przychody jako % obrotu wszystkich firm z działu PKD. Obrót obejmuje też przychody spoza głównej działalności.' });
  }
  if (last && u.employees > 0 && perEmp && perEmp.latest) {
    const you = u.revenue_pln / u.employees / 1000, br = perEmp.latest.value;
    out.push({ key: 'productivity', label: 'Przychód na pracującego', you, branch: br, unit: 'tys. zł', verdict: verdict(you, br, true),
      youPeriod: last, branchMeta: branchMeta(perEmp), note: 'Obrót działu / liczba pracujących (Eurostat/GUS).' });
  }
  if (last && u.net_profit_pln !== undefined && u.revenue_pln > 0 && netMargin && netMargin.latest) {
    const you = 100 * u.net_profit_pln / u.revenue_pln, br = netMargin.latest.value;
    out.push({ key: 'margin', label: 'Rentowność netto (zysk netto / przychody)', you, branch: br, unit: '%', verdict: verdict(you, br, true, true),
      youPeriod: last, branchMeta: branchMeta(netMargin),
      note: 'GUS liczy rentowność obrotu netto dla firm z 50+ pracującymi' + (netMargin.inherited ? ', dla całej sekcji PKD' : '') + '. Mniejsze firmy mają zwykle inną strukturę kosztów.' });
  }
  if (last && prev && Y[prev] && Y[prev].revenue_pln > 0 && turnover && turnover.series) {
    const you = 100 * (u.revenue_pln / Y[prev].revenue_pln - 1);
    const s = turnover.series.filter((p) => p.value !== null && p.value > 0);
    let br = null, bp = null;
    const same = s.find((p) => p.period === last), before = s.find((p) => p.period === prev);
    if (same && before) { br = 100 * (same.value / before.value - 1); bp = prev + '–' + last; } else if (s.length >= 2) { const a = s[s.length - 2], b = s[s.length - 1]; br = 100 * (b.value / a.value - 1); bp = a.period + '–' + b.period; }
    if (br !== null) out.push({ key: 'growth', label: 'Dynamika przychodów r/r (nominalnie)', you, branch: br, unit: '%', verdict: verdict(you, br, true, true),
      youPeriod: prev + '–' + last, branchMeta: Object.assign(branchMeta(turnover), { period: bp }),
      note: bp === prev + '–' + last ? 'Te same lata dla firmy i branży.' : 'Branża ma dane za inne lata niż Twoja firma, porównanie orientacyjne.' });
  }
  return { year: last, items: out };
}
