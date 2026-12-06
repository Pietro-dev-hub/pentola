/* Pentola: nucleo dell'app (dati salvati, navigazione, schermate Home, Strada, Frigo, Risultati). */
(function (w) {
  'use strict';
  var P = w.P, h = P.h, ico = P.ico, E = w.PentolaEngine;
  var D = E.load(w.PENTOLA_DATA);
  var KEY = 'pentola.v1';
  var C = P.core = {};
  C.PASTI = { C: 'Colazione', P: 'Pranzo', D: 'Cena' };
  C.PASTO_ICO = { C: 'cup', P: 'sun', D: 'moon' };
  C.PORTATA = { a: 'Antipasto', '1': 'Primo', '2': 'Secondo', v: 'Contorno', u: 'Piatto unico', d: 'Dolce', b: 'Colazione' };
  C.DIFF = { 1: 'Facile', 2: 'Media', 3: 'Impegnativa' };
  C.DIETE = [['onnivora', 'Mangio di tutto'], ['vegetariana', 'Vegetariana (niente carne e pesce)'], ['pescetariana', 'Pescetariana (niente carne)'], ['vegana', 'Vegana (niente carne, pesce, uova, latte, miele)']];
  C.GRUPPI_EXCL = ['carne', 'salumi', 'pesce', 'uova', 'latticini', 'formaggi', 'frutta', 'verdura', 'legumi', 'guscio', 'dolci', 'vegetali', 'erbe', 'spezie'];
  C.TAG_EXCL = [['funghi', 'Funghi'], ['aglio-cipolla', 'Aglio e cipolla'], ['agrumi', 'Agrumi'], ['pomodoro', 'Pomodoro'],
    ['solanacee', 'Solanacee (pomodoro, patate, melanzane, peperoni)'], ['crucifere', 'Crucifere (cavoli, broccoli, rape)']];
  C.VERSION = '2.0';

  /* ---------- dati salvati ---------- */
  function defaultState() {
    var st = { v: 2, settings: E.defaults(), fridge: { ids: [], star: [] },
      filters: { maxMin: 0, kcalMax: 0, golose: false, veg: false, vegan: false, gf: false, lf: false, budget: 0 },
      prezzi: {}, menu: { giorni: 1, persone: 2, voci: [] }, spesa: { fatti: [] } };
    return st;
  }
  C.defaultState = defaultState;
  function inList(v, arr) { return arr.indexOf(v) >= 0; }
  function sanitize(o) {
    var st = defaultState();
    if (!o || typeof o !== 'object') return st;
    var s = o.settings && typeof o.settings === 'object' ? o.settings : {};
    var d = st.settings;
    var allerg = D.raw.allergeni.map(function (a) { return a[0]; });
    d.persone = Math.max(1, Math.min(12, parseInt(s.persone, 10) || 2));
    d.allerg = (Array.isArray(s.allerg) ? s.allerg : []).filter(function (a) { return inList(a, allerg); });
    d.dieta = inList(s.dieta, C.DIETE.map(function (x) { return x[0]; })) ? s.dieta : 'onnivora';
    d.senzaMaiale = !!s.senzaMaiale; d.intollLattosio = !!s.intollLattosio; d.lattosioBasso = s.lattosioBasso !== false;
    d.gruppiEsclusi = (Array.isArray(s.gruppiEsclusi) ? s.gruppiEsclusi : []).filter(function (g) { return D.raw.gruppi[g]; });
    d.tagEsclusi = (Array.isArray(s.tagEsclusi) ? s.tagEsclusi : []).filter(function (g) { return C.TAG_EXCL.some(function (t) { return t[0] === g; }); });
    d.ingEsclusi = (Array.isArray(s.ingEsclusi) ? s.ingEsclusi : []).filter(function (i) { return D.ing[i]; });
    d.dispensa = Array.isArray(s.dispensa) ? s.dispensa.filter(function (i) { return D.ing[i]; }) : d.dispensa;
    d.tema = inList(s.tema, ['auto', 'light', 'dark']) ? s.tema : 'auto';
    d.livello = inList(s.livello, ['discount', 'standard', 'alto']) ? s.livello : 'standard';
    d.onboarded = !!s.onboarded;
    var f = o.fridge && typeof o.fridge === 'object' ? o.fridge : {};
    st.fridge.ids = (Array.isArray(f.ids) ? f.ids : []).filter(function (i, k, a) { return D.ing[i] && a.indexOf(i) === k; });
    st.fridge.star = (Array.isArray(f.star) ? f.star : []).filter(function (i) { return st.fridge.ids.indexOf(i) >= 0; });
    var q = o.filters && typeof o.filters === 'object' ? o.filters : {};
    st.filters.maxMin = inList(q.maxMin, [15, 30]) ? q.maxMin : 0;
    st.filters.kcalMax = inList(q.kcalMax, [300, 400, 500, 600, 800]) ? q.kcalMax : 0;
    ['golose', 'veg', 'vegan', 'gf', 'lf'].forEach(function (k) { st.filters[k] = !!q[k]; });
    st.filters.budget = inList(q.budget, [1, 2, 3, 5]) ? q.budget : 0;
    /* prezzi scritti dall'utente */
    var pr = o.prezzi && typeof o.prezzi === 'object' ? o.prezzi : {};
    Object.keys(pr).forEach(function (id) { var v = +pr[id]; if (D.ing[id] && v >= 0.05 && v <= 20000) st.prezzi[id] = Math.round(v * 100) / 100; });
    /* menu */
    var m = o.menu && typeof o.menu === 'object' ? o.menu : {};
    st.menu.giorni = m.giorni === 7 ? 7 : 1;
    st.menu.persone = Math.max(1, Math.min(12, parseInt(m.persone, 10) || d.persone));
    st.menu.voci = (Array.isArray(m.voci) ? m.voci : []).slice(0, 150).map(function (v) {
      if (!v || !D.recById[v.rid] || !inList(v.m, ['C', 'P', 'D'])) return null;
      var o2 = { rid: v.rid, n: Math.max(1, Math.min(12, parseInt(v.n, 10) || st.menu.persone)), d: Math.max(0, Math.min(6, parseInt(v.d, 10) || 0)), m: v.m };
      var fl = (Array.isArray(v.f) ? v.f : []).filter(function (x) { return inList(x, ['veg', 'vegan', 'gf', 'lf']); });
      if (fl.length) o2.f = fl;
      return o2;
    }).filter(Boolean).filter(function (v) { return v.d < st.menu.giorni; });
    var sp = o.spesa && typeof o.spesa === 'object' ? o.spesa : {};
    st.spesa.fatti = (Array.isArray(sp.fatti) ? sp.fatti : []).filter(function (i, k, arr) { return D.ing[i] && arr.indexOf(i) === k; });
    return st;
  }
  C.sanitize = sanitize;
  var warned = false;
  C.save = function () {
    try { localStorage.setItem(KEY, JSON.stringify(C.state)); }
    catch (e) { if (!warned) { warned = true; P.toast('Non riesco a salvare i dati su questo dispositivo.'); } }
  };
  function loadState() {
    try { var raw = localStorage.getItem(KEY); if (raw) return sanitize(JSON.parse(raw)); } catch (e) {}
    return defaultState();
  }
  C.state = loadState();
  C.reset = function () { try { localStorage.removeItem(KEY); } catch (e) {} C.state = defaultState(); };
  C.setState = function (st) { C.state = st; C.save(); };

  /* ---------- tema ---------- */
  C.applyTheme = function () {
    var t = C.state.settings.tema;
    var dark = t === 'dark' || (t === 'auto' && w.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.dataset.scheme = dark ? 'dark' : 'light';
    C.dark = dark; C.updateThemeColor();
  };
  C.updateThemeColor = function (home) {
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.content = home ? '#173A8A' : (C.dark ? '#0D1526' : '#F2F5FB');
  };
  if (w.matchMedia) {
    var mq = matchMedia('(prefers-color-scheme: dark)');
    var onMq = function () { if (C.state.settings.tema === 'auto') C.applyTheme(); };
    if (mq.addEventListener) mq.addEventListener('change', onMq); else if (mq.addListener) mq.addListener(onMq);
  }

  /* ---------- impostazioni con i filtri dieta temporanei ---------- */
  /* Elenco dei filtri dieta attivi nella ricerca (valgono solo per quella ricerca). */
  C.activeFilters = function () { var f = C.state.filters, out = []; ['veg', 'vegan', 'gf', 'lf'].forEach(function (k) { if (f[k]) out.push(k); }); return out; };
  /* Impostazioni dell'utente con in piu' i filtri indicati (veg, vegan, gf, lf). */
  C.withFilters = function (list) {
    var s = JSON.parse(JSON.stringify(C.state.settings)), has = function (k) { return list && list.indexOf(k) >= 0; };
    if (has('vegan')) s.dieta = 'vegana';
    else if (has('veg') && (s.dieta === 'onnivora' || s.dieta === 'pescetariana')) s.dieta = 'vegetariana';
    if (has('gf') && s.allerg.indexOf('glutine') < 0) s.allerg.push('glutine');
    if (has('lf')) s.intollLattosio = true;
    return s;
  };
  C.effSettings = function () { return C.withFilters(C.activeFilters()); };
  /* Impostazioni valide per una voce del menu: il profilo piu' i filtri attivi quando e' stata aggiunta. */
  C.settingsFor = function (en) { return en && en.f && en.f.length ? C.withFilters(en.f) : C.state.settings; };
  C.fridgeObj = function () { return E.fridgeOf(C.state.fridge.ids, C.state.fridge.star); };
  /* Toglie dal frigo gli ingredienti che nel frattempo l'utente ha escluso. */
  C.cleanFridge = function () {
    var u = E.userFrom(C.state.settings), fr = C.state.fridge;
    var rem = fr.ids.filter(function (id) { return D.ing[id] && E.excludeReason(D.ing[id], u); });
    if (!rem.length) return;
    fr.ids = fr.ids.filter(function (id) { return rem.indexOf(id) < 0; });
    fr.star = fr.star.filter(function (id) { return rem.indexOf(id) < 0; });
    C.save();
    P.toast('Ho tolto dal frigo ' + rem.map(function (id) { return D.ing[id].nome.toLowerCase(); }).join(', ') + ': li hai esclusi.');
  };

  /* ---------- formati ---------- */
  function nfmt(x, d) { var m = Math.pow(10, d); return String(Math.round(x * m) / m).replace('.', ','); }
  C.nfmt = nfmt;
  C.gfmt = function (x) { return x < 10 ? nfmt(x, 1) : String(Math.round(x)); };
  function niceG(g) { if (g < 5) return Math.max(0.5, Math.round(g * 2) / 2); if (g < 20) return Math.round(g); if (g < 1000) return Math.round(g / 5) * 5; return Math.round(g / 10) * 10; }
  var LIQ = /^(latte|bevanda|olio|aceto|salsa-soia|passata|brodo|acqua|panna|succo|caffe|te$|vino)/;
  function isLiquid(ing) { return ing.gruppo === 'bevande' || ing.gruppo === 'bevande-veg' || LIQ.test(ing.id); }
  C.isLiquid = isLiquid;
  C.fmtQty = function (ing, g) {
    var liq = isLiquid(ing), v = niceG(g), txt;
    if (!liq && v >= 1000) txt = nfmt(v / 1000, 2) + ' kg'; else txt = nfmt(v, 1) + (liq ? ' ml' : ' g');
    if (!liq && ing.pezzo > 0) {
      var pcs = g / ing.pezzo;
      if (pcs >= 0.9 && pcs <= 30) return nfmt(Math.round(pcs * 2) / 2, 1) + ' pz (' + txt + ')';
    }
    return txt;
  };
  C.stepNodes = function (s) {
    var nodes = [], timers = [], re = /\[(\d+)\]/g, last = 0, m;
    while ((m = re.exec(s))) { nodes.push(s.slice(last, m.index)); nodes.push(h('strong', m[1])); timers.push(+m[1]); last = re.lastIndex; }
    nodes.push(s.slice(last));
    return { nodes: nodes, timers: timers };
  };
  var ALLERG_LABEL = {}; D.raw.allergeni.forEach(function (a) { ALLERG_LABEL[a[0]] = a[1]; });
  C.allergLabel = function (a) { return ALLERG_LABEL[a] || a; };
  C.ing = function (id) { return D.ing[id]; };
  C.name = function (id) { return D.ing[id] ? D.ing[id].nome : id; };

  /* ---------- navigazione ---------- */
  var app = document.getElementById('app');
  var memo = {};
  var teardown = null;
  C.setTeardown = function (fn) { teardown = fn; };
  C.go = function (hash, replace) {
    memo[location.hash] = w.scrollY;
    var i = (history.state && history.state.i) || 0;
    try {
      if (replace) history.replaceState({ i: i }, '', hash); else history.pushState({ i: i + 1 }, '', hash);
    } catch (e) { location.hash = hash; }
    C.render();
  };
  C.goBack = function (fallback) {
    if (history.state && history.state.i > 0) history.back(); else C.go(fallback, true);
  };
  function parseHash() {
    var hs = location.hash.replace(/^#\/?/, ''), q = {}, qi = hs.indexOf('?');
    if (qi >= 0) { new URLSearchParams(hs.slice(qi + 1)).forEach(function (v, k) { q[k] = v; }); hs = hs.slice(0, qi); }
    var parts = hs.split('/').filter(Boolean).map(function (x) { try { return decodeURIComponent(x); } catch (e) { return x; } });
    return { name: parts[0] || 'home', a: parts[1], q: q };
  }
  C.openInfo = function (key) {
    var o = P.infoBody(key), sh;
    sh = P.sheet({ title: o.title, body: o.body, footer: h('button.btn.pri', { type: 'button', onclick: function () { sh.close(); } }, 'Ho capito') });
  };
  C.infoBtn = function (key) {
    return h('button.btn-i', { type: 'button', 'aria-label': 'Regole e spiegazioni di questa schermata', 'data-info': key, onclick: function () { C.openInfo(key); } }, 'i');
  };
  /* Struttura comune di una schermata: barra in alto con titolo e "i", contenuto, barra in basso. */
  C.screen = function (o) {
    var top = h('header.top',
      o.back ? h('button.ibtn', { type: 'button', 'aria-label': o.backLabel || 'Indietro', onclick: function () { C.goBack(o.back); } }, ico(o.backIcon || 'back')) : null,
      h('h1', { tabindex: '-1', id: 'screen-title' }, o.title),
      o.right || null,
      C.infoBtn(o.key));
    var main = h('main.scr' + (o.foot ? '.has-foot' : '') + (o.cls ? '.' + o.cls : ''), o.body);
    var kids = [top, main];
    if (o.foot) kids.push(h('div.foot', h('div.foot-in', o.foot)));
    return kids;
  };
  C.show = function (kids, opts) {
    opts = opts || {};
    app.replaceChildren.apply(app, [].concat(kids));
    document.body.classList.toggle('footed', !!opts.foot);
    C.updateThemeColor(!!opts.home);
  };
  C.routes = {};
  C.render = function () {
    while (P.sheetCount()) P.closeTopSheet(true);
    if (teardown) { var t = teardown; teardown = null; t(); }
    var r = parseHash(), s = C.state.settings;
    if (!s.onboarded && r.name !== 'benvenuto') { C.go('#/benvenuto/1', true); return; }
    var fn = C.routes[r.name] || C.routes.home;
    fn(r);
    var ttl = document.getElementById('screen-title');
    if (ttl) { try { ttl.focus({ preventScroll: true }); } catch (e) {} }
  };
  w.addEventListener('popstate', function () {
    if (P.onPop()) return;
    if (P.closeTopSheet(true)) return;
    C.render();
    var y = memo[location.hash]; w.scrollTo(0, y || 0);
  });

  /* ---------- scelta ingrediente con suggerimenti ---------- */
  /* o: {label, placeholder, addLabel, info(ing) -> {disabled, note}, onPick(ing) -> true se aggiunto, list: true per accettare liste con la virgola} */
  C.picker = function (o) {
    var inp = h('input.inp', { type: 'search', placeholder: o.placeholder, 'aria-label': o.label, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'done', role: 'combobox', 'aria-expanded': 'false', 'aria-autocomplete': 'list' });
    var list = h('ul.sug', { role: 'listbox', 'aria-label': 'Suggerimenti', hidden: true });
    var add = h('button.btn.pri', { type: 'button', onclick: commit }, o.addLabel || 'Aggiungi');
    var el = h('div.picker', h('div.field', inp, add), list);
    function hide() { list.hidden = true; list.replaceChildren(); inp.setAttribute('aria-expanded', 'false'); }
    function update() {
      var q = inp.value.trim();
      if (!q || /[,;+]/.test(q)) { hide(); return; }
      var res = E.search(q, 8);
      if (!res.length) { hide(); return; }
      list.replaceChildren.apply(list, res.map(function (r) {
        var inf = o.info ? o.info(r.ing) : {};
        var b = h('button', { type: 'button', role: 'option', disabled: !!inf.disabled, 'data-id': r.ing.id, onclick: function () { pick(r.ing); } },
          h('span', r.ing.nome),
          inf.note ? h('span.via', inf.note) : (r.via && E.norm(r.via) !== E.norm(r.ing.nome) ? h('span.via', r.via) : null));
        return h('li', { role: 'presentation' }, b);
      }));
      list.hidden = false; inp.setAttribute('aria-expanded', 'true');
    }
    function pick(ing) {
      var inf = o.info ? o.info(ing) : {};
      if (inf.disabled) { P.toast(inf.msg || (ing.nome + ': ' + (inf.note || 'non disponibile'))); return false; }
      var ok = o.onPick(ing);
      inp.value = ''; hide();
      try { inp.focus(); } catch (e) {}
      return ok;
    }
    function commit() {
      var q = inp.value.trim(); if (!q) return;
      if (o.list && /[,;\n+]/.test(q)) {
        var r = E.parseList(q), n = 0, no = [];
        r.ids.forEach(function (id) {
          var inf = o.info ? o.info(D.ing[id]) : {};
          if (inf.disabled) { no.push(D.ing[id].nome.toLowerCase() + ' (' + (inf.note || 'non disponibile') + ')'); return; }
          if (o.onPick(D.ing[id])) n++;
        });
        inp.value = ''; hide();
        var msg = [];
        if (n) msg.push(n === 1 ? 'Aggiunto 1 ingrediente.' : 'Aggiunti ' + n + ' ingredienti.');
        if (no.length) msg.push('Non aggiunti: ' + no.join(', ') + '.');
        if (r.nonCapiti.length) msg.push('Non riconosco: ' + r.nonCapiti.join(', ') + '.');
        if (msg.length) P.toast(msg.join(' '));
        try { inp.focus(); } catch (e) {}
        return;
      }
      var res = E.search(q, 1);
      if (!res.length) { P.toast('Non trovo «' + q + '». Prova con un altro nome.'); return; }
      pick(res[0].ing);
    }
    inp.addEventListener('input', update);
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); commit(); }
      else if (e.key === 'ArrowDown') { var b = list.querySelector('button:not([disabled])'); if (b) { e.preventDefault(); b.focus(); } }
      else if (e.key === 'Escape' && !list.hidden) { e.stopPropagation(); hide(); }
    });
    list.addEventListener('keydown', function (e) {
      var bs = [].slice.call(list.querySelectorAll('button:not([disabled])')), i = bs.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); if (bs[i + 1]) bs[i + 1].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); if (i > 0) bs[i - 1].focus(); else inp.focus(); }
      else if (e.key === 'Escape') { e.stopPropagation(); hide(); inp.focus(); }
    });
    el.input = inp;
    return el;
  };

  /* ---------- riepilogo del profilo ---------- */
  C.profileSummary = function () {
    var s = C.state.settings, parts = [];
    parts.push(s.persone + (s.persone === 1 ? ' persona' : ' persone'));
    parts.push(C.DIETE.filter(function (d) { return d[0] === s.dieta; })[0][1].split(' (')[0].toLowerCase());
    if (s.allerg.length) parts.push(s.allerg.length + (s.allerg.length === 1 ? ' allergia' : ' allergie'));
    var n = s.gruppiEsclusi.length + s.tagEsclusi.length + s.ingEsclusi.length + (s.senzaMaiale ? 1 : 0) + (s.intollLattosio ? 1 : 0);
    parts.push(n ? n + (n === 1 ? ' esclusione' : ' esclusioni') : 'nessuna esclusione');
    return parts.join(', ');
  };

  /* =================== HOME =================== */
  C.routes.home = function () {
    var tiles = ['C', 'P', 'D'].map(function (p) {
      var desc = { C: 'Latte, yogurt, uova, pane, frutta', P: 'Primi, secondi, piatti unici, insalate', D: 'Zuppe, secondi, piatti unici' }[p];
      return h('button.tile', { type: 'button', 'data-pasto': p, onclick: function () { C.go('#/strada/' + p); } },
        h('span.ti', ico(C.PASTO_ICO[p])), h('span', h('b', C.PASTI[p]), h('span.d', desc)), h('span.go', ico('chev')));
    });
    var hero = h('div.hero',
      h('div.hero-bar',
        h('button.ibtn', { type: 'button', 'aria-label': 'Impostazioni', 'data-nav': 'impostazioni', onclick: function () { C.go('#/impostazioni'); } }, ico('sliders')),
        C.infoBtn('home')),
      h('h1', { tabindex: '-1', id: 'screen-title' }, ico('pot'), 'Pentola'),
      h('p', 'Scrivi cosa hai in frigo. Ti propongo ricette pronte o quasi, divise tra equilibrate e golose.'));
    var body = h('main.scr', h('div.hq', 'Che pasto prepari?'), h('div.tiles', tiles), C.homeExtra ? C.homeExtra() : null,
      h('div.profile', ico('check'), h('span', h('b', 'Profilo: '), C.profileSummary()),
        h('button.btn.sec', { type: 'button', onclick: function () { C.go('#/impostazioni'); } }, 'Modifica')));
    C.show([hero, body], { home: true });
  };

  /* =================== STRADA =================== */
  C.routes.strada = function (r) {
    var p = r.a; if (!C.PASTI[p]) { C.go('#/', true); return; }
    var body = h('div.stack',
      h('h2', 'Da dove vuoi partire?'),
      h('button.tile', { type: 'button', 'data-strada': 'frigo', onclick: function () { C.go('#/frigo/' + p); } },
        h('span.ti', ico('fridge')), h('span', h('b', 'Cosa ho in frigo'), h('span.d', 'Scrivi cosa hai e ti dico cosa cucinare. Anche con 1 o 2 cose da comprare.')), h('span.go', ico('chev'))),
      h('button.tile', { type: 'button', 'data-strada': 'idee', onclick: function () { C.go('#/idee/' + p); } },
        h('span.ti', ico('bulb')), h('span', h('b', 'Dammi idee'), h('span.d', 'Idee di pasto di stagione, con costo, calorie e lista della spesa.')), h('span.go', ico('chev'))));
    C.show(C.screen({ key: 'strada', title: C.PASTI[p], back: '#/', body: body }));
  };

  /* =================== FRIGO =================== */
  C.routes.frigo = function (r) {
    var p = r.a; if (!C.PASTI[p]) { C.go('#/', true); return; }
    C.cleanFridge();
    var st = C.state, fr = st.fridge;
    var userNow = function () { return E.userFrom(st.settings); };
    var chipsBox = h('div');
    var cta = h('button.btn.pri', { type: 'button', 'data-act': 'cerca', onclick: function () { C.more = { subito: 25, poco: 25 }; C.go('#/risultati/' + p); } });
    var clearBtn = h('button.btn.ghost', { type: 'button', onclick: function () {
      P.confirm({ title: 'Svuotare il frigo?', text: 'Tolgo tutti gli ingredienti inseriti.', ok: 'Svuota', danger: true }).then(function (ok) {
        if (ok) { fr.ids = []; fr.star = []; C.save(); draw(); }
      });
    } }, ico('trash'), 'Svuota');
    function has(id) { return fr.ids.indexOf(id) >= 0; }
    function addIng(id) { if (!has(id)) { fr.ids.push(id); C.save(); draw(); return true; } return false; }
    function removeIng(id) { fr.ids = fr.ids.filter(function (x) { return x !== id; }); fr.star = fr.star.filter(function (x) { return x !== id; }); C.save(); draw(); }
    function toggleStar(id) { var i = fr.star.indexOf(id); if (i >= 0) fr.star.splice(i, 1); else fr.star.push(id); C.save(); draw(); }
    function draw() {
      var n = fr.ids.length;
      cta.disabled = n === 0;
      cta.replaceChildren(ico('search'), n ? 'Cerca ricette (' + n + ')' : 'Aggiungi almeno un ingrediente');
      clearBtn.hidden = n === 0;
      if (!n) {
        chipsBox.replaceChildren(h('div.fridge-empty', h('p', { class: 'muted' }, 'Il frigo è vuoto.'), h('p.small.muted', 'Scrivi un ingrediente qui sopra, per esempio «zucchine», oppure scegli da una lista.')));
        return;
      }
      chipsBox.replaceChildren(h('ul.chips', fr.ids.map(function (id) {
        var on = fr.star.indexOf(id) >= 0, nm = C.name(id);
        return h('li.chip' + (on ? '.star' : ''), { 'data-id': id },
          h('span', nm),
          h('button.cb' + (on ? '.on' : ''), { type: 'button', 'aria-pressed': on ? 'true' : 'false', 'aria-label': 'Da usare presto: ' + nm, title: 'Da usare presto', onclick: function () { toggleStar(id); } }, ico('star', on ? 'fill' : '')),
          h('button.cb', { type: 'button', 'aria-label': 'Togli ' + nm, onclick: function () { removeIng(id); } }, ico('close')));
      })));
    }
    var picker = C.picker({
      label: 'Scrivi un ingrediente', placeholder: 'Scrivi un ingrediente, per esempio zucchine', list: true,
      info: function (ing) {
        var why = E.excludeReason(ing, userNow());
        if (why) return { disabled: true, note: 'escluso', msg: ing.nome + ': l\'hai escluso nelle impostazioni.' };
        if (has(ing.id)) return { disabled: true, note: 'già nel frigo', msg: ing.nome + ' è già nel frigo.' };
        return {};
      },
      onPick: function (ing) { var ok = addIng(ing.id); if (ok) P.toast('Aggiunto: ' + ing.nome); return ok; }
    });
    var browse = h('button.btn.sec', { type: 'button', 'data-act': 'lista', onclick: openBrowse }, ico('list'), 'Scegli da una lista');
    function openBrowse() {
      var groups = Object.keys(D.raw.gruppi).sort(function (a, b) { return D.raw.gruppi[a][1] - D.raw.gruppi[b][1]; });
      var sel = h('select.inp', { 'aria-label': 'Categoria' }, groups.map(function (g) { return h('option', { value: g }, D.raw.gruppi[g][0]); }));
      var box = h('div.chips');
      function drawB() {
        var u = userNow();
        var items = D.ingList.filter(function (i) { return i.gruppo === sel.value && !E.excludeReason(i, u); }).sort(function (a, b) { return a.nome.localeCompare(b.nome, 'it'); });
        box.replaceChildren.apply(box, items.map(function (i) {
          return h('button.tog', { type: 'button', 'aria-pressed': has(i.id) ? 'true' : 'false', onclick: function () {
            if (has(i.id)) removeIng(i.id); else addIng(i.id);
            this.setAttribute('aria-pressed', has(i.id) ? 'true' : 'false');
          } }, i.nome);
        }));
      }
      sel.addEventListener('change', drawB); drawB();
      var sh = P.sheet({ title: 'Scegli da una lista', body: h('div.stack-s', sel, box), footer: h('button.btn.pri', { type: 'button', onclick: function () { sh.close(); } }, 'Fatto'), focus: sel });
    }
    var body = h('div.stack',
      h('div', h('h2', 'Cosa hai in frigo?'), h('p.muted.small', 'Puoi scrivere più ingredienti separati da una virgola.')),
      picker,
      h('div.cat-row', browse, clearBtn),
      h('div', h('h3', { style: 'margin-bottom:8px' }, 'Il tuo frigo'),
        h('p.small.muted', 'Tocca la stella sugli ingredienti da consumare presto: le ricette che li usano vengono prima.'), chipsBox),
      h('div.note.blue', ico('bulb'), h('span', 'Sale, pepe, acqua, olio extravergine e aceto di vino li considero già in casa. Puoi cambiarli in ', h('a', { href: '#/impostazioni', onclick: function (e) { e.preventDefault(); C.go('#/impostazioni'); } }, 'Impostazioni'), '.')));
    draw();
    C.show(C.screen({ key: 'frigo', title: C.PASTI[p] + ': il tuo frigo', back: '#/strada/' + p, body: body, foot: cta }), { foot: true });
  };

  /* =================== RISULTATI =================== */
  C.more = C.more || { subito: 25, poco: 25 };
  C.routes.risultati = function (r) {
    var p = r.a; if (!C.PASTI[p]) { C.go('#/', true); return; }
    C.cleanFridge();
    var st = C.state, f = st.filters;
    var box = h('div');
    var filterCount = function () { return (f.maxMin ? 1 : 0) + (f.kcalMax ? 1 : 0) + (f.golose ? 1 : 0) + (f.veg ? 1 : 0) + (f.vegan ? 1 : 0) + (f.gf ? 1 : 0) + (f.lf ? 1 : 0); };
    var summ = h('span.fcount');
    function setF(k, v) { f[k] = v; if (k === 'vegan' && v) f.veg = true; if (k === 'veg' && !v) f.vegan = false; C.save(); C.more = { subito: 25, poco: 25 }; syncFilters(); draw(); }
    var segTempo = h('div.seg', { role: 'group', 'aria-label': 'Tempo massimo' }, [[0, 'Tutti'], [15, 'Fino a 15 min'], [30, 'Fino a 30 min']].map(function (o) {
      return h('button', { type: 'button', 'data-v': o[0], onclick: function () { setF('maxMin', o[0]); } }, o[1]);
    }));
    var selK = h('select.inp', { 'aria-label': 'Calorie massime a porzione', onchange: function () { setF('kcalMax', parseInt(this.value, 10) || 0); } },
      [[0, 'Nessun limite'], [300, 'Fino a 300 kcal a porzione'], [400, 'Fino a 400 kcal a porzione'], [500, 'Fino a 500 kcal a porzione'], [600, 'Fino a 600 kcal a porzione'], [800, 'Fino a 800 kcal a porzione']].map(function (o) { return h('option', { value: o[0] }, o[1]); }));
    var chkG = h('input', { type: 'checkbox', onchange: function () { setF('golose', this.checked); } });
    var dietBtns = [['veg', 'Vegetariano'], ['vegan', 'Vegano'], ['gf', 'Senza glutine'], ['lf', 'Senza lattosio']].map(function (o) {
      return h('button.tog', { type: 'button', 'data-f': o[0], onclick: function () { setF(o[0], !f[o[0]]); } }, o[1]);
    });
    function syncFilters() {
      [].forEach.call(segTempo.children, function (b) { b.setAttribute('aria-pressed', (+b.dataset.v === f.maxMin) ? 'true' : 'false'); });
      selK.value = String(f.kcalMax); chkG.checked = f.golose;
      dietBtns.forEach(function (b) { b.setAttribute('aria-pressed', f[b.dataset.f] ? 'true' : 'false'); });
      var n = filterCount(); summ.textContent = n ? n + (n === 1 ? ' attivo' : ' attivi') : 'nessuno attivo';
    }
    var filters = h('details.filters', { 'data-filters': '' },
      h('summary', ico('sliders'), 'Filtri ', h('span.muted.small', summ), ico('chev')),
      h('div.fbody',
        h('div', h('span.flabel', 'Tempo'), segTempo),
        h('div', h('label.flabel', { for: 'kmax' }, 'Calorie massime'), selK),
        h('label.check', chkG, h('span', 'Mostra anche le ricette golose', h('small', 'Di base vedi solo quelle equilibrate.'))),
        h('div', h('span.flabel', 'Solo per questa ricerca'), h('div.chips', dietBtns))));
    selK.id = 'kmax';

    function card(ev) {
      var rc = ev.r, L = ev.label, g = L.tipo === 'G';
      var haveNames = ev.have.filter(function (x, i, a) { return a.indexOf(x) === i; }).map(C.name);
      var why = g ? L.motivi.slice(0, 2).join('. ') : L.positivi.join(', ') + (L.note.length ? '. ' + L.note[0] : '');
      var byTo = {};
      ev.subs.forEach(function (s) { if (s.from !== s.to) { (byTo[s.to] = byTo[s.to] || []).push(s.from); } });
      var subs = Object.keys(byTo).slice(0, 2).map(function (to) { return { to: to, from: byTo[to].filter(function (x, i, arr) { return arr.indexOf(x) === i; }) }; });
      var href = '#/ricetta/' + rc.id + '?p=' + p;
      return h('a.card' + (g ? '.g' : ''), { href: href, 'data-id': rc.id, onclick: function (e) { e.preventDefault(); C.go(href); } },
        h('div.row1',
          g ? h('span.pill.go', ico('heart'), 'Golosa') : h('span.pill.eq', ico('leaf'), 'Equilibrata'),
          h('span', ico('clock'), ' ' + rc.min + ' min'),
          h('span', ico('flame'), ' ' + Math.round(ev.n.kcal) + ' kcal a porzione'),
          h('span.cost', { 'data-cost': '' }, C.eur(E.costOf(ev.used, C.ctx()) / rc.porz) + ' a porzione'),
          h('span', C.PORTATA[rc.portata])),
        h('h3', rc.nome),
        ev.starUsed ? h('p.line', h('span.pill.star', ico('star', 'fill'), 'Usa ingredienti da consumare presto')) : null,
        haveNames.length ? h('p.line', 'Dal tuo frigo: ' + haveNames.slice(0, 4).join(', ') + (haveNames.length > 4 ? ' e altri ' + (haveNames.length - 4) : '')) : null,
        ev.missing.length ? h('p.line.miss', ico('cart'), ' Ti manca: ', h('b', ev.missing.map(C.name).join(', '))) : null,
        subs.length ? h('p.line', 'Sostituzioni: ' + subs.map(function (s) { return C.name(s.to) + ' al posto di ' + s.from.map(function (x) { return C.name(x).toLowerCase(); }).join(' e '); }).join('; ')) : null,
        h('p.why', why));
    }
    function group(title, list, key) {
      if (!list.length) return null;
      var lim = C.more[key];
      var shown = list.slice(0, lim);
      return h('section', { 'data-grp': key },
        h('div.grp-h', h('h2', title), h('span.n', list.length)),
        h('div.cards', shown.map(card)),
        list.length > lim ? h('button.btn.sec.block', { type: 'button', style: 'margin-top:12px', onclick: function () { C.more[key] += 25; draw(); } }, 'Mostra altre ' + Math.min(25, list.length - lim)) : null);
    }
    function draw() {
      var res = E.find(C.fridgeObj(), C.effSettings(), { pasto: p, maxMin: f.maxMin || 0, kcalMax: f.kcalMax || 0, soloEquilibrate: !f.golose });
      var nS = res.subito.length, nP = res.poco.length, nI = st.fridge.ids.length;
      var kids = [];
      kids.push(h('p.sumline', { 'data-sum': '' }, 'Con ', h('b', nI + (nI === 1 ? ' ingrediente' : ' ingredienti')), ': ',
        h('b', nS + (nS === 1 ? ' ricetta pronta' : ' ricette pronte')), ' e ', h('b', nP + (nP === 1 ? ' a cui manca poco' : ' a cui manca poco')), '.'));
      if (!f.golose && res.golose > 0) {
        kids.push(h('div.note', { 'data-note': 'golose' }, ico('heart'), h('span', res.golose + (res.golose === 1 ? ' ricetta golosa non è mostrata. ' : ' ricette golose non sono mostrate. '),
          h('a', { href: '#', onclick: function (e) { e.preventDefault(); setF('golose', true); } }, 'Mostra anche le golose'))));
      }
      if (!nS && !nP) {
        var acts = [h('button.btn.pri', { type: 'button', onclick: function () { C.goBack('#/frigo/' + p); } }, 'Aggiungi ingredienti')];
        if (filterCount()) acts.push(h('button.btn.sec', { type: 'button', onclick: function () { f.maxMin = 0; f.kcalMax = 0; f.golose = false; f.veg = f.vegan = f.gf = f.lf = false; C.save(); syncFilters(); draw(); } }, 'Togli i filtri'));
        kids.push(h('div.empty', { 'data-empty': '' }, h('h2', 'Nessuna ricetta per ora'),
          h('p.muted', 'Con questi ingredienti non trovo ricette complete o a cui manchino al massimo 3 cose. Aggiungi altri ingredienti, per esempio una verdura, un cereale o un legume.'),
          h('div.stack-s', acts)));
      } else {
        if (!nS) kids.push(h('p.muted', { style: 'margin-top:12px' }, 'Nessuna ricetta è pronta subito. Guarda quelle a cui manca poco.'));
        kids.push(group('Puoi cucinare subito', res.subito, 'subito'), group('Ti manca poco', res.poco, 'poco'));
      }
      if (res.nascoste > 0) {
        kids.push(h('div.note.blue', { style: 'margin-top:20px', 'data-note': 'nascoste' }, ico('warn'), h('span', h('b', res.nascoste + (res.nascoste === 1 ? ' ricetta nascosta' : ' ricette nascoste')), ' dalle tue esclusioni. ',
          h('a', { href: '#/impostazioni', onclick: function (e) { e.preventDefault(); C.go('#/impostazioni'); } }, 'Vedi le esclusioni'))));
      }
      kids.push(h('p.small.muted', { style: 'margin-top:20px' }, 'Calorie e nutrienti sono stime per una porzione. Controlla sempre le etichette dei prodotti se hai allergie.'));
      box.replaceChildren.apply(box, kids.filter(Boolean));
    }
    syncFilters(); draw();
    var body = h('div.stack', filters, box);
    C.show(C.screen({ key: 'risultati', title: C.PASTI[p] + ': ricette', back: '#/frigo/' + p, body: body }));
  };
})(window);
