/*
 * Motore minimo per la pagina statica: riproduce le funzioni usate dalla dashboard
 * (dati, calcoli, disegni e filtri) senza dipendere da Claude.
 * I filtri restano nell'indirizzo della pagina (#da=2010&a=2020&tipo=RAC&pilota=...),
 * così un link copiato apre la stessa vista.
 */
(function () {
  const sorgenti = {};          // id -> {status, data}
  const calcoli = [];           // in ordine di dichiarazione
  const disegni = new Map();    // nome -> fn
  const ascoltatori = [];       // funzioni onData
  let predefiniti = {};
  let parametri = {};

  function leggiHash() {
    const p = new URLSearchParams(location.hash.slice(1));
    const out = { ...predefiniti };
    for (const [k, v] of p) out[k] = /^\d+$/.test(v) ? Number(v) : v;
    return out;
  }
  function scriviHash() {
    const p = new URLSearchParams();
    Object.entries(parametri).forEach(([k, v]) => {
      if (v !== null && v !== undefined && v !== '' && v !== predefiniti[k]) p.set(k, v);
    });
    const h = p.toString();
    history.replaceState(null, '', h ? '#' + h : location.pathname + location.search);
  }

  function ricalcola() {
    calcoli.forEach(({ id, inputs, fn }) => {
      const ins = inputs.map((i) => sorgenti[i] || { status: 'loading', data: [] });
      const blocco = ins.find((x) => x.status !== 'ok');
      if (blocco) { sorgenti[id] = { status: blocco.status, data: null }; return; }
      try { sorgenti[id] = { status: 'ok', data: fn(...ins.map((x) => x.data)) }; }
      catch (e) { console.error(id, e); sorgenti[id] = { status: 'error', data: null, message: String(e) }; }
    });
  }

  function ridisegna(solo) {
    for (const [nome, fn] of disegni) {
      if (solo && solo !== nome) continue;
      document.querySelectorAll(`[data-draw="${nome}"]`).forEach((el) => {
        try { fn(el); } catch (e) { console.error(nome, e); }
      });
    }
  }

  function aggiorna() { ricalcola(); ascoltatori.forEach((f) => { try { f(); } catch (e) { console.error(e); } }); ridisegna(); }

  window.dash = {
    colors: ['#ef0000', '#2d6ff0', '#ffb000', '#3ccf6e', '#9b5cf6', '#22b8e6', '#ff7a1a', '#c3cad0'],
    data: (id) => sorgenti[id] || { status: 'loading', data: [] },
    calc: (id, def) => { calcoli.push({ id, inputs: def.inputs, fn: def.fn }); },
    draw: (nome, fn) => {
      if (fn === undefined) return ridisegna(nome);
      disegni.set(nome, typeof fn === 'function' ? fn : (el) => (fn.update || fn.mount)(el));
    },
    onData: (fn) => { ascoltatori.push(fn); fn(); },
    params: () => ({ ...parametri }),
    setParams: (o) => { parametri = { ...parametri, ...o }; scriviHash(); aggiorna(); },
    resetParams: () => { parametri = { ...predefiniti }; scriviHash(); aggiorna(); },
    setLink: () => {},
    _avvia: async ({ params, datasets }) => {
      predefiniti = params; parametri = leggiHash();
      Object.keys(datasets).forEach((id) => (sorgenti[id] = { status: 'loading', data: [] }));
      aggiorna();
      await Promise.all(Object.entries(datasets).map(async ([id, url]) => {
        try {
          const righe = await d3.csv(url);
          sorgenti[id] = { status: 'ok', data: righe, columns: righe.columns };
        } catch (e) {
          console.error(id, e); sorgenti[id] = { status: 'error', data: [], message: String(e) };
        }
      }));
      aggiorna();
      window.addEventListener('hashchange', () => { parametri = leggiHash(); aggiorna(); });
      let t;
      window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(ridisegna, 150); });
    },
  };
})();
