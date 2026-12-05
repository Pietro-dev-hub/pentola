/* Pentola: testi del pulsante "i". Ogni schermata ha il suo. I numeri arrivano dal motore, cosi' il testo non puo' diventare diverso dalle regole vere. */
(function (w) {
  'use strict';
  var P = w.P = w.P || {};
  var E = w.PentolaEngine;
  function fmt(n) { return String(n).replace('.', ','); }

  var AVVISO = { h: 'Salute e allergie', p: [
    'Pentola non è un dispositivo medico e non sostituisce il parere di un medico o di un dietista.',
    'Se hai un\'allergia grave, leggi sempre l\'etichetta dei prodotti confezionati. L\'app esclude gli ingredienti che indichi, ma non può sapere se un prodotto contiene tracce di un allergene.'
  ] };

  P.INFO = function (key) {
    var S = E.SOGLIE, D = E.data();
    var nRec = D.rec.length, nIng = D.ingList.length;
    var T = {};

    T.home = { titolo: 'Come funziona', blocchi: [
      { p: ['Scegli il pasto: colazione, pranzo o cena. Ogni pasto ha le sue ricette.', 'Poi scegli da dove partire. In questa versione parti da quello che hai in frigo.'] },
      { h: 'Il tuo profilo', p: ['Allergie, dieta e ingredienti che escludi si impostano in Impostazioni (icona con i cursori, in alto). Valgono per tutte le ricette. Nella riga Profilo vedi cosa è attivo.'] },
      { h: 'Cosa trovi', p: [nRec + ' ricette e ' + nIng + ' ingredienti, tutti in italiano. Tutto resta sul tuo dispositivo: non serve un account e, dopo la prima apertura, funziona anche senza internet.'] },
      AVVISO
    ] };

    T.strada = { titolo: 'Da dove parti?', blocchi: [
      { h: 'Cosa ho in frigo', p: ['Scrivi gli ingredienti che hai. Ti mostro le ricette che puoi fare subito e quelle a cui mancano da 1 a 3 ingredienti.'] },
      { h: 'Dammi idee', p: ['Non è ancora disponibile. Arriva nella prossima versione, con lista della spesa, costo indicativo e calorie.'] }
    ] };

    T.frigo = { titolo: 'Cosa hai in frigo', blocchi: [
      { h: 'Aggiungere ingredienti', ul: [
        'Scrivi il nome e tocca il suggerimento. Va bene anche il plurale o un altro nome comune (zucchina, zucchine).',
        'Puoi scrivere più ingredienti insieme, separati da una virgola: uova, zucchine, ricotta. Poi premi Invio o Aggiungi.',
        '«Scegli da una lista» mostra gli ingredienti per categoria.'
      ] },
      { h: 'La stella', p: ['Tocca la stella accanto a un ingrediente che va consumato presto. Le ricette che lo usano vengono mostrate per prime.'] },
      { h: 'Cosa considero già in casa', p: ['Sale, pepe, acqua, olio extravergine e aceto di vino non devono stare nel frigo: li considero sempre disponibili. Puoi cambiare questa lista in Impostazioni, nella sezione Dispensa.'] },
      { h: 'Ingredienti esclusi', p: ['Gli ingredienti che hai escluso nelle impostazioni non compaiono nei suggerimenti.'] },
      { h: 'Salvataggio', p: ['L\'elenco resta salvato sul dispositivo, così non lo riscrivi ogni volta. «Svuota» lo cancella.'] }
    ] };

    T.risultati = { titolo: 'Come leggere i risultati', blocchi: [
      { h: 'Puoi cucinare subito', p: ['Hai tutti gli ingredienti principali. Sale, pepe, acqua, olio e aceto non contano. Quando serve uso una sostituzione con quello che hai: per esempio ceci secchi al posto dei ceci in scatola (con la quantità adattata) o pasta senza glutine se escludi il glutine.'] },
      { h: 'Ti manca poco', p: ['Mancano da 1 a 3 ingredienti, scritti sulla scheda. Per comparire qui devi avere già almeno il 40% del peso degli ingredienti principali, e gli ingredienti che hai devono essere più di quelli che mancano. Gli ingredienti facoltativi non contano come mancanti.'] },
      { h: 'Come sono ordinate', ul: [
        'Prima le ricette che usano ingredienti con la stella.',
        'Poi le Equilibrate, quelle con meno sostituzioni, quelle che usano più cose del tuo frigo e le più veloci.',
        'In «Ti manca poco» vengono prima le ricette a cui manca meno.'
      ] },
      { h: 'Equilibrata o Golosa', p: ['L\'etichetta si calcola sui valori di una porzione. Una ricetta è Golosa se supera almeno una di queste soglie, altrimenti è Equilibrata:'],
        ul: [
          'grassi saturi: ' + S.satG + ' g o più',
          'zuccheri aggiunti: ' + S.aggG + ' g o più (zucchero, miele, marmellata, cioccolato, biscotti, cereali da colazione, muesli, granola, ketchup)',
          'sale: ' + fmt(S.saleG.toFixed(1)) + ' g o più',
          'carne lavorata (salumi, wurstel, salsiccia): ' + S.lavG + ' g o più',
          'cibo fritto',
          'calorie sopra ' + S.kcal['1'] + ' per primi, secondi e piatti unici, sopra ' + S.kcal.a + ' per antipasti, contorni e dolci, sopra ' + S.kcal.b + ' per le colazioni'
        ] },
      { p: ['Le soglie si ispirano ai limiti dell\'Organizzazione Mondiale della Sanità: zuccheri e grassi saturi sotto il 10% delle calorie del giorno, sale sotto i 5 g al giorno. Una ricetta Golosa non è vietata: conviene mangiarla meno spesso o in porzioni più piccole.'] },
      { h: 'Sotto l\'etichetta', p: ['Per le Equilibrate vedi i punti di forza (per esempio ricca di fibre da ' + S.fibraBassa + ' g in su, tante verdure, con legumi) e, se serve, un consiglio (per esempio poche verdure: aggiungi un contorno). Per le Golose vedi il motivo.'] },
      { h: 'Filtri', ul: [
        'Tempo: mostra solo le ricette pronte entro 15 o 30 minuti.',
        'Calorie massime: tiene le ricette sotto quel valore per porzione.',
        'Anche golose: di base vedi solo ricette Equilibrate. Attiva l\'interruttore per vedere anche le altre.',
        'Vegetariano, Vegano, Senza glutine, Senza lattosio: valgono solo per questa ricerca e si sommano alle tue impostazioni. Senza lattosio segue la tua scelta sui formaggi stagionati e sul burro.'
      ] },
      { h: 'Ricette nascoste', p: ['Se una ricetta contiene un ingrediente che hai escluso e non ha alternative, non la vedi. In fondo alla pagina trovi quante ricette sono nascoste per questo motivo.'] },
      { h: 'Valori stimati', p: ['Calorie e nutrienti sono stime. Servono a confrontare le ricette, non a seguire una dieta.'] },
      AVVISO
    ] };

    T.ricetta = { titolo: 'Come leggere la ricetta', blocchi: [
      { h: 'Porzioni', p: ['Cambia il numero di porzioni e le quantità si adattano. I valori nutrizionali restano riferiti a una porzione.'] },
      { h: 'Valori nutrizionali', p: ['Sono stime: sommo gli ingredienti della ricetta, usando valori medi per 100 g. Possono differire dal prodotto che usi e da come cucini. Se un piatto salato non indica il sale, calcolo ' + S_autoSale() + ' g di sale a porzione. Gli ingredienti facoltativi non sono inclusi nei valori.'] },
      { h: 'Stato degli ingredienti', ul: [
        'In frigo: lo hai tra gli ingredienti inseriti.',
        'In dispensa: lo consideri sempre disponibile (Impostazioni, Dispensa).',
        'Da comprare: ti manca.',
        'Facoltativo: puoi aggiungerlo se ti va. Non è contato nei valori.'
      ] },
      { h: 'Al posto di', p: ['Quando uso un ingrediente diverso da quello originale lo scrivo sotto il nome, con il motivo: ce l\'hai in frigo oppure rispetta le tue esclusioni.'] },
      { h: 'Allergeni', p: ['Sotto il titolo vedi gli allergeni presenti negli ingredienti della ricetta, tra i 14 indicati dalla normativa europea.'] },
      AVVISO
    ] };

    T.cucina = { titolo: 'Modalità cucina', blocchi: [
      { h: 'Passi', p: ['Usa Avanti e Indietro per cambiare passo. Funzionano anche le frecce della tastiera.'] },
      { h: 'Timer', p: ['Quando un passo indica un tempo trovi il pulsante Timer. Puoi avviare più timer insieme. Alla fine senti un suono e, se il telefono lo consente, una vibrazione.',
        'Tieni aperta questa pagina: se chiudi l\'app o blocchi lo schermo, il timer può non suonare.'] },
      { h: 'Schermo acceso', p: ['Se il telefono o il browser lo consente, Pentola tiene lo schermo acceso mentre cucini.'] },
      { h: 'Ingredienti', p: ['Il pulsante Ingredienti mostra le quantità senza uscire dalla modalità cucina.'] },
      { h: 'Uscire', p: ['Se esci dalla modalità cucina i timer si fermano.'] }
    ] };

    T.impostazioni = { titolo: 'Impostazioni', blocchi: [
      { h: 'Come funzionano le esclusioni', p: ['Tutto quello che escludi vale per ogni ricerca. Se una ricetta usa un ingrediente escluso e c\'è un\'alternativa sensata (per esempio pasta senza glutine), la propongo con la sostituzione. Se non c\'è, la nascondo.'] },
      { h: 'Allergie', p: ['Escludono ogni ingrediente che contiene quell\'allergene, tra i 14 della normativa europea.'] },
      { h: 'Dieta', ul: [
        'Vegetariana: niente carne e niente pesce.',
        'Pescetariana: niente carne.',
        'Vegana: niente carne, pesce, uova, latte e derivati, miele.',
        '«Senza maiale» esclude carne di maiale, salumi e insaccati di maiale.'
      ] },
      { h: 'Intolleranza al lattosio', p: ['Esclude latte, panna, yogurt e formaggi freschi, e accetta i prodotti senza lattosio. I formaggi stagionati (parmigiano, grana, pecorino) e il burro ne contengono pochissimo: se la tua intolleranza lo permette, lascia attiva la voce che li consente. Se non sei sicuro, chiedi al tuo medico.'] },
      { h: 'Categorie e ingredienti', p: ['Puoi escludere intere categorie (per esempio funghi, pomodoro, pesce) e singoli ingredienti che non ti piacciono.'] },
      { h: 'Dispensa', p: ['Sono gli ingredienti che hai sempre in casa e che non servono nel frigo. Di base: sale, pepe, acqua, olio extravergine, aceto di vino.'] },
      { h: 'Backup', p: ['Esporta crea un file con impostazioni e frigo. Importa lo rimette su un altro dispositivo. I dati non vanno su nessun server.'] },
      { h: 'Cancella tutto', p: ['Riporta l\'app come appena installata. Non si può annullare: se ti serve, esporta prima un backup.'] },
      AVVISO,
      { h: 'Sui valori', p: ['I valori nutrizionali sono stime fatte a partire da valori medi tipici degli alimenti. I prezzi, quando arriveranno, saranno indicativi e modificabili.'] }
    ] };

    T.ob1 = { titolo: 'Benvenuto', blocchi: [
      { p: ['In pochi passaggi imposti persone, allergie e preferenze. Le puoi cambiare quando vuoi in Impostazioni.', 'Puoi anche saltare tutto e usare l\'app subito: in quel caso non escludo nessun ingrediente.'] },
      AVVISO
    ] };
    T.ob2 = { titolo: 'Persone', blocchi: [{ p: ['Il numero di porzioni che propongo di base nelle ricette. Lo cambi in ogni ricetta, quando vuoi.'] }] };
    T.ob3 = { titolo: 'Allergie', blocchi: [
      { p: ['Segna gli allergeni da evitare. Le ricette che li contengono non compaiono, oppure compaiono con una sostituzione (per esempio pasta senza glutine).'] }, AVVISO ] };
    T.ob4 = { titolo: 'Dieta e lattosio', blocchi: [
      { p: ['La dieta esclude gruppi di alimenti: vegetariana senza carne e pesce, pescetariana senza carne, vegana senza alimenti animali.',
        'Per il lattosio, i formaggi stagionati e il burro ne contengono pochissimo. Se tolleri piccole quantità, lascia attiva la voce che li consente.'] } ] };
    T.ob5 = { titolo: 'Cosa non vuoi mangiare', blocchi: [
      { p: ['Puoi escludere intere categorie o singoli ingredienti che non ti piacciono o che non puoi mangiare. Non è obbligatorio.'] } ] };
    T.ob6 = { titolo: 'Dispensa e aspetto', blocchi: [
      { p: ['La dispensa contiene gli ingredienti che hai sempre in casa: non devi scriverli nel frigo.', 'Il tema decide i colori: automatico segue il telefono.'] } ] };

    return T[key] || { titolo: 'Informazioni', blocchi: [] };
  };
  function S_autoSale() { return fmt(E.AUTO_SALE_G); }

  /* Costruisce il contenuto del foglio "i" */
  P.infoBody = function (key) {
    var h = P.h, inf = P.INFO(key), wrap = h('div');
    inf.blocchi.forEach(function (b) {
      if (b.h) wrap.appendChild(h('h3', b.h));
      (b.p || []).forEach(function (t) { wrap.appendChild(h('p', t)); });
      if (b.ul) wrap.appendChild(h('ul', b.ul.map(function (t) { return h('li', t); })));
    });
    return { title: inf.titolo, body: wrap };
  };
})(window);
