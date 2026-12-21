# Motomondiale in numeri

Risultati, tempi e statistiche sempre aggiornate sulla MotoGP: vittorie, podi, campioni, pole, giri veloci, turni di prova, passo gara e gomme di tutte le gare e sprint dal 2002.

Cinque schede:

- **Mondiale**: classifica piloti, costruttori e team della stagione (di partenza l'ultima) e la corsa al titolo GP dopo GP
- **Gran Premio**: ordine d'arrivo completo di ogni gara e sprint, con podio, tempi, distacchi, miglior giro di ogni pilota, pole, giro veloce, griglia di partenza, mescole delle gomme in gara (dal 2018) e classifiche dei turni di prova (libere, practice, qualifiche, warm up) con il passo gara: media dei 5 giri più veloci con gomma posteriore usata, cioè con almeno 5 giri (dal 2018)
- **Albo d'oro**: campioni, vittorie per costruttore e piloti più vincenti
- **Pilota**: carriera stagione per stagione
- **Varie**: record, vittorie per nazione e vincitori diversi per stagione

Nella scheda **Ricerca** c'è il box delle domande: risponde in italiano a domande sui dati raccolti ("chi ha vinto il Mugello 2014?", "quante pole ha Marquez?", "griglia di Misano 2023", "Bagnaia contro Martin", "classifica costruttori 2024"…). Cambiando scheda la ricerca si azzera. Ogni tabella ha i pulsanti Copia (tabella formattata da incollare in email o documenti), Condividi (immagine della tabella), Scarica CSV e Scarica PDF (il PDF è creato nel browser con jsPDF e jspdf-autotable, licenza MIT). Funziona tutto nella pagina (`js/chiedi.js`), senza servizi esterni.

Scheda e filtri restano nell'indirizzo, quindi un link copiato apre la stessa vista.

## Dati

`data/passo_motogp.csv` contiene il passo gara di ogni pilota in ogni turno di prova dal 2018. `data/prove_motogp.csv` contiene la classifica di ogni turno di prova (libere, practice, qualifiche, warm up) per miglior tempo. `data/qualifiche_motogp.csv` contiene la griglia di partenza dopo le qualifiche di ogni GP (la posizione 1 è la pole). `data/risultati_motogp.csv` contiene un pilota per riga per ogni gara e sprint, ricavato dalle classifiche in PDF pubblicate su motogp.com. Per 8 gare senza classifica in PDF (Rio e Pacific 2002, Mugello, Rio e Pacific 2003, Rio 2004, Laguna Seca 2008, Mugello 2014) l'ordine dei primi 15 è ricostruito dalla classifica mondiale di fine stagione (colonna `fonte`).

## Struttura

- `index.html`: la pagina
- `js/dash.js`: piccolo motore per dati, calcoli, grafici e filtri
- `js/chiedi.js`: risposte alle domande dei visitatori
- `js/d3.min.js`: [D3](https://d3js.org) v7 (licenza ISC)
- `fonts/`: [Archivo](https://github.com/Omnibus-Type/Archivo) (licenza SIL OFL 1.1)
- `img/circuiti/`: foto e tracciati dei circuiti da [Wikimedia Commons](https://commons.wikimedia.org), con licenze libere; autori e licenze in `data/circuiti.json` e in info.html

Pagina non ufficiale, non collegata a MotoGP™ né a Dorna Sports.

Note legali, fonti, privacy e licenze: [info.html](https://lb9104.github.io/motogp-in-numeri/info.html).

Si può installare come app (PWA) su Android, iPhone e computer: `manifest.webmanifest` e `sw.js` (funzionamento offline).
