/*
 * "Chiedi ai dati": risponde in italiano a domande sui risultati MotoGP 2002-2026
 * usando solo il file dei risultati caricato nella pagina. Nessun servizio esterno.
 *
 * Capisce: piloti (anche solo il cognome), stagioni o intervalli, Gran Premi
 * (sigla, paese o circuito), marche, gara o sprint, e domande come
 * "chi ha vinto…", "quante vittorie/podi/punti/gare/titoli…", "classifica…",
 * "chi ha vinto di più…", "prima/ultima vittoria…", "X contro Y".
 */
(function () {
  const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[’'`]/g, ' ').replace(/[^a-z0-9\s-]/g, ' ').replace(/\s+/g, ' ').trim();

  // ---- Gran Premi: parole che li indicano ----
  const GP_PAROLE = [
    [['mugello', 'italia'], ['ITA']],
    [['misano', 'san marino', 'rimini', 'rsm'], ['RSM']],
    [['emilia', 'romagna'], ['EMI']],
    [['jerez', 'spagna'], ['SPA']],
    [['andalusia', 'andalucia'], ['ANC']],
    [['valencia', 'valenciana', 'cheste'], ['VAL']],
    [['catalunya', 'catalogna', 'barcellona', 'barcelona', 'montmelo'], ['CAT', 'SLD']],
    [['aragon', 'aragona', 'motorland', 'alcaniz'], ['ARA']],
    [['teruel'], ['TER']],
    [['assen', 'olanda', 'paesi bassi', 'dutch'], ['NED']],
    [['sachsenring', 'germania'], ['GER']],
    [['brno', 'repubblica ceca', 'cechia'], ['CZE']],
    [['silverstone', 'donington', 'gran bretagna', 'inghilterra', 'regno unito', 'gbr'], ['GBR']],
    [['le mans', 'francia'], ['FRA']],
    [['motegi', 'giappone', 'suzuka'], ['JPN']],
    [['pacific', 'pacifico'], ['PAC']],
    [['phillip island', 'australia'], ['AUS']],
    [['sepang', 'malesia'], ['MAL']],
    [['losail', 'qatar'], ['QAT']],
    [['doha'], ['DOH']],
    [['austin', 'americhe', 'cota'], ['AME']],
    [['laguna seca', 'stati uniti', 'usa'], ['USA']],
    [['indianapolis', 'indy'], ['INP']],
    [['argentina', 'termas', 'rio hondo'], ['ARG']],
    [['portimao', 'algarve'], ['POR', 'ALR']],
    [['estoril', 'portogallo'], ['POR']],
    [['buriram', 'thailandia', 'tailandia'], ['THA']],
    [['mandalika', 'indonesia'], ['INA']],
    [['india', 'buddh'], ['IND']],
    [['balaton', 'ungheria'], ['HUN']],
    [['spielberg', 'red bull ring', 'austria'], ['AUT']],
    [['stiria', 'styria'], ['STY']],
    [['rio', 'jacarepagua'], ['RIO']],
    [['brasile', 'goiania'], ['BRA', 'RIO']],
    [['sudafrica', 'welkom'], ['RSA']],
    [['turchia', 'istanbul'], ['TUR']],
    [['cina', 'shanghai'], ['CHN']],
    [['europa'], ['EUR']],
  ];
  const MARCHE = ['ducati', 'honda', 'yamaha', 'ktm', 'aprilia', 'suzuki', 'kawasaki'];
  const NAZIONI = { italiano: 'ITA', italiani: 'ITA', spagnolo: 'SPA', spagnoli: 'SPA', australiano: 'AUS', australiani: 'AUS',
    francese: 'FRA', francesi: 'FRA', americano: 'USA', americani: 'USA', statunitensi: 'USA', giapponese: 'JPN', giapponesi: 'JPN',
    portoghese: 'POR', brasiliano: 'BRA', britannico: 'GBR', britannici: 'GBR', inglese: 'GBR', inglesi: 'GBR', sudafricano: 'RSA', tedesco: 'GER', tedeschi: 'GER' };
  // parole che non sono cognomi anche se ci assomigliano
  const NON_NOMI = new Set(['di', 'de', 'del', 'la', 'le', 'van', 'da']);

  let I = null; // indici costruiti al primo uso

  function prepara(righe, qual) {
    const piloti = new Map();
    righe.forEach((r) => {
      let p = piloti.get(r.pilota);
      if (!p) {
        const parti = r.pilota.split(' ');
        const cogn = parti.filter((t) => t === t.toUpperCase() && /[A-Z]/.test(t) || /^Mc[A-Z]/.test(t)).join(' ');
        const nome = parti.filter((t) => !(t === t.toUpperCase() && /[A-Z]/.test(t)) && !/^Mc[A-Z]/.test(t)).join(' ');
        p = { nome: r.pilota, cogn: norm(cogn || r.pilota), batt: norm(nome), tutto: norm(r.pilota), vittorie: 0, gare: 0 };
        piloti.set(r.pilota, p);
      }
      p.gare++; if (r.pos === '1' && r.sessione === 'RAC') p.vittorie++;
    });
    const anni = [...new Set(righe.map((r) => +r.anno))].sort((a, b) => a - b);
    const gare = [...d3.group(righe, (r) => r.anno + '|' + r.gp + '|' + r.sessione)].map(([k, v]) => ({
      anno: +v[0].anno, gp: v[0].gp, nome: v[0].nome_gp, sessione: v[0].sessione, data: v[0].data,
      righe: v.slice().sort((a, b) => (+a.pos || 99) - (+b.pos || 99)),
    })).sort((a, b) => a.data.localeCompare(b.data) || (a.sessione === 'SPR' ? -1 : 1));
    const griglie = [...d3.group(qual || [], (q) => q.anno + '|' + q.gp)].map(([k, v]) => ({ anno: +v[0].anno, gp: v[0].gp, nome: v[0].nome_gp, data: v[0].data, righe: v.slice().sort((a, b) => +a.pos - +b.pos) }))
      .sort((a, b) => a.data.localeCompare(b.data));
    I = { righe, qual: qual || [], griglie, piloti: [...piloti.values()], anni, gare, primo: anni[0], ultimo: anni[anni.length - 1] };
  }

  // ---- riconoscimento ----
  const contiene = (q, parola) => new RegExp('(^|\\s)' + parola.replace(/[-]/g, '\\-') + '(\\s|$)').test(q);

  function trovaPiloti(q) {
    const trovati = [];
    I.piloti.forEach((p) => {
      let punti = 0, pos = -1;
      if (p.tutto.length > 3 && q.includes(p.tutto)) { punti = 3; pos = q.indexOf(p.tutto); }
      else if (p.cogn.length >= 3 && contiene(q, p.cogn) && !NON_NOMI.has(p.cogn)) {
        punti = 2; pos = q.search(new RegExp('(^|\\s)' + p.cogn));
        if (p.batt && p.batt.split(' ').some((b) => b.length > 2 && contiene(q, b))) punti = 3;
      } else if (p.batt.length > 3 && contiene(q, p.batt) && I.piloti.filter((x) => x.batt === p.batt).length === 1 && p.vittorie > 0) {
        punti = 1; pos = q.search(new RegExp('(^|\\s)' + p.batt)); // solo nome, se unico e vincente ("valentino")
      }
      if (punti) trovati.push({ p, punti, pos });
    });
    // per ogni cognome tiene il candidato migliore (nome completo, poi più vittorie)
    const perCogn = new Map();
    trovati.forEach((t) => {
      const k = t.punti === 1 ? t.p.tutto : t.p.cogn;
      const prima = perCogn.get(k);
      if (!prima || t.punti > prima.punti || (t.punti === prima.punti && (t.p.vittorie - prima.p.vittorie || t.p.gare - prima.p.gare) > 0)) {
        perCogn.set(k, { ...t, omonimi: trovati.filter((x) => x.p.cogn === t.p.cogn && x.p !== t.p).map((x) => x.p.nome) });
      }
    });
    // se c'è un nome completo, scarta i cognomi contenuti in esso
    let lista = [...perCogn.values()].sort((a, b) => a.pos - b.pos);
    lista = lista.filter((t) => !lista.some((u) => u !== t && u.punti === 3 && u.p.tutto.includes(t.p.cogn) && t.punti < 3));
    const visti = new Set();
    return lista.filter((t) => (visti.has(t.p.nome) ? false : visti.add(t.p.nome)));
  }

  function trovaAnni(q) {
    const nums = (q.match(/\b(19|20)\d{2}\b/g) || []).map(Number).filter((y) => y >= I.primo && y <= I.ultimo);
    if (/(quest anno|stagione in corso|ultima stagione|stagione attuale|quest ultima stagione)/.test(q)) return { da: I.ultimo, a: I.ultimo, singolo: true };
    if (nums.length >= 2 && /(dal|tra|fra|-|al|a)/.test(q)) return { da: Math.min(...nums), a: Math.max(...nums), singolo: false };
    if (nums.length === 1 && /(dal|dopo il|a partire)/.test(q)) return { da: nums[0], a: I.ultimo, singolo: false };
    if (nums.length === 1 && /(fino al|prima del)/.test(q)) return { da: I.primo, a: nums[0], singolo: false };
    if (nums.length) return { da: nums[0], a: nums[0], singolo: true };
    return null;
  }

  function trovaGp(q) {
    for (const [parole, codici] of GP_PAROLE) if (parole.some((w) => contiene(q, w))) return codici;
    return null;
  }

  const trovaMarca = (q) => MARCHE.find((m) => contiene(q, m)) || null;
  const trovaNazione = (q) => { for (const [k, v] of Object.entries(NAZIONI)) if (contiene(q, k)) return v; return null; };

  function trovaSessione(q) {
    if (/(gare e sprint|sprint e gare|sprint compres|anche (le )?sprint|tutte le gare)/.test(q)) return 'tutte';
    if (/sprint/.test(q)) return 'SPR';
    return 'RAC';
  }

  // ---- utilità di risposta ----
  const MARCA = (m) => ({ ktm: 'KTM' }[m] || m.charAt(0).toUpperCase() + m.slice(1));
  const PICCOLE = new Set(['of', 'the', 'and', 'de', 'del', 'della', 'dell', 'di', 'd', 'do', 'da', 'la', 'e', 'y', 'von', 'des']);
  const bello = (n) => String(n || '').toLowerCase().split(' ').map((w, i) => (i && PICCOLE.has(w.replace(/'.*/, '')) ? w.replace(/'(\p{L})/u, (m, a) => "'" + a.toUpperCase()) : w.replace(/(^|[-'])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()))).join(' ').replace(/\bTt\b/, 'TT').replace(/\bU\.s\./, 'U.S.');
  const pl = (n, uno, molti) => n + ' ' + (n === 1 ? uno : molti);
  const fdata = (d) => (d ? d3.utcFormat('%d/%m/%Y')(new Date(d + 'T00:00:00Z')) : '');
  const nomeSes = (s) => (s === 'SPR' ? 'la sprint' : s === 'tutte' ? 'gare e sprint' : 'la gara');
  const periodo = (a) => (!a ? 'dal ' + I.primo + ' al ' + I.ultimo : a.da === a.a ? 'nel ' + a.da : 'dal ' + a.da + ' al ' + a.a);
  const filtra = (o) => I.righe.filter((r) =>
    (!o.anni || (+r.anno >= o.anni.da && +r.anno <= o.anni.a)) &&
    (!o.sessione || o.sessione === 'tutte' || r.sessione === o.sessione) &&
    (!o.gp || o.gp.includes(r.gp)) &&
    (!o.pilota || r.pilota === o.pilota) &&
    (!o.marca || norm(r.costruttore) === o.marca) &&
    (!o.nazione || r.nazione === o.nazione));
  const nPunti = (rr) => d3.sum(rr, (r) => +r.punti || 0);
  const classificaAnno = (anno) => {
    const m = d3.rollup(I.righe.filter((r) => +r.anno === anno), (v) => d3.sum(v, (r) => +r.punti || 0), (r) => r.pilota);
    return [...m].sort((a, b) => b[1] - a[1]);
  };
  const campione = (anno) => classificaAnno(anno)[0];

  function risposta(testo, extra = {}) { return { testo, ...extra }; }

  // ---- interpretazione ----
  function rispondi(domanda) {
    const q = norm(domanda);
    if (!q) return null;
    const piloti = trovaPiloti(q);
    const anni = trovaAnni(q);
    const gp = trovaGp(q);
    const marca = trovaMarca(q);
    const nazione = trovaNazione(q);
    const sessione = trovaSessione(q);
    const pil = piloti[0] && piloti[0].p.nome;
    const nota = piloti[0] && piloti[0].punti < 3 && piloti[0].omonimi.length
      ? ` (ho preso ${pil}; c'è anche ${piloti[0].omonimi.join(', ')}: scrivi il nome per sceglierlo)` : '';

    const chiede = (re) => re.test(q);
    const qVittorie = chiede(/vittori|vint|vince|successi|primo posto|primi posti/);
    const qPodi = chiede(/podi/);
    const qPunti = chiede(/punti/);
    const qGare = chiede(/quante gare|gare disputate|gare corse|presenze|quanti gp|quanti gran premi/);
    const qTitoli = chiede(/titol|mondiali vinti|campionati|quante volte campione|iridat/);
    const qRitiri = chiede(/ritir|cadut|dnf/);
    const qQuanti = chiede(/quant/);

    const qPole = chiede(/\bpole/), qGriglia = chiede(/qualifich|griglia|schieramento/), qGv = chiede(/giro veloce|giri veloci|giro piu veloce|miglior giro/);
    const filtraQ = (o) => I.qual.filter((q) => (!o.anni || (+q.anno >= o.anni.da && +q.anno <= o.anni.a)) && (!o.gp || o.gp.includes(q.gp)) && (!o.pilota || q.pilota === o.pilota));

    // dati che non abbiamo
    if (chiede(/velocita massima|top speed|velocita di punta/)) {
      return risposta('Nei dati raccolti ci sono classifiche di gare e sprint, griglie di partenza, pole e giri veloci: le velocità massime non sono incluse.');
    }

    // pole, qualifiche e giri veloci di un Gran Premio preciso
    if (gp && !pil && (qPole || qGriglia || qGv)) {
      const anno = anni ? anni.a : null;
      if (qGv) {
        const ses = sessione === 'SPR' ? 'SPR' : 'RAC';
        const lista = I.gare.filter((x) => gp.includes(x.gp) && x.sessione === ses && (!anni || (x.anno >= anni.da && x.anno <= anni.a)));
        if (!lista.length) return risposta(`Non trovo ${nomeSes(ses)} di quel Gran Premio ${periodo(anni)}.`);
        const riga = (g) => g.righe.find((r) => r.giro_veloce === '1');
        if (anni && anni.singolo) {
          const g = lista[lista.length - 1], r = riga(g);
          return risposta(r ? `Giro veloce ${g.sessione === 'SPR' ? 'della sprint' : 'in gara'} a ${bello(g.nome)} ${g.anno}: ${r.pilota} su ${r.costruttore}, ${r.miglior_giro}.` : `Per ${bello(g.nome)} ${g.anno} non c'è il dato del giro veloce.`,
            { azioni: [['Classifica completa', { scheda: 'gara', g_anno: g.anno, g_gp: g.gp, g_ses: g.sessione }]] });
        }
        return risposta(`Giri veloci ${ses === 'SPR' ? 'in sprint' : 'in gara'} in questo Gran Premio ${periodo(anni)}:`, {
          tabella: { colonne: ['Anno', 'Pilota', 'Tempo'], righe: lista.slice().reverse().map((g) => { const r = riga(g); return [g.anno, r ? r.pilota : '—', r ? r.miglior_giro : '']; }) } });
      }
      const lista = I.griglie.filter((x) => gp.includes(x.gp) && (!anni || (x.anno >= anni.da && x.anno <= anni.a)));
      if (!lista.length) return risposta(`Non c'è la griglia di quel Gran Premio ${periodo(anni)}.`);
      if (anni && anni.singolo || qGriglia) {
        const g = lista[lista.length - 1];
        return risposta(`${qGriglia ? 'Griglia' : 'Pole'} di ${bello(g.nome)} ${g.anno}: in pole ${g.righe[0].pilota}${g.righe[0].tempo ? ' con ' + g.righe[0].tempo : ''}` + (g.righe[1] ? `, poi ${g.righe[1].pilota}` + (g.righe[2] ? ` e ${g.righe[2].pilota}.` : '.') : '.'), {
          tabella: qGriglia ? { colonne: ['Pos', 'Pilota', 'Tempo'], righe: g.righe.slice(0, 12).map((q) => [+q.pos, q.pilota, q.tempo]) } : null,
          azioni: [['Griglia e classifica', { scheda: 'gara', g_anno: g.anno, g_gp: g.gp, g_ses: 'RAC' }]] });
      }
      if (chiede(/piu pole|di piu|piu volte/)) {
        const top = d3.rollups(lista, (v) => v.length, (g) => g.righe[0].pilota).sort((a, b) => b[1] - a[1]);
        return risposta(`Più pole in questo Gran Premio ${periodo(anni)}: ${top[0][0]} con ${top[0][1]}.`, { tabella: { colonne: ['Pilota', 'Pole'], righe: top.slice(0, 10) } });
      }
      return risposta(`Pole in questo Gran Premio ${periodo(anni)}:`, { tabella: { colonne: ['Anno', 'Pilota', 'Tempo'], righe: lista.slice().reverse().map((g) => [g.anno, g.righe[0].pilota, g.righe[0].tempo]) } });
    }

    // classifiche di pole o giri veloci
    if (!pil && (qPole || qGv) && !gp) {
      if (qPole) {
        const top = d3.rollups(filtraQ({ anni }).filter((q) => q.pole === '1'), (v) => v.length, (q) => q.pilota).sort((a, b) => b[1] - a[1]);
        if (!top.length) return risposta(`Nessuna pole ${periodo(anni)} nei dati.`);
        return risposta(`Più pole ${periodo(anni)}: ${top[0][0]} con ${top[0][1]}.`, { tabella: { colonne: ['Pilota', 'Pole'], righe: top.slice(0, 10) } });
      }
      const top = d3.rollups(filtra({ anni, sessione }).filter((r) => r.giro_veloce === '1'), (v) => v.length, (r) => r.pilota).sort((a, b) => b[1] - a[1]);
      if (!top.length) return risposta(`Nessun giro veloce ${periodo(anni)} nei dati.`);
      return risposta(`Più giri veloci ${periodo(anni)} (${sessione === 'SPR' ? 'sprint' : sessione === 'tutte' ? 'gare e sprint' : 'gare'}): ${top[0][0]} con ${top[0][1]}.`, { tabella: { colonne: ['Pilota', 'Giri veloci'], righe: top.slice(0, 10) } });
    }

    // confronto tra due piloti
    if (piloti.length >= 2 && (chiede(/contro|vs|o |confront|meglio|chi e piu|chi ha piu|tra /) || piloti.length === 2)) {
      const [a, b] = piloti.slice(0, 2).map((t) => t.p.nome);
      const righe = [a, b].map((p) => {
        const rr = filtra({ anni, sessione, pilota: p });
        const tit = [...new Set(I.righe.filter((r) => r.pilota === p).map((r) => +r.anno))].filter((y) => (!anni || (y >= anni.da && y <= anni.a)) && campione(y)[0] === p).length;
        return { p, gare: rr.length, vittorie: rr.filter((r) => r.pos === '1').length, podi: rr.filter((r) => r.pos && +r.pos <= 3).length, pole: filtraQ({ anni, pilota: p }).filter((q) => q.pole === '1').length, punti: nPunti(filtra({ anni, pilota: p })), titoli: tit };
      });
      // scontri diretti: gare in cui c'erano entrambi
      const ins = d3.group(filtra({ anni, sessione }).filter((r) => r.pilota === a || r.pilota === b), (r) => r.anno + r.gp + r.sessione);
      let va = 0, vb = 0;
      ins.forEach((v) => { if (v.length < 2) return; const pa = v.find((r) => r.pilota === a), pb = v.find((r) => r.pilota === b);
        const x = +pa.pos || 99, y = +pb.pos || 99; if (x < y) va++; else if (y < x) vb++; });
      return risposta(`${a} contro ${b} ${periodo(anni)} (${sessione === 'SPR' ? 'sprint' : sessione === 'tutte' ? 'gare e sprint' : 'gare'}): negli scontri diretti ${a} è arrivato davanti ${va} volte, ${b} ${vb} volte.`, {
        tabella: { colonne: ['Pilota', 'Gare', 'Vittorie', 'Podi', 'Pole', 'Punti', 'Titoli'], righe: righe.map((r) => [r.p, r.gare, r.vittorie, r.podi, r.pole, r.punti, r.titoli]) },
        azioni: [[`Scheda di ${a}`, { scheda: 'pilota', pilota: a }], [`Scheda di ${b}`, { scheda: 'pilota', pilota: b }]],
      });
    }

    // classifica costruttori o team di una stagione
    if (chiede(/costruttor|marche|team|squadr/) && chiede(/classifica|mondiale|titolo|campion|chi ha vinto|chi vinse/) && !pil) {
      const anno = anni ? anni.a : I.ultimo, rr = I.righe.filter((r) => +r.anno === anno);
      let cl;
      if (chiede(/team|squadr/)) cl = [...d3.rollup(rr.filter((r) => r.team), (v) => d3.sum(v, (r) => +r.punti || 0), (r) => r.team)];
      else {
        const best = d3.rollup(rr.filter((r) => r.costruttore), (v) => d3.max(v, (r) => +r.punti || 0), (r) => r.costruttore, (r) => r.gp + r.sessione);
        cl = [...best].map(([c, m]) => [c, d3.sum([...m.values()])]);
      }
      cl.sort((a, b) => b[1] - a[1]);
      const chi = chiede(/team|squadr/) ? 'team' : 'costruttori';
      return risposta(`Classifica ${chi} ${anno}: in testa ${cl[0][0]} con ${cl[0][1]} punti${cl[1] ? ', ' + (cl[0][1] - cl[1][1]) + ' più di ' + cl[1][0] : ''}.` + (chi === 'costruttori' ? ' In ogni gara e sprint conta il pilota meglio piazzato di ogni marca.' : ''), {
        tabella: { colonne: ['Pos', chi === 'team' ? 'Team' : 'Costruttore', 'Punti'], righe: cl.slice(0, 10).map((x, i) => [i + 1, x[0], x[1]]) },
        azioni: [[`Mondiale ${anno}`, { scheda: 'mondiale', stagione: anno }]],
      });
    }

    // classifica di una gara o del mondiale
    if (chiede(/classifica|ordine d arrivo|risultat|com e andat|come e finit|podio/) && !pil && !marca) {
      const anno = anni ? anni.a : I.ultimo;
      if (gp || chiede(/ultima gara|ultimo gp|ultimo gran premio/)) {
        const g = gp ? I.gare.filter((x) => x.anno === anno && gp.includes(x.gp) && (sessione === 'tutte' || x.sessione === sessione)).pop()
                     : I.gare.filter((x) => x.sessione === (sessione === 'SPR' ? 'SPR' : 'RAC')).pop();
        if (!g) {
          const spr = gp && I.gare.filter((x) => x.anno === anno && gp.includes(x.gp) && x.sessione === 'SPR').pop();
          if (spr) return risposta(`Nei dati non c'è la gara di ${bello(spr.nome)} ${anno}${anno === 2026 && spr.gp === 'AUS' ? ', cancellata per maltempo' : ''}; c'è solo la sprint, vinta da ${spr.righe[0].pilota}.`, { azioni: [['Classifica della sprint', { scheda: 'gara', g_anno: spr.anno, g_gp: spr.gp, g_ses: 'SPR' }]] });
          return risposta(`Non trovo ${nomeSes(sessione)} di quel Gran Premio nel ${anno}.`);
        }
        const top = chiede(/podio/) ? 3 : 10;
        return risposta(`${bello(g.nome)} ${g.anno}, ${g.sessione === 'SPR' ? 'sprint' : 'gara'} del ${fdata(g.data)}: ha vinto ${g.righe[0].pilota} (${g.righe[0].costruttore}).`, {
          tabella: { colonne: ['Pos', 'Pilota', 'Moto', 'Punti'], righe: g.righe.filter((r) => r.pos).slice(0, top).map((r) => [r.pos, r.pilota, r.costruttore, +r.punti || '']) },
          azioni: [['Classifica completa', { scheda: 'gara', g_anno: g.anno, g_gp: g.gp, g_ses: g.sessione }]],
        });
      }
      const cl = classificaAnno(anno);
      return risposta(`Classifica mondiale ${anno} (punti di gare e sprint): in testa ${cl[0][0]} con ${cl[0][1]} punti, ${cl[0][1] - cl[1][1]} più di ${cl[1][0]}.`, {
        tabella: { colonne: ['Pos', 'Pilota', 'Punti'], righe: cl.slice(0, 10).map((x, i) => [i + 1, x[0], x[1]]) },
        azioni: [[`Mondiale ${anno}`, { scheda: 'mondiale', stagione: anno }]],
      });
    }

    // chi ha vinto una gara precisa
    if (gp && !pil && chiede(/chi|vincitor|vinto|vinse|vince/) && !chiede(/di piu|piu volte|quante volte|piu vittorie|piu gare|piu sprint|piu podi/)) {
      const lista = I.gare.filter((x) => gp.includes(x.gp) && (sessione === 'tutte' || x.sessione === sessione) && (!anni || (x.anno >= anni.da && x.anno <= anni.a)));
      if (!lista.length) {
        const spr = I.gare.filter((x) => gp.includes(x.gp) && x.sessione === 'SPR' && (!anni || (x.anno >= anni.da && x.anno <= anni.a))).pop();
        if (spr && sessione === 'RAC') return risposta(`Nei dati non c'è la gara di ${bello(spr.nome)} ${spr.anno}${spr.anno === 2026 && spr.gp === 'AUS' ? ', cancellata per maltempo' : ''}; la sprint del ${fdata(spr.data)} l'ha vinta ${spr.righe[0].pilota} su ${spr.righe[0].costruttore}.`, { azioni: [['Classifica della sprint', { scheda: 'gara', g_anno: spr.anno, g_gp: spr.gp, g_ses: 'SPR' }]] });
        return risposta(`Non trovo ${nomeSes(sessione)} di quel Gran Premio ${periodo(anni)}.`);
      }
      if (anni && anni.singolo || lista.length === 1) {
        const g = lista[lista.length - 1];
        const podio = g.righe.filter((r) => r.pos && +r.pos <= 3);
        return risposta(`${bello(g.nome)} ${g.anno} (${g.sessione === 'SPR' ? 'sprint' : 'gara'}, ${fdata(g.data)}): ha vinto ${podio[0].pilota} su ${podio[0].costruttore}` +
          (podio[1] ? `, davanti a ${podio[1].pilota}` + (podio[2] ? ` e ${podio[2].pilota}.` : '.') : '.'), {
          azioni: [['Classifica completa', { scheda: 'gara', g_anno: g.anno, g_gp: g.gp, g_ses: g.sessione }]],
        });
      }
      return risposta(`Vincitori di ${bello(lista[lista.length - 1].nome)} ${periodo(anni)}:`, {
        tabella: { colonne: ['Anno', 'Vincitore', 'Moto'], righe: lista.slice().reverse().map((g) => [g.anno + (g.sessione === 'SPR' ? ' sprint' : ''), g.righe[0].pilota, g.righe[0].costruttore]) },
      });
    }

    // campione del mondo
    if (!pil && !chiede(/costruttor|team|squadr/) && (chiede(/campion|mondiale|titol|iridat/) || (anni && anni.singolo && chiede(/chi ha vinto|chi vinse/) && !gp && !marca))) {
      if (chiede(/piu titoli|piu mondiali|quante volte|piu volte campione/) || !anni || !anni.singolo) {
        const da = anni ? anni.da : I.primo, a = anni ? anni.a : I.ultimo;
        const elenco = d3.range(da, a + 1).filter((y) => I.anni.includes(y)).map((y) => [y, ...campione(y)]);
        const conta = d3.rollups(elenco, (v) => v.length, (x) => x[1]).sort((x, y) => y[1] - x[1]);
        if (marca) {
          const n = elenco.filter((x) => norm(I.righe.find((r) => +r.anno === x[0] && r.pilota === x[1] && r.costruttore).costruttore) === marca);
          return risposta(`${MARCA(marca)} ha vinto il titolo piloti ${n.length} volte ${periodo(anni)}` + (n.length ? `: ${n.map((x) => x[0] + ' (' + x[1] + ')').join(', ')}.` : '.'));
        }
        return risposta(`Titoli mondiali ${periodo(anni)}: il più titolato è ${conta[0][0]} con ${conta[0][1]}.`, {
          tabella: { colonne: ['Pilota', 'Titoli', 'Anni'], righe: conta.slice(0, 10).map(([p, n]) => [p, n, elenco.filter((x) => x[1] === p).map((x) => x[0]).join(', ')]) },
          azioni: [['Albo d’oro', { scheda: 'albo' }]],
        });
      }
      const [nome, pt] = campione(anni.da), cl = classificaAnno(anni.da);
      return risposta(`Il campione ${anni.da} è ${nome} con ${pt} punti, ${pt - cl[1][1]} più di ${cl[1][0]}.`, { azioni: [[`Mondiale ${anni.da}`, { scheda: 'mondiale', stagione: anni.da }], [`Scheda di ${nome}`, { scheda: 'pilota', pilota: nome }]] });
    }

    // chi ha vinto di più (classifica di vittorie/podi)
    if (!pil && (chiede(/(chi|quale|quali).*(di piu|piu vittorie|piu podi|piu vincente|piu volte|piu gare|piu sprint)|piu vincent|classifica (delle )?(vittorie|podi)/) || (qVittorie && !qQuanti && (marca || gp || nazione || anni)))) {
      const rr = filtra({ anni, sessione, gp, marca, nazione });
      const tipo = qPodi ? 'podi' : 'vittorie';
      const cond = tipo === 'podi' ? (r) => r.pos && +r.pos <= 3 : (r) => r.pos === '1';
      const per = chiede(/costruttor|marca|marche|moto/) && !marca ? 'costruttore' : chiede(/nazion|paes/) && !nazione ? 'nazione' : 'pilota';
      const top = d3.rollups(rr.filter(cond), (v) => v.length, (r) => r[per]).sort((a, b) => b[1] - a[1]);
      if (!top.length) return risposta(`Nessun risultato ${periodo(anni)} con questi criteri.`);
      const dove = [gp ? `in ${bello(rr[0].nome_gp)}` : '', marca ? `con ${MARCA(marca)}` : '', nazione ? `tra i piloti ${nazione}` : ''].filter(Boolean).join(' ');
      return risposta(`Più ${tipo} ${dove} ${periodo(anni)} (${sessione === 'SPR' ? 'sprint' : sessione === 'tutte' ? 'gare e sprint' : 'gare'}): ${top[0][0]} con ${top[0][1]}.`.replace(/\s+/g, ' '), {
        tabella: { colonne: [per === 'pilota' ? 'Pilota' : per === 'nazione' ? 'Nazione' : 'Costruttore', tipo === 'podi' ? 'Podi' : 'Vittorie'], righe: top.slice(0, 10) },
      });
    }

    // domande su una marca
    if (marca && !pil) {
      const rr = filtra({ anni, sessione, gp, marca });
      const v = rr.filter((r) => r.pos === '1');
      const piloti = d3.rollups(v, (x) => x.length, (r) => r.pilota).sort((a, b) => b[1] - a[1]);
      const ultima = v.length ? v.reduce((a, b) => (a.data > b.data ? a : b)) : null;
      return risposta(`${MARCA(marca)} ${periodo(anni)}: ${v.length} vittorie e ${rr.filter((r) => r.pos && +r.pos <= 3).length} podi (${sessione === 'SPR' ? 'sprint' : sessione === 'tutte' ? 'gare e sprint' : 'gare'}).` +
        (piloti.length ? ` Il pilota che ha vinto di più con questa moto è ${piloti[0][0]} (${piloti[0][1]}).` : '') +
        (ultima ? ` Ultima vittoria: ${bello(ultima.nome_gp)} ${ultima.anno} con ${ultima.pilota}.` : ''), {
        tabella: piloti.length > 1 ? { colonne: ['Pilota', 'Vittorie'], righe: piloti.slice(0, 8) } : null,
      });
    }

    // domande su un pilota
    if (pil) {
      const tutte = filtra({ pilota: pil });
      const rr = filtra({ anni, sessione, gp, pilota: pil });
      const vinte = rr.filter((r) => r.pos === '1');
      const azioni = [[`Scheda di ${pil}`, { scheda: 'pilota', pilota: pil }]];
      if (chiede(/prima vittoria|primo successo|prima volta che ha vinto/)) {
        const v = filtra({ sessione, pilota: pil }).filter((r) => r.pos === '1').sort((a, b) => a.data.localeCompare(b.data))[0];
        return risposta(v ? `La prima vittoria di ${pil} in MotoGP${sessione === 'SPR' ? ' (sprint)' : ''} è ${bello(v.nome_gp)} ${v.anno}, il ${fdata(v.data)}, su ${v.costruttore}.${nota}` : `${pil} non ha vittorie in MotoGP${sessione === 'SPR' ? ' nelle sprint' : ''} nei dati.${nota}`, { azioni });
      }
      if (chiede(/ultima vittoria|ultimo successo|ultima volta che ha vinto/)) {
        const v = filtra({ sessione, pilota: pil }).filter((r) => r.pos === '1').sort((a, b) => b.data.localeCompare(a.data))[0];
        return risposta(v ? `L'ultima vittoria di ${pil}${sessione === 'SPR' ? ' in sprint' : ''} è ${bello(v.nome_gp)} ${v.anno}, il ${fdata(v.data)}, su ${v.costruttore}.${nota}` : `${pil} non ha vittorie${sessione === 'SPR' ? ' nelle sprint' : ''} nei dati.${nota}`, { azioni });
      }
      if (chiede(/dove ha vinto|quali gare ha vinto|elenco.*vittorie|quando ha vinto|vittorie di .* elenco|in quali/)) {
        return risposta(`${pil} ha vinto ${pl(vinte.length, sessione === 'SPR' ? 'sprint' : 'gara', sessione === 'SPR' ? 'sprint' : 'gare')} ${periodo(anni)}${gp ? ' in quel Gran Premio' : ''}.${nota}`, {
          tabella: vinte.length ? { colonne: ['Data', 'Gran Premio', 'Moto'], righe: vinte.slice().sort((a, b) => b.data.localeCompare(a.data)).slice(0, 30).map((r) => [fdata(r.data), bello(r.nome_gp), r.costruttore]) } : null, azioni,
        });
      }
      if (gp && !qQuanti && chiede(/com e andat|risultat|arrivat|piazzament|posizion/) && anni && anni.singolo) {
        const r = rr[0];
        return risposta(r ? `${pil}, ${bello(r.nome_gp)} ${r.anno}: ${r.pos ? r.pos + '° posto' : r.stato}${+r.punti ? ', ' + r.punti + ' punti' : ''}.${nota}` : `${pil} non risulta in quella gara.${nota}`, { azioni });
      }
      if (qPole || qGv || qGriglia) {
        const pezzi = [];
        if (qPole || qGriglia) {
          const pp = filtraQ({ anni, gp, pilota: pil }), pole = pp.filter((q) => q.pole === '1');
          if (anni && anni.singolo && gp && pp[0]) return risposta(`${pil}, qualifiche di ${bello(pp[0].nome_gp)} ${pp[0].anno}: ${pp[0].pos}° in griglia${pp[0].tempo ? ' con ' + pp[0].tempo : ''}.${nota}`, { azioni });
          pezzi.push(pl(pole.length, 'pole', 'pole'));
          if (qGriglia || pp.length) pezzi.push(pl(pp.filter((q) => +q.pos <= 3).length, 'partenza in prima fila', 'partenze in prima fila'));
          if (pole.length && !anni && !gp && !qGv) {
            return risposta(`${pil} ${periodo(anni)}: ${pezzi.join(', ')}. La prima pole è ${bello(pole[0].nome_gp)} ${pole[0].anno}, l'ultima ${bello(pole[pole.length - 1].nome_gp)} ${pole[pole.length - 1].anno}.${nota}`, {
              tabella: { colonne: ['Anno', 'Pole'], righe: d3.rollups(pole, (v) => v.length, (q) => +q.anno).sort((a, b) => a[0] - b[0]) }, azioni });
          }
        }
        if (qGv) pezzi.push(pl(rr.filter((r) => r.giro_veloce === '1').length, 'giro veloce', 'giri veloci') + ` (${sessione === 'SPR' ? 'sprint' : sessione === 'tutte' ? 'gare e sprint' : 'gare'})`);
        return risposta(`${pil}${gp && rr[0] ? ' in ' + bello(rr[0].nome_gp) : ''} ${periodo(anni)}: ${pezzi.join(', ')}.${nota}`, { azioni });
      }
      if (qTitoli) {
        const t = [...new Set(tutte.map((r) => +r.anno))].filter((y) => (!anni || (y >= anni.da && y <= anni.a)) && campione(y)[0] === pil);
        return risposta(`${pil} ha vinto ${pl(t.length, 'titolo mondiale', 'titoli mondiali')} MotoGP ${periodo(anni)}${t.length ? ': ' + t.join(', ') : ''}.${nota}`, { azioni });
      }
      const stagioni = [...new Set(tutte.map((r) => +r.anno))].filter((y) => !anni || (y >= anni.da && y <= anni.a)).sort();
      if (anni && anni.singolo && !qVittorie && !qPodi && !qPunti && !qGare && !qRitiri) {
        const cl = classificaAnno(anni.da), pos = cl.findIndex((x) => x[0] === pil) + 1;
        if (!pos) return risposta(`${pil} non ha corso in MotoGP nel ${anni.da}.${nota}`);
        const g = filtra({ anni, sessione: 'RAC', pilota: pil });
        const npole = filtraQ({ anni, pilota: pil }).filter((q) => q.pole === '1').length;
        return risposta(`${pil} nel ${anni.da}: ${pos}° nel mondiale con ${cl[pos - 1][1]} punti, ${pl(g.filter((r) => r.pos === '1').length, 'vittoria', 'vittorie')}, ${pl(g.filter((r) => r.pos && +r.pos <= 3).length, 'podio', 'podi')} e ${pl(npole, 'pole', 'pole')} in ${g.length} gare, su ${g.find((r) => r.costruttore)?.costruttore || '—'}.${nota}`, { azioni });
      }
      const pezzi = [];
      const tipoTxt = sessione === 'SPR' ? 'sprint' : sessione === 'tutte' ? 'gare e sprint' : 'gare';
      if (qVittorie || (!qPodi && !qPunti && !qGare && !qRitiri)) pezzi.push(pl(vinte.length, 'vittoria', 'vittorie'));
      if (qPodi || (!qVittorie && !qPunti && !qGare && !qRitiri)) pezzi.push(pl(rr.filter((r) => r.pos && +r.pos <= 3).length, 'podio', 'podi'));
      if (qPunti || (!qVittorie && !qPodi && !qGare && !qRitiri)) pezzi.push(`${nPunti(filtra({ anni, gp, pilota: pil }))} punti (gare e sprint)`);
      if (!qVittorie && !qPodi && !qPunti && !qGare && !qRitiri) pezzi.push(pl(filtraQ({ anni, gp, pilota: pil }).filter((q) => q.pole === '1').length, 'pole', 'pole'));
      if (qGare || (!qVittorie && !qPodi && !qPunti && !qRitiri)) pezzi.push(`${rr.length} ${tipoTxt} disputate`);
      if (qRitiri) pezzi.push(`${rr.filter((r) => r.stato !== 'classificato').length} ritiri o mancati arrivi`);
      const dove = gp ? ` in ${rr[0] ? bello(rr[0].nome_gp) : 'quel Gran Premio'}` : '';
      return risposta(`${pil}${dove} ${periodo(anni)}: ${pezzi.join(', ')}${qVittorie || qPodi ? ` (${tipoTxt})` : ''}.${nota}`, {
        tabella: !anni && !gp && stagioni.length > 1 && !qQuanti ? null : null, azioni,
      });
    }

    // nessun pilota né marca: vittorie di una nazione
    if (nazione) {
      const v = filtra({ anni, sessione, gp, nazione }).filter((r) => r.pos === '1');
      const p = d3.rollups(v, (x) => x.length, (r) => r.pilota).sort((a, b) => b[1] - a[1]);
      return risposta(`Piloti ${nazione} ${periodo(anni)}: ${pl(v.length, 'vittoria', 'vittorie')}.`, { tabella: p.length ? { colonne: ['Pilota', 'Vittorie'], righe: p.slice(0, 10) } : null });
    }

    return null;
  }

  // ---- interfaccia: barra in cima, risposte nella scheda "Chiedi" ----
  const ESEMPI = ['Chi ha vinto il Mugello 2014?', 'Quante pole ha Marquez?', 'Quante vittorie ha Rossi?', 'Griglia di Misano 2023', 'Campione 2006',
    'Bagnaia contro Martin', 'Chi ha più giri veloci?', 'Classifica costruttori 2024', 'Più vittorie con Ducati', 'Ultima vittoria di Lorenzo'];
  let ultimaDomanda = '';

  function uscita() { return document.querySelector('#tab-chiedi .mg-ask-out'); }

  function mostra(domanda) {
    const out = uscita();
    if (!out) return;
    out.replaceChildren();
    const d = dash.data('risultati'), dq = dash.data('qualifiche');
    if (d.status !== 'ok' || dq.status !== 'ok') { out.textContent = 'I dati si stanno ancora caricando, riprova tra un attimo.'; return; }
    if (!I) prepara(d.data, dq.data);
    let r = null;
    try { r = rispondi(domanda); } catch (e) { console.error(e); }
    const q = document.createElement('p'); q.className = 'mg-ask-q'; q.textContent = '“' + domanda + '”';
    const p = document.createElement('p'); p.className = 'mg-ask-txt';
    out.append(q, p);
    if (!r) { p.textContent = 'Non ho capito la domanda. Prova a riformularla, per esempio con uno degli esempi qui sotto.'; return; }
    p.textContent = r.testo;
    if (r.tabella && r.tabella.righe.length) {
      const w = document.createElement('div'); w.className = 'mg-tw'; w.style.maxHeight = '420px';
      const t = document.createElement('table'), th = t.createTHead().insertRow(), tb = t.createTBody();
      r.tabella.colonne.forEach((c, i) => { const x = document.createElement('th'); x.textContent = c; if (i && typeof r.tabella.righe[0][i] === 'number') x.className = 'mg-n'; th.append(x); });
      r.tabella.righe.forEach((riga) => { const tr = tb.insertRow(); riga.forEach((v, i) => { const td = tr.insertCell(); td.textContent = String(v); if (i && typeof v === 'number') td.className = 'mg-n'; }); });
      w.append(t); out.append(w);
    }
    if (r.azioni && r.azioni.length) {
      const a = document.createElement('div'); a.className = 'mg-ask-az';
      r.azioni.forEach(([etichetta, parametri]) => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'mg-chip'; b.textContent = etichetta;
        b.addEventListener('click', () => { dash.setParams(parametri); document.querySelectorAll('.mg-tabs').forEach((n) => n.scrollIntoView({ behavior: 'smooth' })); });
        a.append(b);
      });
      out.append(a);
    }
  }

  function chiedi(domanda) {
    ultimaDomanda = domanda;
    document.querySelectorAll('#mg-ask-in').forEach((i) => { i.value = domanda; });
    dash.setParams({ scheda: 'chiedi' });
    mostra(domanda);
  }

  function azzera() {
    ultimaDomanda = '';
    document.querySelectorAll('#mg-ask-in').forEach((i) => { i.value = ''; });
    const out = uscita(); if (out) out.replaceChildren();
  }

  window.mgChiedi = { rispondi: (q, righe, qual) => { if (!I && righe) prepara(righe, qual); return rispondi(q); } };

  document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('mg-search');
    if (!form) return;
    form.addEventListener('submit', (ev) => { ev.preventDefault(); const v = form.querySelector('input').value.trim(); if (v) chiedi(v); });
    document.querySelectorAll('#tab-chiedi .mg-ask-esempi').forEach((c) => ESEMPI.forEach((e) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'mg-chip'; b.textContent = e;
      b.addEventListener('click', () => chiedi(e)); c.append(b);
    }));
    // aprendo la scheda Ricerca il cursore va nel campo
    document.querySelectorAll('.mg-tab[data-tab="chiedi"]').forEach((t) => t.addEventListener('click', () => setTimeout(() => form.querySelector('input').focus({ preventScroll: true }), 0)));
    // lasciando la scheda Ricerca la domanda si azzera
    dash.onData(() => {
      const s = dash.params().scheda;
      if (s !== 'chiedi' && (ultimaDomanda || form.querySelector('input').value)) azzera();
      if (s === 'chiedi' && ultimaDomanda && uscita() && !uscita().childNodes.length) mostra(ultimaDomanda);
    });
  });
})();
