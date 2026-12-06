/* Pentola: motore di calcolo (ricerca, esclusioni, abbinamento al frigo, valori nutrizionali, etichette).
   Funziona sia nel browser sia in Node, cosi' i test usano lo stesso codice del sito. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PentolaEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var E = {};
  var D = null;

  E.norm = function (s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[’'`´]/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  };
  var norm = E.norm;

  /* ---------- soglie per l'etichetta (documentate nella schermata "i") ---------- */
  E.SOGLIE = {
    satG: 7,        /* grassi saturi per porzione (g): un terzo del limite OMS giornaliero (10% di 2000 kcal = 22 g) */
    aggG: 12,       /* zuccheri aggiunti per porzione (g): circa un quarto dei 50 g giornalieri OMS */
    saleG: 3.0,     /* sale per porzione (g): oltre il 60% dei 5 g giornalieri OMS */
    lavG: 30,       /* carne lavorata per porzione (g) */
    kcal: { '1': 800, '2': 800, 'u': 800, 'a': 450, 'v': 450, 'b': 550, 'd': 450 },
    fibraBassa: 4,  /* fibre per porzione sotto cui consigliamo di aggiungere verdura o legumi */
    verduraPoca: 100,
    leggera: 220    /* sotto queste kcal un piatto principale e' molto leggero */
  };
  E.AUTO_SALE_G = 1; /* sale aggiunto a porzione nelle ricette salate che non lo indicano */

  /* ---------- caricamento dati ---------- */
  E.load = function (data) {
    D = { raw: data, reparti: data.reparti || [], ing: {}, ingList: [], rec: [], recById: {}, flex: data.flex, staples: data.staples, equiv: {}, keys: [], tagIndex: {} };
    data.ing.forEach(function (a) {
      var o = { id: a[0], nome: a[1], sin: a[2], gruppo: a[3], kcal: a[4], P: a[5], C: a[6], Z: a[7], G: a[8], S: a[9], F: a[10], Sa: a[11],
        prezzo: a[12], conf: a[13], pezzo: a[14], allerg: a[15], flags: a[16], tags: a[17], rep: a[18] || 'd', vend: a[19] || 'c', ssn: a[20] == null ? 4095 : a[20] };
      o.fl = {}; o.flags.forEach(function (f) { o.fl[f] = 1; });
      o.al = {}; o.allerg.forEach(function (f) { o.al[f] = 1; });
      D.ing[o.id] = o; D.ingList.push(o);
      var names = [o.nome].concat(o.sin);
      names.forEach(function (n, i) { D.keys.push({ key: norm(n), ing: o, base: i === 0 ? 0 : 1 }); });
      o.tags.forEach(function (t) { (D.tagIndex[t] = D.tagIndex[t] || []).push(o.id); });
    });
    data.equiv.forEach(function (grp) {
      grp.forEach(function (a) {
        D.equiv[a[0]] = D.equiv[a[0]] || [];
        grp.forEach(function (b) { if (b[0] !== a[0]) D.equiv[a[0]].push({ id: b[0], f: b[1] / a[1] }); });
      });
    });
    data.rec.forEach(function (r) {
      var o = { id: r.i, nome: r.n, pasti: r.p, portata: r.t, min: r.m, diff: r.d, porz: r.s, passi: r.x, flags: r.f,
        items: r.g.map(function (g) { return { id: g[0], g: g[1], opt: !!g[2], flex: g[3] || null }; }) };
      o.fl = {}; o.flags.forEach(function (f) { o.fl[f] = 1; });
      D.rec.push(o); D.recById[o.id] = o;
    });
    return D;
  };
  E.data = function () { return D; };
  E.ing = function (id) { return D.ing[id]; };

  /* ---------- impostazioni e utente ---------- */
  E.defaults = function () {
    return { persone: 2, allerg: [], dieta: 'onnivora', senzaMaiale: false, intollLattosio: false, lattosioBasso: true,
      gruppiEsclusi: [], ingEsclusi: [], tagEsclusi: [], dispensa: D ? D.staples.slice() : [], tema: 'auto', onboarded: false };
  };
  E.userFrom = function (s) {
    var u = { allerg: {}, dieta: s.dieta || 'onnivora', senzaMaiale: !!s.senzaMaiale, intoll: !!s.intollLattosio, basso: s.lattosioBasso !== false,
      exGroups: {}, exIng: {}, exTags: {} };
    (s.allerg || []).forEach(function (a) { u.allerg[a] = 1; });
    (s.gruppiEsclusi || []).forEach(function (a) { u.exGroups[a] = 1; });
    (s.ingEsclusi || []).forEach(function (a) { u.exIng[a] = 1; });
    (s.tagEsclusi || []).forEach(function (a) { u.exTags[a] = 1; });
    return u;
  };
  E.noUser = { allerg: {}, dieta: 'onnivora', senzaMaiale: false, intoll: false, basso: true, exGroups: {}, exIng: {}, exTags: {} };

  /* Motivo per cui un ingrediente e' escluso dall'utente, oppure null. */
  E.excludeReason = function (ing, u) {
    var k;
    for (k in u.allerg) if (ing.al[k]) return 'allergia: ' + k;
    var d = u.dieta;
    if (d === 'vegetariana' || d === 'pescetariana' || d === 'vegana') {
      if (ing.fl.carne) return 'dieta ' + d;
      if (d !== 'pescetariana' && ing.fl.pesce) return 'dieta ' + d;
    }
    if (d === 'vegana') { if (ing.fl.uova || ing.al.uova || ing.al.latte || ing.fl.latte || ing.fl.miele) return 'dieta vegana'; }
    if (u.senzaMaiale && ing.fl.maiale) return 'senza maiale';
    if (u.intoll && ing.fl.lattosio && !ing.fl.delatt && !(u.basso && ing.fl.basso)) return 'intolleranza al lattosio';
    if (u.exIng[ing.id]) return 'ingrediente escluso';
    if (u.exGroups[ing.gruppo]) return 'gruppo escluso';
    for (k in u.exTags) if (ing.tags.indexOf(k) >= 0) return 'categoria esclusa';
    return null;
  };

  /* ---------- ricerca ingredienti ---------- */
  function stem(w) { return w.length > 4 ? w.replace(/[aeiou]+$/, '') : w; }
  E.search = function (q, limit) {
    var nq = norm(q); if (!nq) return [];
    var sq = stem(nq), best = {};
    D.keys.forEach(function (e) {
      var s = 0, k = e.key;
      if (k === nq) s = 100;
      else if (k.indexOf(nq) === 0) s = 80;
      else if (k.split(' ').some(function (w) { return w.indexOf(nq) === 0; })) s = 60;
      else if (nq.indexOf(' ') > 0 && nq.split(' ').every(function (t) { return k.indexOf(t) >= 0; })) s = 45;
      else if (sq.length >= 4 && k.indexOf(sq) >= 0) s = 30;
      if (!s) return;
      s -= e.base * 4 + k.length * 0.05;
      if (!best[e.ing.id] || best[e.ing.id].s < s) best[e.ing.id] = { s: s, ing: e.ing, via: e.base ? e.key : null };
    });
    return Object.keys(best).map(function (k) { return best[k]; }).sort(function (a, b) { return b.s - a.s || a.ing.nome.localeCompare(b.ing.nome); })
      .slice(0, limit || 8);
  };
  /* Legge un testo libero ("uova, 2 zucchine, latte") e restituisce ingredienti riconosciuti e parole non capite. */
  E.parseList = function (text) {
    var found = [], miss = [];
    String(text || '').split(/[,;\n+]+/).forEach(function (tok) {
      var t = tok.trim(); if (!t) return;
      t = t.replace(/^\d+([.,]\d+)?\s*(kg|g|gr|grammi|ml|l|lt|pz|pezzi|pezzo|x)?\s+/i, '').replace(/^(di|d')\s*/i, '').trim();
      var r = E.search(t, 1);
      if (r.length && r[0].s >= 45) { if (found.indexOf(r[0].ing.id) < 0) found.push(r[0].ing.id); }
      else if (t) miss.push(t);
    });
    return { ids: found, nonCapiti: miss };
  };

  /* ---------- valori nutrizionali ---------- */
  function emptyN() { return { kcal: 0, P: 0, C: 0, Z: 0, G: 0, S: 0, F: 0, Sa: 0, agg: 0, lav: 0, veg: 0, frutta: 0, massa: 0 }; }
  /* Valori PER PORZIONE. items = [{id,g,opt}], porz = numero di porzioni a cui si riferiscono le quantita'. */
  E.nutr = function (items, porz, recipe) {
    var t = emptyN(), hasSale = false;
    items.forEach(function (it) {
      if (it.opt) return;
      var ing = D.ing[it.id], f = it.g / 100;
      t.kcal += ing.kcal * f; t.P += ing.P * f; t.C += ing.C * f; t.Z += ing.Z * f; t.G += ing.G * f; t.S += ing.S * f; t.F += ing.F * f; t.Sa += ing.Sa * f;
      if (ing.fl.agg) t.agg += ing.Z * f;
      if (ing.fl.lavorata) t.lav += it.g;
      if (ing.gruppo === 'verdura') t.veg += it.g;
      if (ing.gruppo === 'frutta') t.frutta += it.g;
      if (it.id === 'sale') hasSale = true;
      t.massa += it.g;
    });
    var salato = recipe && 'a12vu'.indexOf(recipe.portata) >= 0 && !recipe.fl.nosale;
    if (salato && !hasSale) { t.Sa += E.AUTO_SALE_G * porz; }
    var out = {}; for (var k in t) out[k] = t[k] / porz;
    out.autoSale = salato && !hasSale;
    return out;
  };

  /* ---------- etichetta Equilibrata / Golosa ---------- */
  E.label = function (n, recipe, used) {
    var S = E.SOGLIE, motivi = [], note = [], pos = [];
    if (n.S >= S.satG) motivi.push('Grassi saturi alti: ' + Math.round(n.S) + ' g a porzione');
    if (n.agg >= S.aggG) motivi.push('Zuccheri aggiunti: ' + Math.round(n.agg) + ' g a porzione');
    if (n.Sa >= S.saleG) motivi.push('Sale alto: ' + n.Sa.toFixed(1).replace('.', ',') + ' g a porzione');
    if (recipe.fl.fritto) motivi.push('Cibo fritto');
    if (n.lav >= S.lavG) motivi.push('Contiene carne lavorata (' + Math.round(n.lav) + ' g a porzione)');
    var kmax = S.kcal[recipe.portata] || 800;
    if (n.kcal > kmax) motivi.push('Molto calorica: ' + Math.round(n.kcal) + ' kcal a porzione');
    var tipo = motivi.length ? 'G' : 'E';
    if (tipo === 'E') {
      var principale = 'a12vu'.indexOf(recipe.portata) >= 0;
      var haLegumi = (used || recipe.items).some(function (it) { var g = D.ing[it.id]; return !it.opt && g.gruppo === 'legumi'; });
      var haPesce = (used || recipe.items).some(function (it) { var g = D.ing[it.id]; return !it.opt && g.gruppo === 'pesce'; });
      if (n.F >= 6) pos.push('Ricca di fibre');
      if (n.veg >= 200) pos.push('Tante verdure');
      if (haLegumi) pos.push('Con legumi');
      if (haPesce) pos.push('Con pesce');
      if (n.P >= 20 && principale) pos.push('Ricca di proteine');
      if (n.S <= 2.5 && pos.length < 2) pos.push('Pochi grassi saturi');
      if (n.frutta >= 100) pos.push('Con frutta');
      if (!pos.length) pos.push('Nessun valore fuori misura');
      if (principale && recipe.portata !== 'v' && recipe.portata !== 'a') {
        if (n.veg < S.verduraPoca && n.frutta < 1) note.push('Poche verdure: aggiungi un contorno di verdura.');
        else if (n.F < S.fibraBassa) note.push('Poche fibre: aggiungi legumi, verdura o pane integrale.');
        if (n.kcal < S.leggera && recipe.portata !== 'v') note.push('Piatto leggero: se hai fame aggiungi pane, cereali o legumi.');
      }
    }
    return { tipo: tipo, motivi: motivi, positivi: pos.slice(0, 3), note: note };
  };

  /* ---------- valutazione di una ricetta ---------- */
  function inFridge(id, fridge, staples) { return staples[id] || fridge.has[id]; }
  function pickAlt(item, u, fridge, staples) {
    var cls = item.flex && D.flex[item.flex]; if (!cls) return null;
    var fb = null;
    for (var i = 0; i < cls.length; i++) {
      var c = cls[i]; if (c === item.id) continue;
      if (E.excludeReason(D.ing[c], u)) continue;
      if (inFridge(c, fridge, staples)) return c;
      if (!fb) fb = c;
    }
    return fb;
  }
  E.fridgeOf = function (ids, star) {
    var f = { has: {}, star: {} };
    (ids || []).forEach(function (i) { f.has[i] = 1; });
    (star || []).forEach(function (i) { f.star[i] = 1; f.has[i] = 1; });
    return f;
  };
  E.stapleSet = function (arr) { var s = {}; (arr || D.staples).forEach(function (i) { s[i] = 1; }); return s; };

  E.evaluate = function (r, u, fridge, staples) {
    var ev = { r: r, hidden: false, why: [], used: [], subs: [], missing: [], have: [], dropped: [], cat: null, cover: 0, starUsed: 0, fridgeUsed: 0 };
    var coreMass = 0, matchMass = 0, coreN = 0, matchN = 0;
    for (var i = 0; i < r.items.length; i++) {
      var it = r.items[i], ing = D.ing[it.id], cur = { id: it.id, g: it.g, opt: it.opt, from: null };
      var why = E.excludeReason(ing, u);
      if (why) {
        if (it.opt) { ev.dropped.push(it.id); continue; }
        var alt = pickAlt(it, u, fridge, staples);
        if (!alt) { ev.hidden = true; ev.why.push({ id: it.id, why: why }); continue; }
        ev.subs.push({ from: it.id, to: alt, why: why });
        cur = { id: alt, g: it.g, opt: false, from: it.id };
      }
      var isStaple = !!staples[cur.id];
      if (isStaple) { ev.used.push(cur); continue; }
      if (!it.opt) { coreN++; coreMass += cur.g; }
      var okId = null, mult = 1;
      if (fridge.has[cur.id]) okId = cur.id;
      if (!okId && D.equiv[cur.id]) {
        var eq = D.equiv[cur.id];
        for (var j = 0; j < eq.length; j++) if (fridge.has[eq[j].id] && !E.excludeReason(D.ing[eq[j].id], u)) { okId = eq[j].id; mult = eq[j].f; break; }
      }
      if (!okId && it.flex && D.flex[it.flex]) {
        var cls = D.flex[it.flex];
        for (var k = 0; k < cls.length; k++) if (fridge.has[cls[k]] && !E.excludeReason(D.ing[cls[k]], u)) { okId = cls[k]; break; }
      }
      if (okId) {
        if (okId !== cur.id) { ev.subs.push({ from: cur.id, to: okId, why: 'frigo' }); cur = { id: okId, g: cur.g * mult, opt: it.opt, from: cur.id }; }
        ev.have.push(okId); ev.used.push(cur);
        if (!it.opt) { matchN++; matchMass += cur.g; }
        ev.fridgeUsed++;
        if (fridge.star[okId]) ev.starUsed++;
      } else if (it.opt) {
        ev.dropped.push(cur.id);
      } else {
        ev.missing.push(cur.id); ev.used.push(cur);
      }
    }
    if (ev.hidden) return ev;
    /* Se lo stesso ingrediente compare piu' volte (per esempio il broccolo al posto di due verdure diverse) lo unisco in una riga sola. */
    var merged = [], at = {};
    ev.used.forEach(function (u) {
      var k = u.id + (u.opt ? '?' : '');
      if (at[k] === undefined) { at[k] = merged.length; merged.push({ id: u.id, g: u.g, opt: u.opt, from: u.from, froms: u.from ? [u.from] : [] }); }
      else { var m0 = merged[at[k]]; m0.g += u.g; if (u.from && m0.froms.indexOf(u.from) < 0) { m0.froms.push(u.from); if (!m0.from) m0.from = u.from; } }
    });
    ev.used = merged;
    var uniq = function (a) { return a.filter(function (x, i) { return a.indexOf(x) === i; }); };
    ev.missing = uniq(ev.missing); ev.have = uniq(ev.have);
    ev.cover = coreMass ? matchMass / coreMass : 0;
    if (coreN === 0 || matchN === 0) return ev;
    var m = ev.missing.length;
    if (m === 0) ev.cat = 'subito';
    else if (m <= 3 && ev.cover >= 0.4 && matchN >= m) ev.cat = 'poco';
    return ev;
  };

  /* ---------- ricerca nel frigo ---------- */
  E.find = function (fridge, settings, filters) {
    filters = filters || {};
    var u = E.userFrom(settings), staples = E.stapleSet(settings.dispensa);
    var out = { subito: [], poco: [], nascoste: 0, golose: 0, esaminate: 0 };
    D.rec.forEach(function (r) {
      if (filters.pasto && r.pasti.indexOf(filters.pasto) < 0) return;
      if (filters.maxMin && r.min > filters.maxMin) return;
      out.esaminate++;
      var ev = E.evaluate(r, u, fridge, staples);
      if (ev.hidden) {
        var e0 = E.evaluate(r, E.noUser, fridge, staples);
        if (e0.cat) out.nascoste++;
        return;
      }
      if (!ev.cat) return;
      ev.n = E.nutr(ev.used, r.porz, r);
      ev.label = E.label(ev.n, r, ev.used);
      if (filters.kcalMax && ev.n.kcal > filters.kcalMax) return;
      if (filters.soloEquilibrate && ev.label.tipo === 'G') { out.golose++; return; }
      out[ev.cat].push(ev);
    });
    var byLabel = function (a, b) { return (a.label.tipo === 'E' ? 0 : 1) - (b.label.tipo === 'E' ? 0 : 1); };
    out.subito.sort(function (a, b) {
      return b.starUsed - a.starUsed || byLabel(a, b) || a.subs.length - b.subs.length || b.fridgeUsed - a.fridgeUsed || a.r.min - b.r.min || a.r.nome.localeCompare(b.r.nome);
    });
    out.poco.sort(function (a, b) {
      return a.missing.length - b.missing.length || b.starUsed - a.starUsed || byLabel(a, b) || b.cover - a.cover || a.r.min - b.r.min || a.r.nome.localeCompare(b.r.nome);
    });
    return out;
  };

  /* ---------- quantita' per un numero di porzioni diverso ---------- */
  E.scaleUsed = function (used, from, to) {
    var f = to / from; return used.map(function (u) { return { id: u.id, g: u.g * f, opt: u.opt, from: u.from, froms: u.froms }; });
  };


  /* =====================================================================
     TAPPA 2: prezzi, costi, lista della spesa, stagioni, idee e menu
     ===================================================================== */
  E.MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  E.LIVELLI = { discount: 0.85, standard: 1, alto: 1.25 };
  E.PASTI_MENU = ['C', 'P', 'D'];

  /* Contesto dei prezzi: prezzi scritti dall'utente (euro al kg o al litro) e livello generale. */
  E.ctx = function (prezzi, livello) { return { prezzi: prezzi || {}, mult: E.LIVELLI[livello] || 1 }; };
  E.price = function (id, ctx) {
    var p = ctx && ctx.prezzi && ctx.prezzi[id];
    if (p > 0) return p;
    return D.ing[id].prezzo * ((ctx && ctx.mult) || 1);
  };
  /* Costo delle quantita' usate (non della confezione intera). Gli ingredienti facoltativi e l'acqua non contano. */
  E.costOf = function (items, ctx) {
    var t = 0;
    items.forEach(function (it) { if (it.opt || it.id === 'acqua') return; t += it.g / 1000 * E.price(it.id, ctx); });
    return t;
  };

  /* ---------- stagioni ---------- */
  E.isSeasonal = function (ing) { return ing.ssn !== 4095; };
  E.inSeason = function (ing, month) { return !E.isSeasonal(ing) || ((ing.ssn >> (month - 1)) & 1) === 1; };
  /* Intervalli di mesi [da, a] (1-12) in cui il prodotto c'e'. */
  E.seasonRanges = function (mask) {
    var out = [], m, start;
    if (mask === 4095) return out;
    for (m = 1; m <= 12; m++) {
      var on = (mask >> (m - 1)) & 1, prev = (mask >> ((m + 10) % 12)) & 1;
      if (on && !prev) {
        start = m; var e = m;
        while (((mask >> (e % 12)) & 1) && (e % 12 + 1) !== start) e = e % 12 + 1;
        out.push([start, e]);
      }
    }
    return out;
  };
  E.seasonText = function (ing) {
    var r = E.seasonRanges(ing.ssn);
    if (!r.length) return 'tutto l\'anno';
    return r.map(function (x) { return x[0] === x[1] ? 'a ' + E.MESI[x[0] - 1] : 'da ' + E.MESI[x[0] - 1] + ' a ' + E.MESI[x[1] - 1]; }).join(' e ');
  };
  /* Quali ingredienti della ricetta sono di stagione adesso e quali no (solo i prodotti freschi che hanno una stagione). */
  E.seasonOf = function (items, month) {
    var inn = [], out = [];
    items.forEach(function (it) {
      if (it.opt) return;
      var ing = D.ing[it.id]; if (!E.isSeasonal(ing)) return;
      if (E.inSeason(ing, month)) { if (inn.indexOf(it.id) < 0) inn.push(it.id); } else if (out.indexOf(it.id) < 0) out.push(it.id);
    });
    return { 'in': inn, out: out };
  };

  /* ---------- cosa comprare davvero ---------- */
  /* Dato quanto serve di un ingrediente, calcola cosa si compra (confezioni, pezzi o grammi a peso) e quanto costa. */
  E.buyPlan = function (id, needG, ctx) {
    var ing = D.ing[id], price = E.price(id, ctx), buyG, packs = null, units = null;
    var q = Math.max(needG, 0.001);
    if (ing.vend === 'c') {
      packs = Math.max(1, Math.ceil(q / ing.conf - 1e-6)); buyG = packs * ing.conf;
    } else if (ing.pezzo >= 60 && ing.pezzo <= 400) {
      units = Math.max(1, Math.ceil(q / ing.pezzo - 1e-6)); buyG = units * ing.pezzo;
    } else {
      var step = ing.vend === 't' ? 50 : 100;
      buyG = Math.max(step, Math.ceil(q / step - 1e-6) * step);
    }
    return { id: id, needG: needG, buyG: buyG, packs: packs, units: units, cost: buyG / 1000 * price, leftG: Math.max(0, buyG - needG), vend: ing.vend };
  };

  /* Lista della spesa per un elenco di piatti: entries = [{rid, n}] (n = porzioni).
     Tiene conto di frigo, dispensa, sostituzioni per esclusioni. Gli ingredienti che hai gia' in frigo non si comprano. */
  E.shopping = function (entries, settings, fridge, ctx, settingsFor) {
    var need = {}, have = {}, stap = {}, hidden = [], porz = 0, recCost = 0, ok = 0;
    entries.forEach(function (en) {
      var r = D.recById[en.rid]; if (!r) return;
      var s = settingsFor ? settingsFor(en) : settings;
      var staples = E.stapleSet(s.dispensa), ev = E.evaluate(r, E.userFrom(s), fridge, staples);
      if (ev.hidden) { hidden.push(en.rid); return; }
      var used = E.scaleUsed(ev.used, r.porz, en.n);
      ok++; porz += en.n; recCost += E.costOf(used, ctx);
      used.forEach(function (it) {
        if (it.opt || it.id === 'acqua') return;
        var bag = staples[it.id] ? stap : (ev.have.indexOf(it.id) >= 0 ? have : need);
        bag[it.id] = (bag[it.id] || 0) + it.g;
      });
    });
    var order = {}; D.reparti.forEach(function (x, i) { order[x[0]] = i; });
    var lines = Object.keys(need).map(function (id) { return { id: id, needG: need[id], plan: E.buyPlan(id, need[id], ctx), rep: D.ing[id].rep }; });
    lines.sort(function (a, b) { return (order[a.rep] - order[b.rep]) || D.ing[a.id].nome.localeCompare(D.ing[b.id].nome, 'it'); });
    var total = 0; lines.forEach(function (l) { total += l.plan.cost; });
    var list = function (o) { return Object.keys(o).map(function (id) { return { id: id, needG: o[id] }; }).sort(function (a, b) { return D.ing[a.id].nome.localeCompare(D.ing[b.id].nome, 'it'); }); };
    return { lines: lines, have: list(have), staples: list(stap), hidden: hidden, total: total, recipeCost: recCost, portions: porz, recipes: ok };
  };

  /* ---------- generatore casuale con seme (stesso seme, stesso risultato) ---------- */
  E.rng = function (seed) {
    var a = (seed | 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  /* ---------- tipo di proteina principale di una ricetta (serve per variare il menu) ---------- */
  var BIANCHE = { 'pollo-petto': 1, 'pollo-cosce': 1, 'pollo-macinato': 1, 'tacchino-fesa': 1, 'tacchino-macinato': 1, 'coniglio': 1, 'faraona': 1 };
  var clsCache = {};
  /* Restituisce legumi, pesce, bianca, rossa, salumi, uova, formaggi oppure veg (piatto a base di cereali e verdure). */
  E.protClass = function (r) {
    if (clsCache[r.id]) return clsCache[r.id];
    var g = { legumi: 0, pesce: 0, bianca: 0, rossa: 0, salumi: 0, uova: 0, formaggi: 0 }, tot = 0;
    r.items.forEach(function (it) {
      if (it.opt) return;
      var ing = D.ing[it.id], p = ing.P * it.g / 100, k = null;
      if (ing.gruppo === 'legumi' || ing.gruppo === 'vegetali') k = 'legumi';
      else if (ing.gruppo === 'pesce') k = 'pesce';
      else if (ing.gruppo === 'carne') k = BIANCHE[ing.id] ? 'bianca' : 'rossa';
      else if (ing.gruppo === 'salumi') k = 'salumi';
      else if (ing.gruppo === 'uova') k = 'uova';
      else if (ing.gruppo === 'formaggi') k = 'formaggi';
      if (k) { g[k] += p; tot += p; }
    });
    var best = 'veg', bv = 0;
    Object.keys(g).forEach(function (k) { if (g[k] > bv) { bv = g[k]; best = k; } });
    if (bv / r.porz < 5) best = 'veg';
    return (clsCache[r.id] = best);
  };

  /* ---------- insieme di ricette valutate (base di idee e menu) ----------
     o: {pasto, portate, settings, fridge, ctx, month, maxMin, kcalMax, golose, budgetPP} */
  E.pool = function (o) {
    var u = E.userFrom(o.settings), staples = E.stapleSet(o.settings.dispensa), fr = o.fridge || E.fridgeOf([], []), out = [];
    D.rec.forEach(function (r) {
      if (o.pasto && r.pasti.indexOf(o.pasto) < 0) return;
      if (o.portate && o.portate.indexOf(r.portata) < 0) return;
      if (o.maxMin && r.min > o.maxMin) return;
      var ev = E.evaluate(r, u, fr, staples); if (ev.hidden) return;
      var n = E.nutr(ev.used, r.porz, r);
      if (o.kcalMax && n.kcal > o.kcalMax) return;
      var label = E.label(n, r, ev.used);
      if (!o.golose && label.tipo === 'G') return;
      var pp = E.costOf(ev.used, o.ctx) / r.porz;
      if (o.budgetPP && pp > o.budgetPP) return;
      out.push({ r: r, ev: ev, n: n, label: label, cost: pp, cls: E.protClass(r), seas: E.seasonOf(ev.used, o.month || 1) });
    });
    return out;
  };

  /* Idee di pasto: lista ordinata e variata. Preferisce piatti equilibrati, di stagione, con ingredienti del frigo (se o.useFridge). */
  E.ideas = function (o) {
    var pool = E.pool(o), rnd = E.rng(o.seed || 1);
    pool.forEach(function (it) {
      var s = 0;
      if (it.label.tipo === 'E') s += 2;
      s += Math.min(it.seas['in'].length, 3) * 0.8 - Math.min(it.seas.out.length, 3) * 1.6;
      if (o.useFridge) {
        if (it.ev.cat === 'subito') s += 3; else if (it.ev.cat === 'poco') s += 1.5;
        s += it.ev.starUsed * 0.8 + Math.min(it.ev.fridgeUsed, 5) * 0.2;
      }
      it.score = s + rnd() * 1.8;
    });
    var rest = pool.slice(), res = [], seenP = {}, seenC = {}, lim = o.limit || 80;
    while (rest.length && res.length < lim) {
      var bi = 0, bs = -1e9;
      for (var i = 0; i < rest.length; i++) {
        var x = rest[i], s2 = x.score - 0.9 * (seenP[x.r.portata] || 0) - 0.7 * (seenC[x.cls] || 0);
        if (s2 > bs) { bs = s2; bi = i; }
      }
      var pick = rest.splice(bi, 1)[0];
      seenP[pick.r.portata] = (seenP[pick.r.portata] || 0) + 1; seenC[pick.cls] = (seenC[pick.cls] || 0) + 1;
      res.push(pick);
    }
    return { items: res, total: pool.length };
  };

  /* ---------- menu del giorno o della settimana ----------
     o: {settings, ctx, month, seed, days (1 o 7), persone, golose, maxMin, kcalMax, budgetPP}
     Il menu alterna le fonti di proteine: in 7 giorni 3 piatti con legumi, 3 con pesce, 2 con carne bianca,
     2 con uova, 2 con formaggi, 2 senza proteine animali evidenti. Niente carne rossa e niente salumi come piatto principale. */
  var WEEK_MIX = ['legumi', 'legumi', 'legumi', 'pesce', 'pesce', 'pesce', 'bianca', 'bianca', 'uova', 'uova', 'formaggi', 'formaggi', 'veg', 'veg'];
  E.makeMenu = function (o) {
    var days = o.days === 7 ? 7 : 1, rnd = E.rng(o.seed || 1), n = o.persone || 2;
    var base = { settings: o.settings, ctx: o.ctx, month: o.month, maxMin: o.maxMin, kcalMax: o.kcalMax, golose: o.golose, budgetPP: o.budgetPP };
    var mk = function (pasto, portate) { return E.pool(Object.assign({}, base, { pasto: pasto, portate: portate })); };
    var pools = { C: mk('C', ['b']), P: mk('P', ['1', 'u', '2']), D: mk('D', ['2', 'u', '1']) }, sides = mk('P', ['v']);
    var used = {}, entries = [], golose = 0;
    var W = { P: { '1': 1.0, u: 0.9, '2': 0.4 }, D: { '2': 1.0, u: 0.9, '1': 0.5 } };
    function sc(it, meal) {
      var s = (W[meal] ? W[meal][it.r.portata] : 0) + Math.min(it.seas['in'].length, 3) * 0.5 - Math.min(it.seas.out.length, 3) * 1.2 + rnd() * 1.4;
      /* un menu fatto solo di piatti leggeri sarebbe troppo scarso: preferisco i piatti piu' sostanziosi */
      var kc = it.n.kcal;
      if (meal === 'P' || meal === 'D') s += Math.min(Math.max((kc - 250) / 250, 0), 1) * 1.2;
      else if (meal === 'C') s += Math.min(Math.max((kc - 150) / 200, 0), 1) * 1.0;
      if (it.label.tipo === 'G') s -= 1.5;
      return s;
    }
    function best(list, filter, meal) {
      var b = null, bs = -1e9;
      list.forEach(function (it) {
        if (used[it.r.id]) return;
        if (it.label.tipo === 'G' && golose >= (days === 7 ? 1 : 0)) return;
        if (filter && !filter(it)) return;
        var s = sc(it, meal); if (s > bs) { bs = s; b = it; }
      });
      return b;
    }
    function put(it, d, m) {
      used[it.r.id] = 1; if (it.label.tipo === 'G') golose++;
      entries.push({ rid: it.r.id, n: n, d: d, m: m });
    }
    /* classi di proteina disponibili per pranzo e cena */
    var avail = {}; ['P', 'D'].forEach(function (m) { pools[m].forEach(function (it) { avail[it.cls] = (avail[it.cls] || 0) + 1; }); });
    var slots = []; for (var d = 0; d < days; d++) slots.push({ d: d, m: 'P' }, { d: d, m: 'D' });
    var bag = WEEK_MIX.slice(), fallback = ['legumi', 'veg'], fi = 0;
    bag = bag.map(function (c) { return (avail[c] >= 3) ? c : fallback[fi++ % 2]; });
    bag = bag.map(function (c) { return (avail[c] >= 3) ? c : 'veg'; });
    var classes;
    if (slots.length < bag.length) {
      /* un solo giorno: due classi diverse prese a caso dal mazzo */
      var shuf = bag.slice().sort(function () { return rnd() - 0.5; }), pickc = [];
      shuf.forEach(function (c) { if (pickc.length < slots.length && pickc.indexOf(c) < 0) pickc.push(c); });
      classes = pickc;
    } else {
      var bestOrd = null, bestPen = 1e9;
      for (var t = 0; t < 300; t++) {
        var ord = bag.slice(); for (var k = ord.length - 1; k > 0; k--) { var j = Math.floor(rnd() * (k + 1)); var tmp = ord[k]; ord[k] = ord[j]; ord[j] = tmp; }
        var pen = 0;
        for (var q = 0; q < ord.length; q++) {
          if (q % 2 === 1 && ord[q] === ord[q - 1]) pen += 3;
          if (q >= 2 && ord[q] === ord[q - 2]) pen += 1;
        }
        if (pen < bestPen) { bestPen = pen; bestOrd = ord; if (!pen) break; }
      }
      classes = bestOrd;
    }
    slots.forEach(function (sl, i) {
      var cls = classes[i], list = pools[sl.m];
      var it = best(list, function (x) { return x.cls === cls; }, sl.m) || best(list, null, sl.m);
      if (!it) return;
      put(it, sl.d, sl.m);
      /* secondi, e primi con poca verdura, vanno con un contorno */
      if (it.r.portata === '2' || (it.r.portata === '1' && it.n.veg < 120)) { var side = best(sides, null, 'S'); if (side) put(side, sl.d, sl.m); }
    });
    for (var dd = 0; dd < days; dd++) {
      var bk = best(pools.C, null, 'C'); if (bk) put(bk, dd, 'C');
    }
    var mo = { C: 0, P: 1, D: 2 };
    entries.sort(function (a, b) { return a.d - b.d || mo[a.m] - mo[b.m]; });
    return entries;
  };

  /* Informazioni su una voce del menu: ricetta valutata, valori per porzione, costo a porzione. null se la ricetta e' nascosta dalle esclusioni. */
  E.entryInfo = function (en, settings, fridge, ctx) {
    var r = D.recById[en.rid]; if (!r) return null;
    var ev = E.evaluate(r, E.userFrom(settings), fridge, E.stapleSet(settings.dispensa));
    if (ev.hidden) return null;
    var nu = E.nutr(ev.used, r.porz, r);
    return { r: r, ev: ev, n: nu, label: E.label(nu, r, ev.used), cost: E.costOf(ev.used, ctx) / r.porz };
  };

  return E;
});
