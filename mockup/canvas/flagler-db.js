/* Flagler: wspólna baza danych makiety (jedno źródło prawdy dla wszystkich ekranów).
   Wprowadzanie danych zapisuje do niej (localStorage, jeśli przeglądarka pozwala),
   a Profil rynku, Mapa, Porównanie i Firma tylko czytają i liczą wartości pochodne. */
(function (root) {
  var KEY = 'flagler.db.v3';
  var RANK = { ai: 1, est: 2, ok: 3 };
  var BYRANK = [null, 'ai', 'est', 'ok'];

  function N(id, code, level, name, parent, v20, v25, eb, link, status, extra) {
    var o = { id: id, code: code, level: level, name: name, parent: parent, v20: v20, v25: v25, eb: eb, mdef: 'EBITDA', link: link, status: status || 'ai', fcg: '', bar: '', p: false };
    if (extra) { for (var k in extra) { o[k] = extra[k]; } }
    return o;
  }
  /* Działy PKD (nazwy skrócone, wzorowane na PKD 2007; do weryfikacji z oficjalną tablicą GUS).
     Wartości rynku są puste: to szkielet do uzupełnienia, a nie dane. */
  var DIVS = [
    ['A', '01', 'Uprawy rolne, chów i hodowla zwierząt, łowiectwo'], ['A', '02', 'Leśnictwo i pozyskiwanie drewna'], ['A', '03', 'Rybactwo'],
    ['B', '05', 'Górnictwo węgla kamiennego i brunatnego'], ['B', '06', 'Wydobywanie ropy naftowej i gazu ziemnego'], ['B', '07', 'Górnictwo rud metali'], ['B', '08', 'Pozostałe górnictwo i wydobywanie'], ['B', '09', 'Działalność usługowa wspomagająca górnictwo'],
    ['C', '10', 'Produkcja artykułów spożywczych'], ['C', '11', 'Produkcja napojów'], ['C', '12', 'Produkcja wyrobów tytoniowych'], ['C', '13', 'Produkcja wyrobów tekstylnych'], ['C', '14', 'Produkcja odzieży'], ['C', '15', 'Produkcja skór i wyrobów skórzanych'], ['C', '16', 'Produkcja drewna i wyrobów z drewna'], ['C', '17', 'Produkcja papieru i wyrobów z papieru'], ['C', '18', 'Poligrafia i reprodukcja nośników'], ['C', '19', 'Koks i produkty rafinacji ropy naftowej'], ['C', '20', 'Produkcja chemikaliów i wyrobów chemicznych'], ['C', '21', 'Produkcja farmaceutyków'], ['C', '22', 'Produkcja wyrobów z gumy i tworzyw sztucznych'], ['C', '23', 'Produkcja wyrobów z surowców niemetalicznych'], ['C', '24', 'Produkcja metali'], ['C', '25', 'Produkcja metalowych wyrobów gotowych'], ['C', '26', 'Produkcja komputerów, elektroniki i optyki'], ['C', '27', 'Produkcja urządzeń elektrycznych'], ['C', '28', 'Produkcja maszyn i urządzeń'], ['C', '29', 'Produkcja pojazdów samochodowych'], ['C', '30', 'Produkcja pozostałego sprzętu transportowego'], ['C', '31', 'Produkcja mebli'], ['C', '32', 'Produkcja pozostałych wyrobów'], ['C', '33', 'Naprawa i instalowanie maszyn i urządzeń'],
    ['D', '35', 'Energia elektryczna, gaz, para wodna, klimatyzacja'],
    ['E', '36', 'Pobór, uzdatnianie i dostarczanie wody'], ['E', '37', 'Odprowadzanie i oczyszczanie ścieków'], ['E', '38', 'Zbieranie, przetwarzanie i unieszkodliwianie odpadów'], ['E', '39', 'Rekultywacja i pozostała gospodarka odpadami'],
    ['F', '41', 'Roboty budowlane: wznoszenie budynków'], ['F', '42', 'Roboty inżynierii lądowej i wodnej'], ['F', '43', 'Roboty budowlane specjalistyczne'],
    ['G', '45', 'Handel pojazdami samochodowymi i ich naprawa'], ['G', '46', 'Handel hurtowy'], ['G', '47', 'Handel detaliczny'],
    ['H', '49', 'Transport lądowy i rurociągowy'], ['H', '50', 'Transport wodny'], ['H', '51', 'Transport lotniczy'], ['H', '52', 'Magazynowanie i usługi wspomagające transport'], ['H', '53', 'Działalność pocztowa i kurierska'],
    ['I', '55', 'Zakwaterowanie'], ['I', '56', 'Gastronomia'],
    ['J', '59', 'Produkcja filmów, nagrań i programów'], ['J', '60', 'Nadawanie programów radiowych i telewizyjnych'],
    ['K', '64', 'Finansowa działalność usługowa'], ['K', '65', 'Ubezpieczenia i fundusze emerytalne'], ['K', '66', 'Działalność wspomagająca usługi finansowe'],
    ['L', '68', 'Obsługa rynku nieruchomości'],
    ['M', '70', 'Firmy centralne i doradztwo w zarządzaniu'], ['M', '72', 'Badania naukowe i prace rozwojowe'], ['M', '74', 'Pozostała działalność profesjonalna i techniczna'],
    ['N', '77', 'Wynajem i dzierżawa'], ['N', '78', 'Działalność związana z zatrudnieniem'], ['N', '79', 'Turystyka i rezerwacje'], ['N', '80', 'Detektywistyka i ochrona'], ['N', '81', 'Utrzymanie porządku i zieleni'], ['N', '82', 'Administracyjna obsługa biura i wsparcie biznesu'],
    ['O', '84', 'Administracja publiczna i obrona narodowa'],
    ['P', '85', 'Edukacja'],
    ['Q', '86', 'Opieka zdrowotna'], ['Q', '87', 'Pomoc społeczna z zakwaterowaniem'], ['Q', '88', 'Pomoc społeczna bez zakwaterowania'],
    ['R', '90', 'Działalność twórcza, kultura i rozrywka'], ['R', '91', 'Biblioteki, archiwa, muzea'], ['R', '92', 'Gry losowe i zakłady wzajemne'],
    ['S', '94', 'Organizacje członkowskie'], ['S', '95', 'Naprawa komputerów i artykułów użytku osobistego'], ['S', '96', 'Pozostała indywidualna działalność usługowa'],
    ['T', '97', 'Gospodarstwa domowe zatrudniające pracowników'], ['T', '98', 'Gospodarstwa domowe na własne potrzeby'],
    ['U', '99', 'Organizacje i zespoły eksterytorialne']
  ];
  /* Aliasy: potoczne słowa, po których klient szuka rynku (wyszukiwarka i mapa). */
  var ALIASES = {
    A: 'rolnictwo, uprawy, hodowla, las, ryby', B: 'górnictwo, węgiel, surowce', C: 'produkcja, przemysł, fabryki, wytwarzanie',
    D: 'energia, prąd, gaz, ciepło, OZE', E: 'woda, ścieki, odpady, recykling', F: 'budowlanka, budowa, deweloperzy, remonty',
    G: 'handel, sklepy, e-commerce, sprzedaż, hurtownie, motoryzacja', H: 'logistyka, transport, spedycja, magazyny, kurierzy',
    I: 'hotele, restauracje, gastronomia, turystyka, noclegi', J: 'IT, technologie, informatyka, software, media, telekomunikacja',
    K: 'banki, finanse, ubezpieczenia, fintech, kredyty', L: 'nieruchomości, mieszkania, wynajem lokali, deweloperka',
    M: 'doradztwo, prawo, księgowość, marketing, reklama, inżynieria, weterynaria', N: 'wynajem, rekrutacja, agencje pracy, sprzątanie, ochrona, turystyka',
    O: 'administracja, urzędy, obrona', P: 'edukacja, szkoły, kursy, szkolenia', Q: 'zdrowie, medycyna, szpitale, opieka, lekarze',
    R: 'rozrywka, kultura, sport, rekreacja, fitness', S: 'usługi osobiste, fryzjerzy, naprawy', T: 'gospodarstwa domowe', U: 'organizacje międzynarodowe',
    M75: 'weterynaria, zwierzęta, zwierzęta domowe, kliniki weterynaryjne, leczenie zwierząt, pets, psy, koty',
    vd: 'koty, psy, przychodnie weterynaryjne, zwierzęta domowe', vg: 'laboratorium, badania zwierząt, diagnostyka', vh: 'bydło, trzoda, zwierzęta hodowlane, rolnicy',
    R93: 'sport, rekreacja, siłownie', R9313: 'fitness, siłownia, kluby sportowe, gym, trening, zdrowie i sport',
    fb: 'tanie siłownie, sieci fitness', fp: 'luksusowe kluby, premium', fs: 'butikowe studia, pilates, joga, cycling',
    J62: 'oprogramowanie, programowanie, software house, IT', J6201: 'oprogramowanie, aplikacje, SaaS', s4: 'HR, kadry, rekrutacja, zasoby ludzkie, płace, oprogramowanie dla firm',
    s5: 'księgowość, finanse firmy, faktury', s6: 'CRM, sprzedaż, klienci', J61: 'telekomunikacja, internet, telefonia', J58: 'wydawnictwa, książki, prasa',
    M69: 'prawnicy, księgowi, doradcy podatkowi, kancelarie', M73: 'reklama, marketing, badania rynku, agencje'
  };
  var EXTRA_SECTIONS ={ O: 'Administracja publiczna i obrona narodowa', T: 'Gospodarstwa domowe jako pracodawcy', U: 'Organizacje i zespoły eksterytorialne' };
  function expand(base) {
    var have = {}, kids = {};
    base.forEach(function (n) { have[n.id] = n; var k = n.parent || ''; (kids[k] = kids[k] || []).push(n); });
    function sub(n, out) { out.push(n); (kids[n.id] || []).forEach(function (c) { sub(c, out); }); }
    var out = [];
    'ABCDEFGHIJKLMNOPQRSTU'.split('').forEach(function (L) {
      out.push(have[L] || N(L, L, 0, EXTRA_SECTIONS[L], null, '', '', '', '', 'ai'));
      var divs = (kids[L] || []).map(function (n) { return { code: n.code, node: n }; });
      DIVS.forEach(function (d) { if (d[0] === L && !have[L + d[1]]) { divs.push({ code: d[1], node: N(L + d[1], d[1], 1, d[2], L, '', '', '', '', 'ai') }); } });
      divs.sort(function (a, b) { return a.code < b.code ? -1 : (a.code > b.code ? 1 : 0); });
      divs.forEach(function (d) { sub(d.node, out); });
    });
    out.forEach(function (n) { if (ALIASES[n.id]) { n.aliases = ALIASES[n.id]; } });
    return out;
  }
  var RAPORT ='https://example.com/raport-vet';
  var FIT = 'https://example.com/fit';

  function seed() {
    var nodes = [
      N('A', 'A', 0, 'Rolnictwo, leśnictwo, łowiectwo i rybactwo', null, '', '200', '', '', 'ai'),
      N('B', 'B', 0, 'Górnictwo i wydobywanie', null, '', '60', '', '', 'ai'),
      N('C', 'C', 0, 'Przetwórstwo przemysłowe', null, '', '1900', '', '', 'ai'),
      N('D', 'D', 0, 'Wytwarzanie i zaopatrywanie w energię, gaz, parę wodną', null, '', '220', '', '', 'ai'),
      N('E', 'E', 0, 'Dostawa wody; gospodarowanie ściekami i odpadami', null, '', '60', '', '', 'ai'),
      N('F', 'F', 0, 'Budownictwo', null, '', '420', '', '', 'ai'),
      N('G', 'G', 0, 'Handel hurtowy i detaliczny; naprawa pojazdów', null, '', '1800', '', '', 'ai'),
      N('H', 'H', 0, 'Transport i gospodarka magazynowa', null, '', '380', '', '', 'ai'),
      N('I', 'I', 0, 'Zakwaterowanie i gastronomia', null, '', '130', '', '', 'ai'),
      N('J', 'J', 0, 'Informacja i komunikacja', null, '', '310', '', '', 'ai'),
      N('J58', '58', 1, 'Działalność wydawnicza', 'J', '', '20', '', '', 'ai'),
      N('J61', '61', 1, 'Telekomunikacja', 'J', '', '90', '', '', 'ai'),
      N('J62', '62', 1, 'Oprogramowanie i doradztwo informatyczne', 'J', '', '70', '', '', 'ai'),
      N('J6201', '62.01.Z', 2, 'Działalność związana z oprogramowaniem', 'J62', '', '48', '', '', 'ai'),
      N('s4', '—', 3, 'Oprogramowanie HR', 'J6201', '', '1,2', '72', '', 'ai', { mdef: 'brutto', p: true, bar: '35' }),
      N('n4', '—', 4, 'Rekrutacja', 's4', '', '0,5', '', '', 'ai'),
      N('n5', '—', 4, 'Onboarding', 's4', '', '0,3', '', '', 'ai'),
      N('s5', '—', 3, 'Księgowość i finanse', 'J6201', '', '1,6', '', '', 'ai'),
      N('s6', '—', 3, 'CRM i sprzedaż', 'J6201', '', '0,9', '', '', 'ai'),
      N('J63', '63', 1, 'Działalność usługowa w zakresie informacji', 'J', '', '15', '', '', 'ai'),
      N('K', 'K', 0, 'Działalność finansowa i ubezpieczeniowa', null, '', '300', '', '', 'ai'),
      N('L', 'L', 0, 'Obsługa rynku nieruchomości', null, '', '260', '', '', 'ai'),
      N('M', 'M', 0, 'Działalność profesjonalna, naukowa i techniczna', null, '', '330', '', '', 'ai'),
      N('M69', '69', 1, 'Prawo, rachunkowość, doradztwo podatkowe', 'M', '', '22', '', '', 'ai'),
      N('M71', '71', 1, 'Architektura i inżynieria; badania techniczne', 'M', '', '28', '', '', 'ai'),
      N('M73', '73', 1, 'Reklama, badania rynku i opinii publicznej', 'M', '', '30', '', '', 'ai'),
      N('M75', '75', 1, 'Działalność weterynaryjna', 'M', '5,93', '8,4', '18', RAPORT, 'est', {
        p: true, fcg: '6,5', bar: '70',
        src: { name: 'Raport branżowy X (demo)', pub: '2025-09', period: '2025', def: 'Usługi kliniczne, bez sprzedaży produktów online' },
        alts: [{ v: '9,6', source: 'Wywiad z prezesem izby (demo)', link: '', pub: '2025-06', period: '2025', def: 'Usługi i produkty sprzedawane w gabinetach', status: 'ai' }],
        chain: [
          { n: 'Leki i produkty weterynaryjne', lo: 8, hi: 12 },
          { n: 'Usługi weterynaryjne', lo: 15, hi: 22 },
          { n: 'Diagnostyka (laboratoria)', lo: 12, hi: 18 },
          { n: 'Usługi dodatkowe', lo: 10, hi: 15 }
        ],
        hyp: [{ text: 'Popyt rośnie, bo przybywa zwierząt domowych, a ich właściciele wydają więcej na zdrowie.', kind: 'hip' }]
      }),
      N('M7500', '75.00.Z', 2, 'Działalność weterynaryjna', 'M75', '5,93', '8,4', '', RAPORT, 'est'),
      N('vd', '—', 3, 'Kliniki dla zwierząt domowych', 'M7500', '3,49', '5,1', '', '', 'ai'),
      N('n1', '—', 4, 'Rehabilitacja zwierząt', 'vd', '', '0,5', '', '', 'ai'),
      N('n2', '—', 4, 'Stomatologia weterynaryjna', 'vd', '', '0,4', '', '', 'ai'),
      N('n3', '—', 4, 'Onkologia weterynaryjna', 'vd', '', '0,3', '', '', 'ai'),
      N('vg', '—', 3, 'Diagnostyka weterynaryjna', 'M7500', '1,07', '1,7', '', '', 'ai'),
      N('vh', '—', 3, 'Gabinety dla zwierząt gospodarskich', 'M7500', '1,37', '1,6', '', '', 'ai'),
      N('N', 'N', 0, 'Usługi administrowania i działalność wspierająca', null, '', '190', '', '', 'ai'),
      N('P', 'P', 0, 'Edukacja', null, '', '120', '', '', 'ai'),
      N('Q', 'Q', 0, 'Opieka zdrowotna i pomoc społeczna', null, '', '230', '', '', 'ai'),
      N('R', 'R', 0, 'Kultura, rozrywka i rekreacja', null, '', '40', '', '', 'ai'),
      N('R93', '93', 1, 'Działalność sportowa, rozrywkowa i rekreacyjna', 'R', '', '12', '', '', 'ai'),
      N('R9313', '93.13.Z', 2, 'Obiekty służące poprawie kondycji fizycznej', 'R93', '4,17', '5,1', '14', FIT, 'ok', { p: true, fcg: '3,5', bar: '40', src: { name: 'Raport sektorowy Y (demo)', pub: '2025-10', period: '2025', def: 'Przychody z karnetów i usług dodatkowych' } }),
      N('fb', '—', 3, 'Sieci budżetowe', 'R9313', '', '2,6', '', '', 'ai'),
      N('fp', '—', 3, 'Kluby premium', 'R9313', '', '1,4', '', '', 'ai'),
      N('fs', '—', 3, 'Studia boutique', 'R9313', '', '1,1', '', '', 'ai'),
      N('pil', '—', 4, 'Pilates', 'fs', '', '0,3', '', '', 'ai'),
      N('cyk', '—', 4, 'Cykling indoor', 'fs', '', '0,2', '', '', 'ai'),
      N('S', 'S', 0, 'Pozostała działalność usługowa', null, '', '35', '', '', 'ai')
    ];
    function C(id, name, rev, g, status, link) { return { id: id, name: name, rev: rev, g: g, status: status, link: link || '' }; }
    var companies = [
      C('vg', 'VetGroup Sp. z o.o. (demo)', { M75: '500', vd: '380' }, '22', 'est'),
      C('zm', 'ZooMed Kliniki (demo)', { M75: '310', vd: '240' }, '9', 'ok', 'https://example.com/krs-zoomed'),
      C('vn', 'VetNova Sieć (demo)', { M75: '190', vd: '170' }, '12', 'est'),
      C('cz', 'Centrum Zwierzak (demo)', { M75: '130', vd: '110' }, '31', 'ai'),
      C('pc', 'PetCare Polska (demo)', { M75: '120', vd: '100' }, '6', 'est'),
      C('w24', 'Weterynarz24 (demo)', { M75: '110', vd: '90' }, '18', 'ai'),
      C('ap', 'Animal Plus (demo)', { M75: '100', vd: '80' }, '14', 'est'),
      C('zp', 'Zdrowy Pupil (demo)', { M75: '95', vd: '75' }, '5', 'ai'),
      C('lv', 'LabVet Diagnostyka (demo)', { M75: '90', vg: '90' }, '21', 'est'),
      C('lp', 'Łapa i Pazur (demo)', { M75: '70', vd: '60' }, '3', 'est'),
      C('kp', 'Klinika Północ (demo)', { M75: '60', vd: '50' }, '10', 'est'),
      C('f1', 'FitMax (demo)', { R9313: '650' }, '8', 'est'),
      C('f2', 'Strefa Ruchu (demo)', { R9313: '520' }, '5', 'est'),
      C('f3', 'ActiveClub (demo)', { R9313: '380' }, '4', 'ai'),
      C('f4', 'Siłownia 24 (demo)', { R9313: '220' }, '6', 'est'),
      C('f5', 'Boutique One (demo)', { R9313: '168' }, '12', 'ai')
    ];
    return { v: 3, nodes: expand(nodes), companies: companies };
  }

  function num(s) {
    if (s === undefined || s === null) { return null; }
    var t = String(s).trim().replace(/\s/g, '').replace(',', '.');
    if (t === '') { return null; }
    var n = parseFloat(t);
    return isNaN(n) ? null : n;
  }
  function fmt(n, d) {
    if (n === null || n === undefined || isNaN(n)) { return 'n/d'; }
    return n.toLocaleString('pl-PL', { maximumFractionDigits: d === undefined ? 1 : d });
  }
  function validLink(l) { return /^https?:\/\/\S+/.test(String(l || '').trim()); }
  function eff(status, link) { return status === 'ok' && !validLink(link) ? 'ai' : (status || 'ai'); }
  function minStatus(list) {
    var m = 3;
    list.forEach(function (s) { var r = RANK[s] || 1; if (r < m) { m = r; } });
    return BYRANK[m];
  }

  var cache = null;
  function load() {
    if (cache) { return cache; }
    var db = null;
    try {
      var raw = root.localStorage && root.localStorage.getItem(KEY);
      if (raw) { var p = JSON.parse(raw); if (p && p.v === 3) { db = p; } }
    } catch (e) { db = null; }
    if (db) { migrate(db); }
    cache = db || seed();
    return cache;
  }
  /* Migracja addytywna: dopisuje pola dodane w nowszych wersjach, nie nadpisuje wpisów użytkownika. */
  function migrate(db) {
    var s = seed();
    var byId = {};
    db.nodes.forEach(function (n) { byId[n.id] = n; });
    s.nodes.forEach(function (sn) {
      var n = byId[sn.id];
      if (!n) { return; }
      ['aliases', 'alts', 'src', 'chain', 'hyp'].forEach(function (k) { if (n[k] === undefined && sn[k] !== undefined) { n[k] = sn[k]; } });
    });
    return db;
  }
  function save(db) {
    cache = db;
    try { root.localStorage && root.localStorage.setItem(KEY, JSON.stringify(db)); return true; } catch (e) { return false; }
  }
  function reset() {
    cache = null;
    try { root.localStorage && root.localStorage.removeItem(KEY); } catch (e) { /* brak dostępu */ }
    return load();
  }

  /* Grupy gospodarki: własny, uproszczony podział sekcji PKD na szersze obszary.
     To założenie robocze (nie oficjalna klasyfikacja) i może być zmieniane. */
  var GROUPS = [
    { id: 'uslugi', label: 'Usługi', sec: ['I', 'M', 'N', 'R', 'S', 'T'] },
    { id: 'przemysl', label: 'Przemysł i energia', sec: ['B', 'C', 'D', 'E'] },
    { id: 'handel', label: 'Handel', sec: ['G'] },
    { id: 'transport', label: 'Transport i logistyka', sec: ['H'] },
    { id: 'budownictwo', label: 'Budownictwo i nieruchomości', sec: ['F', 'L'] },
    { id: 'tech', label: 'Technologia i media', sec: ['J'] },
    { id: 'finanse', label: 'Finanse i ubezpieczenia', sec: ['K'] },
    { id: 'zdrowie', label: 'Zdrowie i edukacja', sec: ['P', 'Q'] },
    { id: 'rolnictwo', label: 'Rolnictwo i leśnictwo', sec: ['A'] },
    { id: 'publiczny', label: 'Sektor publiczny i inne', sec: ['O', 'U'] }
  ];
  function groupOf(db, node) {
    var byId = {};
    db.nodes.forEach(function (n) { byId[n.id] = n; });
    var cur = node, g = 0;
    while (cur && cur.parent && g++ < 8) { cur = byId[cur.parent]; }
    var letter = cur ? cur.id : '';
    for (var i = 0; i < GROUPS.length; i++) { if (GROUPS[i].sec.indexOf(letter) >= 0) { return GROUPS[i].id; } }
    return 'publiczny';
  }

  var CMPKEY = 'flagler.compare.v1';
  var cmpMem = null;
  function getCompare() {
    try {
      var raw = root.localStorage && root.localStorage.getItem(CMPKEY);
      if (raw) { var p = JSON.parse(raw); if (Object.prototype.toString.call(p) === '[object Array]') { return p; } }
    } catch (e) { /* brak dostępu */ }
    return cmpMem || [];
  }
  var SELKEY = 'flagler.selected.v1';
  var selMem = null;
  /* Wybrany rynek: wspólny stan dla ekranów (Mapa, Okazje, Porównanie otwierają profil właściwego rynku). */
  function getSelected() {
    try {
      var raw = root.localStorage && root.localStorage.getItem(SELKEY);
      if (raw) { return String(raw); }
    } catch (e) { /* brak dostępu */ }
    return selMem || null;
  }
  function setSelected(id) {
    selMem = id;
    try { root.localStorage && root.localStorage.setItem(SELKEY, String(id)); return true; } catch (e) { return false; }
  }
  function setCompare(ids) {
    cmpMem = ids;
    try { root.localStorage && root.localStorage.setItem(CMPKEY, JSON.stringify(ids)); return true; } catch (e) { return false; }
  }

  var THRESH = { fragmented: 40, moderate: 70 };

  function derive(db, id) {
    var node = null;
    db.nodes.forEach(function (n) { if (n.id === id) { node = n; } });
    if (!node) { return null; }
    var size = num(node.v25), s20 = num(node.v20);
    var sizeSt = eff(node.status, node.link);
    var cagr = size && s20 && s20 > 0 ? (Math.pow(size / s20, 1 / Math.max(1, ((node.yLatest && node.yLatest > 2020) ? node.yLatest - 2020 : 5))) - 1) * 100 : null;
    var fcg = num(node.fcg);
    var leaders = [];
    db.companies.forEach(function (c) {
      var rev = num((c.rev || {})[id]);
      if (rev && rev > 0) { leaders.push({ id: c.id, name: c.name, rev: rev, g: num(c.g), status: eff(c.status, c.link), link: c.link }); }
    });
    leaders.sort(function (a, b) { return b.rev - a.rev; });
    leaders.forEach(function (x, i) { x.rank = i + 1; x.share = size ? 100 * x.rev / (size * 1000) : null; });
    function crN(n) {
      if (!size || leaders.length < n) { return null; }
      var s = 0; for (var i = 0; i < n; i++) { s += leaders[i].rev; }
      return 100 * s / (size * 1000);
    }
    var cr5 = crN(5), cr10 = crN(10);
    var structure = { key: 'none', label: 'Brak danych o firmach', note: 'Dodaj co najmniej 5 firm w tabeli Firmy.' };
    if (cr5 !== null) {
      if (cr5 < THRESH.fragmented) { structure = { key: 'fragmented', label: 'Rozdrobniona', note: 'CR5 poniżej ' + THRESH.fragmented + '%' }; }
      else if (cr5 < THRESH.moderate) { structure = { key: 'moderate', label: 'Umiarkowanie skoncentrowana', note: 'CR5 od ' + THRESH.fragmented + '% do ' + THRESH.moderate + '%' }; }
      else { structure = { key: 'concentrated', label: 'Skoncentrowana', note: 'CR5 od ' + THRESH.moderate + '%' }; }
    }
    var top5 = leaders.slice(0, 5);
    var structSt = cr5 === null ? null : minStatus([sizeSt].concat(top5.map(function (x) { return x.status; })));
    var children = db.nodes.filter(function (n) { return n.parent === id; }).map(function (ch) {
      var cs = num(ch.v25), c20 = num(ch.v20);
      return { id: ch.id, name: ch.name, size: cs, cagr: cs && c20 && c20 > 0 ? (Math.pow(cs / c20, 1 / 5) - 1) * 100 : null, status: eff(ch.status, ch.link) };
    }).sort(function (a, b) { return (b.size || 0) - (a.size || 0); });
    var eb = num(node.eb);
    var cagrSt = cagr === null ? null : sizeSt;
    return {
      node: node, size: size, s20: s20, sizeSt: sizeSt, cagr: cagr, cagrSt: cagrSt, fcg: fcg,
      ebitda: eb, mdef: node.mdef || 'EBITDA', ebSt: eb === null ? null : eff(node.status, node.link) === 'ok' ? 'est' : 'ai',
      leaders: leaders, cr5: cr5, cr10: cr10, structure: structure, structSt: structSt, children: children
    };
  }

  function clamp(x) { return Math.max(0, Math.min(100, x)); }
  var WEIGHTS = { growth: 0.30, fragmentation: 0.25, margin: 0.25, barriers: 0.20 };
  function score(db, id) {
    var d = derive(db, id);
    if (!d) { return null; }
    var f = {
      growth: d.cagr === null ? null : clamp(d.cagr * 12),
      fragmentation: d.cr5 === null ? null : clamp(100 - 100 * d.cr5 / 60),
      margin: d.ebitda === null || d.mdef !== 'EBITDA' ? null : clamp(d.ebitda / 25 * 100),
      barriers: num(d.node.bar)
    };
    var missing = Object.keys(f).filter(function (k) { return f[k] === null; });
    var total = null;
    if (!missing.length) {
      total = 0;
      Object.keys(f).forEach(function (k) { total += WEIGHTS[k] * f[k]; });
    }
    var used = [d.sizeSt];
    if (d.structSt) { used.push(d.structSt); }
    if (d.ebSt) { used.push(d.ebSt); }
    var pts = { ai: 30, est: 60, ok: 100 };
    var conf = used.reduce(function (s, x) { return s + pts[x]; }, 0) / used.length;
    return { factors: f, missing: missing, total: total, confidence: conf, weights: WEIGHTS };
  }

  root.FlaglerDB = { getSelected: getSelected, setSelected: setSelected, GROUPS: GROUPS, groupOf: groupOf, getCompare: getCompare, setCompare: setCompare, load: load, save: save, reset: reset, seed: seed, derive: derive, score: score, num: num, fmt: fmt, eff: eff, minStatus: minStatus, validLink: validLink, THRESH: THRESH, WEIGHTS: WEIGHTS };
})(typeof window !== 'undefined' ? window : globalThis);
