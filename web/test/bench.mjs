// Test logiki porównań firmy z branżą (bez przeglądarki). Uruchom: node web/test/bench.mjs
import { compare, byYear } from '../js/bench.js';
let fail = 0; const ok = (c, m) => { console.log((c ? 'OK   ' : 'FAIL ') + m); if (!c) fail++; };
const k = (period, metric, value) => ({ period, metric, value });
const stats = {
  kpi: [
    { metric: 'turnover_pln', latest: { period: '2024', value: 7429, status: 'est', url: 'https://x.pl' }, series: [{ period: '2023', value: 6553 }, { period: '2024', value: 7429 }] },
    { metric: 'avg_revenue_per_firm_pln', latest: { period: '2024', value: 0.81, status: 'est', derived: true, url: '' } },
    { metric: 'revenue_per_employee_pln', latest: { period: '2024', value: 389, status: 'est', url: '' } }
  ],
  fin: [{ metric: 'gus_fin_net_margin_pct', latest: { period: '2025', value: 8.4, status: 'ok', url: 'https://bdl' }, inherited: { node_name: 'Sekcja M' } }]
};
const kpis = [k('2023', 'revenue_pln', 10e6), k('2024', 'revenue_pln', 12e6), k('2024', 'net_profit_pln', 0.6e6), k('2024', 'employees', 40)];
ok(byYear(kpis)['2024'].employees === 40, 'byYear grupuje wskaźniki po roku');
const r = compare(kpis, stats);
const it = (key) => r.items.find((x) => x.key === key);
ok(r.year === '2024', 'rok odniesienia = ostatni rok z przychodami');
ok(Math.abs(it('size').ratio - 12 / 0.81) < 1e-9 && it('size').verdict === 'better', 'wielkość: 12 mln zł vs średnia 0,81 mln zł');
ok(Math.abs(it('share').you - 100 * 12 / 7429) < 1e-9, 'udział w obrocie branży');
ok(it('productivity').you === 300 && it('productivity').verdict === 'worse', 'przychód na pracującego 300 tys. zł vs 389 tys. zł = słabiej');
ok(it('margin').you === 5 && it('margin').verdict === 'worse' && /sekcji/.test(it('margin').note), 'rentowność 5% vs 8,4% (sekcja, z zastrzeżeniem)');
ok(Math.abs(it('growth').you - 20) < 1e-9 && it('growth').branchMeta.period === '2023–2024' && it('growth').verdict === 'better', 'dynamika: te same lata, 20% vs 13,4%');
ok(compare([k('2024', 'revenue_pln', 1e6)], stats).items.every((x) => x.key !== 'margin' && x.key !== 'productivity'), 'bez zysku i zatrudnienia: brak rentowności i wydajności (nie zgadujemy)');
ok(compare([], stats).year === null, 'brak danych firmy: brak porównań');
const sim = compare([k('2023', 'revenue_pln', 100), k('2024', 'revenue_pln', 113.8), k('2024', 'net_profit_pln', 8.9)], stats);
ok(sim.items.find((x) => x.key === 'growth').verdict === 'similar' && sim.items.find((x) => x.key === 'margin').verdict === 'similar', 'różnica < 1 pkt proc. = podobnie');
console.log(fail ? fail + ' błędów' : 'wszystko OK'); process.exit(fail ? 1 : 0);
