/* Pentola: Dammi idee, menu del giorno e della settimana, lista della spesa e prezzi. */
(function (w) {
  'use strict';
  var P = w.P, h = P.h, ico = P.ico, E = w.PentolaEngine, C = P.core, D = E.data();
  var GIORNI = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];
  var REP = {}; D.reparti.forEach(function (x) { REP[x[0]] = x[1]; });
  C.GIORNI = GIORNI;

  /* ---------- piccoli strumenti ---------- */
  C.eur = function (x) {
    var v = Math.round(x * 100) / 100;
    return '€ ' + (v >= 100 ? String(Math.round(v)) : v.toFixed(2).replace('.', ','));
  };
  C.month = function () { return new Date().getMonth() + 1; };
  C.ctx = function () { return E.ctx(C.state.prezzi, C.state.settings.livello); };
  C.nextSeed = function () { C.seedN = (C.seedN || (Date.now() % 90000)) + 1; return C.seedN; };
  function names(ids, max) {
    var n = ids.map(function (i) { return C.name(i).toLowerCase(); });
    return n.slice(0, max || 3).join(', ') + (n.length > (max || 3) ? ' e altri ' + (n.length - (max || 3)) : '');
  }
  function plain(id) { var i = C.ing(id); return { id: i.id, gruppo: i.gruppo, pezzo: 0 }; }
  function qty(id, g) {
    var pl = plain(id);
    if (C.isLiquid(pl) && g >= 1000) return C.nfmt(Math.round(g / 10) / 100, 2) + ' l';
    return C.fmtQty(pl, g);
  }
  /* Cosa si compra: confezioni, pezzi o grammi a peso. */
  C.buyText = function (id, p) {
    var ing = C.ing(id);
    if (p.packs) {
      var pcs = ing.pezzo >= 40 && ing.conf / ing.pezzo <= 12 ? Math.round(ing.conf / ing.pezzo) : 0;
      var one = p.packs === 1 ? 'confezione' : 'confezioni';
      return p.packs + ' ' + one + ' da ' + (pcs > 1 ? pcs + ' pezzi (' + qty(id, ing.conf) + ')' : qty(id, ing.conf));
    }
    if (p.units) return p.units + (p.units === 1 ? ' pezzo' : ' pezzi') + ' (circa ' + qty(id, p.buyG) + ')';
    return qty(id, p.buyG);
  };
  C.unitLabel = function (id) { return C.isLiquid(plain(id)) ? 'litro' : 'kg'; };
  function pastoDefault(rc, hint) {
    if (hint && C.PASTI[hint] && rc.pasti.indexOf(hint) >= 0) return hint;
    if (rc.portata === 'b' || (rc.pasti.length === 1 && rc.pasti[0] === 'C')) return 'C';
    return rc.pasti.indexOf('P') >= 0 ? 'P' : (rc.pasti.indexOf('D') >= 0 ? 'D' : 'C');
  }
  function parseSlot(s) {
    var m = /^(\d)-([CPD])$/.exec(s || ''); if (!m) return null;
    return { d: Math.min(6, +m[1]), m: m[2] };
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text);
    return new Promise(function (res, rej) {
      var ta = h('textarea', { style: 'position:fixed;opacity:0' }); ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy') ? res() : rej(); } catch (e) { rej(e); } ta.remove();
    });
  }

  /* ---------- modifica del prezzo ---------- */
  C.editPrice = function (id, after) {
    var ing = C.ing(id), st = C.state, std = ing.prezzo * ({ discount: 0.85, standard: 1, alto: 1.25 }[st.settings.livello] || 1);
    var cur = E.price(id, C.ctx()), custom = st.prezzi[id] > 0, unit = C.unitLabel(id);
    var inp = h('input.inp', { type: 'text', inputmode: 'decimal', 'aria-label': 'Prezzo in euro al ' + unit, value: cur.toFixed(2).replace('.', ',') });
    var body = h('div.stack-s',
      h('p', 'Quanto costa ' + ing.nome.toLowerCase() + ' dove fai la spesa? Scrivi il prezzo in euro al ' + unit + '.'),
      h('label.flabel', { for: 'pr-in' }, 'Prezzo al ' + unit + ' (€)'), inp,
      h('p.small.muted', 'Prezzo indicato da Pentola: ' + C.eur(std) + ' al ' + unit + '. Confezione tipica: ' + qty(id, ing.conf) + '.'),
      h('p.small.muted', 'Il prezzo vale per tutte le ricette e per la lista della spesa.'));
    inp.id = 'pr-in';
    var sh, foot = [];
    function save() {
      var v = parseFloat(String(inp.value).replace(',', '.'));
      if (!(v >= 0.05 && v <= 20000)) { P.toast('Scrivi un prezzo valido, per esempio 2,50.'); return; }
      st.prezzi[id] = Math.round(v * 100) / 100; C.save(); sh.close(); P.whenIdle(function () { if (after) after(); });
    }
    if (custom) foot.push(h('button.btn.sec', { type: 'button', 'data-act': 'prezzo-reset', onclick: function () { delete st.prezzi[id]; C.save(); sh.close(); P.whenIdle(function () { if (after) after(); }); } }, 'Ripristina'));
    foot.push(h('button.btn.pri', { type: 'button', 'data-act': 'prezzo-salva', onclick: save }, 'Salva'));
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); save(); } });
    sh = P.sheet({ title: 'Prezzo: ' + ing.nome, body: body, footer: foot, focus: inp });
  };

  /* ---------- aggiungere un piatto al menu ---------- */
  C.addSheet = function (rid, n, pastoHint, done) {
    var M = C.state.menu, rc = D.recById[rid], meal = pastoDefault(rc, pastoHint), day = 0;
    var selDay = M.giorni === 7 ? h('select.inp', { id: 'ad-day', 'aria-label': 'Giorno', onchange: function () { day = +this.value; } },
      GIORNI.map(function (g, i) { return h('option', { value: i }, g); })) : null;
    var seg = h('div.seg', { role: 'group', 'aria-label': 'Pasto' }, ['C', 'P', 'D'].map(function (m) {
      return h('button', { type: 'button', 'data-m': m, 'aria-pressed': m === meal ? 'true' : 'false', onclick: function () {
        meal = m; [].forEach.call(seg.children, function (b) { b.setAttribute('aria-pressed', b.dataset.m === meal ? 'true' : 'false'); });
      } }, C.PASTI[m]);
    }));
    var body = h('div.stack-s', h('p', rc.nome + ', ' + n + (n === 1 ? ' porzione' : ' porzioni') + '.'),
      selDay ? h('div', h('label.flabel', { for: 'ad-day' }, 'Giorno'), selDay) : h('p.small.muted', 'Va nel menu del giorno.'),
      h('div', h('span.flabel', 'Pasto'), seg));
    var sh = P.sheet({ title: 'Aggiungi al menu', body: body, footer: [
      h('button.btn.sec', { type: 'button', onclick: function () { sh.close(); } }, 'Annulla'),
      h('button.btn.pri', { type: 'button', 'data-act': 'aggiungi-ok', onclick: function () {
        C.addEntry(rid, n, day, meal); sh.close(); P.toast('Aggiunto al menu: ' + C.PASTI[meal].toLowerCase() + (M.giorni === 7 ? ', ' + GIORNI[day].toLowerCase() : '') + '.');
        if (done) P.whenIdle(done);
      } }, 'Aggiungi')] });
  };
  C.addEntry = function (rid, n, d, m) {
    var M = C.state.menu, v = { rid: rid, n: n, d: M.giorni === 7 ? d : 0, m: m }, f = C.activeFilters();
    if (f.length) v.f = f;
    M.voci.push(v); C.save();
  };
  C.menuVisible = function () { var m = C.state.menu; return m.voci.filter(function (v) { return v.d < m.giorni; }); };

  /* ---------- home: scorciatoie a menu e spesa ---------- */
  C.homeExtra = function () {
    var vis = C.menuVisible(), st = C.state, desc1, desc2;
    if (vis.length) {
      var sp = E.shopping(vis, st.settings, C.fridgeObj(), C.ctx(), C.settingsFor);
      desc1 = vis.length + (vis.length === 1 ? ' piatto' : ' piatti') + (st.menu.giorni === 7 ? ' nella settimana' : ' nel menu del giorno');
      desc2 = sp.lines.length ? sp.lines.length + (sp.lines.length === 1 ? ' ingrediente' : ' ingredienti') + ' da comprare, circa ' + C.eur(sp.total) : 'Hai già tutto in casa';
    } else { desc1 = 'Crea un menu per il giorno o per la settimana.'; desc2 = 'La lista si prepara dal tuo menu.'; }
    return [h('div.hq', 'Menu e spesa'), h('div.tiles',
      h('button.tile', { type: 'button', 'data-nav': 'menu', onclick: function () { C.go('#/menu'); } },
        h('span.ti', ico('calendar')), h('span', h('b', 'Il mio menu'), h('span.d', desc1)), h('span.go', ico('chev'))),
      h('button.tile', { type: 'button', 'data-nav': 'spesa', onclick: function () { C.go('#/spesa'); } },
        h('span.ti', ico('cart')), h('span', h('b', 'La spesa'), h('span.d', desc2)), h('span.go', ico('chev'))))];
  };

  /* =================== DAMMI IDEE =================== */
  C.seedN = Date.now() % 90000;
  C.ideeState = { shown: 8, seed: C.nextSeed(), frigo: null };
  C.routes.idee = function (r) {
    var p = r.a; if (!C.PASTI[p]) { C.go('#/', true); return; }
    C.cleanFridge();
    var st = C.state, f = st.filters, S = C.ideeState, slot = parseSlot(r.q.slot), M = st.menu;
    S.shown = 8;
    var box = h('div'), summ = h('span.fcount');
    function useFridge() { return S.frigo === null ? st.fridge.ids.length > 0 : !!S.frigo; }
    var filterCount = function () { return (f.maxMin ? 1 : 0) + (f.kcalMax ? 1 : 0) + (f.budget ? 1 : 0) + (f.golose ? 1 : 0) + (f.veg ? 1 : 0) + (f.vegan ? 1 : 0) + (f.gf ? 1 : 0) + (f.lf ? 1 : 0); };
    function setF(k, v) { f[k] = v; if (k === 'vegan' && v) f.veg = true; if (k === 'veg' && !v) f.vegan = false; C.save(); S.shown = 8; syncFilters(); draw(); }

    var segTempo = h('div.seg', { role: 'group', 'aria-label': 'Tempo massimo' }, [[0, 'Tutti'], [15, 'Fino a 15 min'], [30, 'Fino a 30 min']].map(function (o) {
      return h('button', { type: 'button', 'data-v': o[0], onclick: function () { setF('maxMin', o[0]); } }, o[1]);
    }));
    var selK = h('select.inp', { id: 'ik', 'aria-label': 'Calorie massime a porzione', onchange: function () { setF('kcalMax', parseInt(this.value, 10) || 0); } },
      [[0, 'Nessun limite'], [300, 'Fino a 300 kcal a porzione'], [400, 'Fino a 400 kcal a porzione'], [500, 'Fino a 500 kcal a porzione'], [600, 'Fino a 600 kcal a porzione'], [800, 'Fino a 800 kcal a porzione']].map(function (o) { return h('option', { value: o[0] }, o[1]); }));
    var selB = h('select.inp', { id: 'ib', 'aria-label': 'Costo massimo a porzione', onchange: function () { setF('budget', parseInt(this.value, 10) || 0); } },
      [[0, 'Nessun limite'], [1, 'Fino a 1 € a porzione'], [2, 'Fino a 2 € a porzione'], [3, 'Fino a 3 € a porzione'], [5, 'Fino a 5 € a porzione']].map(function (o) { return h('option', { value: o[0] }, o[1]); }));
    var chkG = h('input', { type: 'checkbox', onchange: function () { setF('golose', this.checked); } });
    var chkF = h('input', { type: 'checkbox', 'data-opt': 'frigo', onchange: function () { S.frigo = this.checked; S.shown = 8; draw(); } });
    var dietBtns = [['veg', 'Vegetariano'], ['vegan', 'Vegano'], ['gf', 'Senza glutine'], ['lf', 'Senza lattosio']].map(function (o) {
      return h('button.tog', { type: 'button', 'data-f': o[0], onclick: function () { setF(o[0], !f[o[0]]); } }, o[1]);
    });
    function syncFilters() {
      [].forEach.call(segTempo.children, function (b) { b.setAttribute('aria-pressed', (+b.dataset.v === f.maxMin) ? 'true' : 'false'); });
      selK.value = String(f.kcalMax); selB.value = String(f.budget); chkG.checked = f.golose;
      dietBtns.forEach(function (b) { b.setAttribute('aria-pressed', f[b.dataset.f] ? 'true' : 'false'); });
      var n = filterCount(); summ.textContent = n ? n + (n === 1 ? ' attivo' : ' attivi') : 'nessuno attivo';
      chkF.checked = useFridge(); chkF.disabled = st.fridge.ids.length === 0;
    }
    var filters = h('details.filters', { 'data-filters': '' },
      h('summary', ico('sliders'), 'Filtri ', h('span.muted.small', summ), ico('chev')),
      h('div.fbody',
        h('label.check', chkF, h('span', 'Tieni conto di quello che ho in frigo', h('small', 'Prima le ricette che usano i tuoi ingredienti. Senza frigo, parti da zero.'))),
        h('div', h('span.flabel', 'Tempo'), segTempo),
        h('div', h('label.flabel', { for: 'ik' }, 'Calorie massime'), selK),
        h('div', h('label.flabel', { for: 'ib' }, 'Costo massimo'), selB),
        h('label.check', chkG, h('span', 'Mostra anche le ricette golose', h('small', 'Di base vedi solo quelle equilibrate.'))),
        h('div', h('span.flabel', 'Solo per questa ricerca'), h('div.chips', dietBtns))));

    function seasonNote() {
      var m = C.month(), u = E.userFrom(st.settings);
      var list = D.ingList.filter(function (i) { return E.isSeasonal(i) && E.inSeason(i, m) && (i.gruppo === 'verdura' || i.gruppo === 'frutta') && !E.excludeReason(i, u); })
        .map(function (i) { return i.nome.toLowerCase(); }).sort();
      if (!list.length) return null;
      return h('div.note.blue', { 'data-note': 'stagione' }, ico('leaf'), h('span', h('b', 'A ' + E.MESI[m - 1] + ' sono di stagione: '), list.slice(0, 10).join(', ') + (list.length > 10 ? ' e altri ' + (list.length - 10) : '') + '.'));
    }
    var eff, ctx, month;
    function card(it) {
      var rc = it.r, g = it.label.tipo === 'G', n = st.settings.persone;
      var fr = useFridge() ? C.fridgeObj() : E.fridgeOf([], []);
      var buy = E.shopping([{ rid: rc.id, n: n }], eff, fr, ctx);
      var href = '#/ricetta/' + rc.id + '?p=' + p + '&src=idee';
      var why = g ? it.label.motivi.slice(0, 2).join('. ') : it.label.positivi.join(', ');
      var open = function (e) { e.preventDefault(); C.go(href); };
      return h('article.card' + (g ? '.g' : ''), { 'data-id': rc.id },
        h('div.row1',
          g ? h('span.pill.go', ico('heart'), 'Golosa') : h('span.pill.eq', ico('leaf'), 'Equilibrata'),
          h('span', ico('clock'), ' ' + rc.min + ' min'),
          h('span', ico('flame'), ' ' + Math.round(it.n.kcal) + ' kcal a porzione'),
          h('span.cost', { 'data-cost': '' }, C.eur(it.cost) + ' a porzione'),
          h('span', C.PORTATA[rc.portata])),
        h('h3', h('a.cardlink', { href: href, onclick: open }, rc.nome)),
        it.seas['in'].length ? h('p.line', ico('leaf'), ' Di stagione: ' + names(it.seas['in'], 3)) : null,
        it.seas.out.length ? h('p.line.out', ico('warn'), ' Fuori stagione: ' + names(it.seas.out, 3)) : null,
        buy.lines.length
          ? h('p.line.miss', ico('cart'), ' Da comprare: ', h('b', buy.lines.length + (buy.lines.length === 1 ? ' ingrediente' : ' ingredienti')), ', circa ' + C.eur(buy.total))
          : h('p.line', ico('check'), ' Hai già tutto'),
        h('p.why', why),
        h('div.cardfoot',
          h('a.btn.sec.sm', { href: href, onclick: open }, 'Vedi la ricetta'),
          h('button.btn.pri.sm', { type: 'button', 'data-act': 'aggiungi', onclick: function () {
            if (slot) { C.addEntry(rc.id, M.persone, slot.d, slot.m); P.toast('Aggiunto al menu.'); C.goBack('#/menu'); }
            else C.addSheet(rc.id, n, p, null);
          } }, ico('plus'), slot ? 'Metti nel menu' : 'Aggiungi al menu')));
    }
    function draw() {
      eff = C.effSettings(); ctx = C.ctx(); month = C.month();
      var res = E.ideas({ pasto: p, settings: eff, fridge: useFridge() ? C.fridgeObj() : null, useFridge: useFridge(), ctx: ctx, month: month, seed: S.seed,
        maxMin: f.maxMin || 0, kcalMax: f.kcalMax || 0, golose: f.golose, budgetPP: f.budget || 0, limit: 120 });
      var items = res.items, kids = [];
      kids.push(h('p.sumline', { 'data-sum': '' }, h('b', res.total + (res.total === 1 ? ' idea' : ' idee')), ' per ' + (p === 'C' ? 'la colazione' : p === 'P' ? 'il pranzo' : 'la cena') + '.',
        slot ? ' Stai scegliendo per il menu: ' + (M.giorni === 7 ? GIORNI[slot.d].toLowerCase() + ', ' : '') + C.PASTI[slot.m].toLowerCase() + '.' : ''));
      if (!items.length) {
        kids.push(h('div.empty', { 'data-empty': '' }, h('h2', 'Nessuna idea con questi filtri'),
          h('p.muted', 'Togli qualche filtro o controlla le esclusioni nelle impostazioni.'),
          h('button.btn.pri', { type: 'button', onclick: function () { f.maxMin = 0; f.kcalMax = 0; f.budget = 0; f.golose = false; f.veg = f.vegan = f.gf = f.lf = false; C.save(); syncFilters(); draw(); } }, 'Togli i filtri')));
      } else {
        kids.push(h('div.cards', { 'data-list': 'idee' }, items.slice(0, S.shown).map(card)));
        var acts = [];
        if (items.length > S.shown) acts.push(h('button.btn.sec', { type: 'button', 'data-act': 'altre', onclick: function () { S.shown += 8; draw(); } }, 'Mostra altre idee'));
        acts.push(h('button.btn.ghost', { type: 'button', 'data-act': 'rimescola', onclick: function () { S.seed = C.nextSeed(); S.shown = 8; draw(); window.scrollTo(0, 0); } }, ico('shuffle'), 'Rimescola'));
        kids.push(h('div.stack-s', { style: 'margin-top:14px' }, acts));
      }
      kids.push(h('p.small.muted', { style: 'margin-top:18px' }, 'Costi e calorie sono stime per una porzione. Controlla sempre le etichette dei prodotti se hai allergie.'));
      box.replaceChildren.apply(box, kids);
    }
    syncFilters(); draw();
    C.show(C.screen({ key: 'idee', title: C.PASTI[p] + ': idee', back: slot ? '#/menu' : '#/strada/' + p, body: h('div.stack', seasonNote(), filters, box) }));
  };

  /* =================== MENU =================== */
  C.routes.menu = function () {
    var st = C.state, M = st.menu, box = h('div');
    function generate() {
      var run = function () {
        var en = E.makeMenu({ settings: st.settings, ctx: C.ctx(), month: C.month(), seed: C.nextSeed(), days: M.giorni, persone: M.persone, golose: st.filters.golose });
        if (!en.length) { P.toast('Con le tue esclusioni non riesco a creare un menu. Controlla le impostazioni.'); return; }
        M.voci = en; st.spesa.fatti = []; C.save(); draw();
      };
      if (M.voci.length) P.confirm({ title: 'Creare un nuovo menu?', text: 'Il menu che hai ora viene sostituito.', ok: 'Crea nuovo menu' }).then(function (ok) { if (ok) run(); });
      else run();
    }
    function setGiorni(g) {
      if (g === M.giorni) return;
      var apply = function () { M.giorni = g; M.voci = M.voci.filter(function (v) { return v.d < g; }); C.save(); draw(); };
      if (g === 1 && M.voci.some(function (v) { return v.d > 0; })) P.confirm({ title: 'Passare al menu del giorno?', text: 'Tengo solo il lunedì. Gli altri giorni vengono tolti dal menu.', ok: 'Passa al giorno' }).then(function (ok) { if (ok) apply(); });
      else apply();
    }
    function setPersone(v) { M.persone = Math.max(1, Math.min(12, v)); M.voci.forEach(function (x) { x.n = M.persone; }); C.save(); draw(); }
    function reroll(v) {
      var rc = D.recById[v.rid], side = rc.portata === 'v';
      var portate = side ? ['v'] : (v.m === 'C' ? ['b'] : (v.m === 'P' ? ['1', 'u', '2'] : ['2', 'u', '1']));
      var res = E.ideas({ pasto: side ? 'P' : v.m, portate: portate, settings: C.settingsFor(v), ctx: C.ctx(), month: C.month(), seed: C.nextSeed(), limit: 30, golose: st.filters.golose });
      var inMenu = {}; M.voci.forEach(function (x) { inMenu[x.rid] = 1; });
      var c = res.items.filter(function (it) { return !inMenu[it.r.id]; })[0];
      if (!c) { P.toast('Non ho altre alternative per questo pasto.'); return; }
      v.rid = c.r.id; C.save(); draw();
    }
    function draw() {
      var vis = C.menuVisible(), fr = C.fridgeObj(), ctx = C.ctx(), kids = [];
      segG.setAttribute('data-giorni', M.giorni);
      [].forEach.call(segG.children, function (b) { b.setAttribute('aria-pressed', (+b.dataset.g === M.giorni) ? 'true' : 'false'); });
      pOut.textContent = M.persone; pMinus.disabled = M.persone <= 1; pPlus.disabled = M.persone >= 12;
      genBtn.replaceChildren(ico('shuffle'), vis.length ? 'Crea un altro menu' : 'Crea un menu');
      clearBtn.hidden = !vis.length; cta.disabled = !vis.length;
      cta.replaceChildren(ico('cart'), 'Vedi la lista della spesa');
      var infos = vis.map(function (v) { return E.entryInfo(v, C.settingsFor(v), fr, ctx); });
      if (vis.length) {
        var sp = E.shopping(vis, st.settings, fr, ctx, C.settingsFor);
        kids.push(h('div.box.sumbox', { 'data-summary': '' },
          h('div.sumrow', h('span', 'Costo dei piatti'), h('b', C.eur(sp.recipeCost))),
          h('p.small.muted', 'Calcolato sulle quantità usate, per ' + sp.portions + (sp.portions === 1 ? ' porzione' : ' porzioni') + '.'),
          h('div.sumrow', h('span', 'Spesa da fare'), h('b', C.eur(sp.total))),
          h('p.small.muted', 'Con le confezioni intere, senza quello che hai in frigo e in dispensa.')));
      }
      for (var d = 0; d < M.giorni; d++) {
        var rows = [], kc = 0, cost = 0;
        ['C', 'P', 'D'].forEach(function (m) {
          var list = [];
          vis.forEach(function (v, i) { if (v.d === d && v.m === m) list.push({ v: v, info: infos[i] }); });
          var blocks = list.map(function (x) {
            var v = x.v, inf = x.info;
            if (!inf) return h('div.mrow.bad', { 'data-rid': v.rid }, h('div.mname', D.recById[v.rid].nome), h('p.small.muted', 'Contiene un ingrediente che hai escluso.'),
              h('div.macts', h('button.btn.ghost.sm', { type: 'button', onclick: function () { M.voci.splice(M.voci.indexOf(v), 1); C.save(); draw(); } }, ico('trash'), 'Togli')));
            kc += inf.n.kcal; cost += inf.cost;
            var href = '#/ricetta/' + v.rid + '?p=' + v.m + '&n=' + v.n + '&src=menu';
            return h('div.mrow', { 'data-rid': v.rid },
              h('a.mname', { href: href, onclick: function (e) { e.preventDefault(); C.go(href); } }, inf.r.nome),
              h('div.mmeta', inf.label.tipo === 'G' ? h('span.pill.go', ico('heart'), 'Golosa') : h('span.pill.eq', ico('leaf'), 'Equilibrata'),
                h('span', Math.round(inf.n.kcal) + ' kcal'), h('span', C.eur(inf.cost) + ' a porzione'), h('span', v.n + (v.n === 1 ? ' porzione' : ' porzioni'))),
              h('div.macts',
                h('button.btn.ghost.sm', { type: 'button', 'data-act': 'cambia', onclick: function () { reroll(v); } }, ico('swap'), 'Cambia'),
                h('button.btn.ghost.sm', { type: 'button', 'data-act': 'togli', 'aria-label': 'Togli ' + inf.r.nome, onclick: function () { M.voci.splice(M.voci.indexOf(v), 1); C.save(); draw(); } }, ico('trash'), 'Togli')));
          });
          rows.push(h('div.meal', { 'data-meal': m }, h('h3', C.PASTI[m]), blocks,
            h('button.btn.ghost.sm', { type: 'button', 'data-act': 'scegli', onclick: function () { C.go('#/idee/' + m + '?slot=' + d + '-' + m); } }, ico('plus'), list.length ? 'Aggiungi altro' : 'Scegli un piatto')));
        });
        kids.push(h('section.day', { 'data-day': d },
          h('div.grp-h', h('h2', M.giorni === 7 ? GIORNI[d] : 'Menu del giorno'),
            kc ? h('span.n', { 'data-daysum': '' }, Math.round(kc) + ' kcal, ' + C.eur(cost) + ' a persona') : null),
          kc && kc < 1000 ? h('p.small.muted', { 'data-light': '' }, 'Giornata leggera: pane, frutta e spuntini non sono nel menu. Aggiungili se hai fame.') : null, rows));
      }
      if (vis.length) kids.push(h('p.small.muted', { style: 'margin-top:16px' }, 'I totali sommano una porzione di ogni piatto del menu, senza pane, frutta, spuntini e bevande. Non sono un obiettivo da raggiungere: servono a confrontare un giorno con l\'altro.'));
      else kids.unshift(h('div.empty', { 'data-empty': '' }, h('h2', 'Il menu è vuoto'),
        h('p.muted', 'Premi «Crea un menu» e te lo preparo. Oppure scegli i piatti uno per uno da «Dammi idee» o dalle ricette.')));
      box.replaceChildren.apply(box, kids);
    }
    var segG = h('div.seg', { role: 'group', 'aria-label': 'Durata del menu' }, [[1, 'Giorno'], [7, 'Settimana']].map(function (o) {
      return h('button', { type: 'button', 'data-g': o[0], onclick: function () { setGiorni(o[0]); } }, o[1]);
    }));
    var pOut = h('output', { 'aria-live': 'polite' });
    var pMinus = h('button', { type: 'button', 'aria-label': 'Meno persone', onclick: function () { setPersone(M.persone - 1); } }, ico('minus'));
    var pPlus = h('button', { type: 'button', 'aria-label': 'Più persone', onclick: function () { setPersone(M.persone + 1); } }, ico('plus'));
    var genBtn = h('button.btn.pri.block', { type: 'button', 'data-act': 'crea', onclick: generate });
    var clearBtn = h('button.btn.sec.block', { type: 'button', 'data-act': 'svuota', onclick: function () {
      P.confirm({ title: 'Svuotare il menu?', text: 'Tolgo tutti i piatti dal menu.', ok: 'Svuota', danger: true }).then(function (ok) { if (ok) { M.voci = []; st.spesa.fatti = []; C.save(); draw(); } });
    } }, ico('trash'), 'Svuota il menu');
    var cta = h('button.btn.pri', { type: 'button', 'data-act': 'spesa', onclick: function () { C.go('#/spesa'); } });
    var top = h('div.box.stack-s',
      h('div.ctl', h('span.flabel', 'Durata'), segG),
      h('div.ctl', h('span.flabel', 'Persone'), h('div.stepper', pMinus, pOut, pPlus)),
      genBtn, clearBtn);
    draw();
    C.show(C.screen({ key: 'menu', title: 'Il mio menu', back: '#/', body: h('div.stack', top, box), foot: cta }), { foot: true });
  };

  /* =================== SPESA =================== */
  C.routes.spesa = function () {
    var st = C.state, vis = C.menuVisible();
    if (!vis.length) {
      C.show(C.screen({ key: 'spesa', title: 'La spesa', back: '#/', body: h('div.empty', { 'data-empty': '' }, h('h2', 'Non c\'è niente da comprare'),
        h('p.muted', 'La lista si prepara dal tuo menu. Crea un menu o aggiungi dei piatti.'),
        h('div.stack-s', h('button.btn.pri', { type: 'button', onclick: function () { C.go('#/menu'); } }, 'Vai al menu'),
          h('button.btn.sec', { type: 'button', onclick: function () { C.go('#/'); } }, 'Scegli un pasto'))) }));
      return;
    }
    var ctx = C.ctx(), sp = E.shopping(vis, st.settings, C.fridgeObj(), ctx, C.settingsFor);
    var valid = {}; sp.lines.forEach(function (l) { valid[l.id] = 1; });
    st.spesa.fatti = st.spesa.fatti.filter(function (id) { return valid[id]; });
    var done = {}; st.spesa.fatti.forEach(function (id) { done[id] = 1; });
    var sumTot = h('b'), sumLeft = h('b'), sumCnt = h('span');
    function updateSum() {
      var left = 0; sp.lines.forEach(function (l) { if (!done[l.id]) left += l.plan.cost; });
      sumTot.textContent = C.eur(sp.total); sumLeft.textContent = C.eur(left);
      sumCnt.textContent = st.spesa.fatti.length + ' di ' + sp.lines.length + ' presi';
    }
    function toggle(id, on) {
      st.spesa.fatti = st.spesa.fatti.filter(function (x) { return x !== id; });
      if (on) st.spesa.fatti.push(id);
      done = {}; st.spesa.fatti.forEach(function (x) { done[x] = 1; });
      C.save(); updateSum();
      var li = document.querySelector('li.srow[data-ing="' + id + '"]'); if (li) li.classList.toggle('done', !!on);
    }
    function row(l) {
      var ing = C.ing(l.id), p = l.plan, m = C.month();
      var cb = h('input', { type: 'checkbox', 'data-ing': l.id, checked: done[l.id] ? true : null, onchange: function () { toggle(l.id, this.checked); } });
      var sub = ['Servono ' + C.fmtQty(ing, l.needG) + (p.leftG >= 5 ? ', ti avanzano circa ' + qty(l.id, p.leftG) : '')];
      var out = E.isSeasonal(ing) && !E.inSeason(ing, m);
      return h('li.srow' + (done[l.id] ? '.done' : ''), { 'data-ing': l.id },
        h('label.check', cb, h('span', h('b.snm', ing.nome), h('small.sq', C.buyText(l.id, p)), h('small', sub.join('')),
          out ? h('small.out', 'Fuori stagione: di solito ' + E.seasonText(ing)) : null)),
        h('button.pricebtn', { type: 'button', 'data-act': 'prezzo', 'aria-label': 'Costo stimato ' + C.eur(p.cost) + '. Cambia il prezzo di ' + ing.nome,
          onclick: function () { C.editPrice(l.id, function () { C.render(); }); } }, C.eur(p.cost)));
    }
    var sections = [], byRep = {};
    sp.lines.forEach(function (l) { (byRep[l.rep] = byRep[l.rep] || []).push(l); });
    D.reparti.forEach(function (x) {
      var ls = byRep[x[0]]; if (!ls) return;
      sections.push(h('section.rep', { 'data-rep': x[0] }, h('div.grp-h', h('h2', x[1]), h('span.n', ls.length)), h('ul.shop', ls.map(row))));
    });
    var extra = [];
    if (sp.have.length) extra.push(h('details.more', { 'data-have': '' }, h('summary', 'Hai già in frigo (' + sp.have.length + ')'),
      h('ul.plainl', sp.have.map(function (x) { return h('li', h('b', C.name(x.id)), ' ' + C.fmtQty(C.ing(x.id), x.needG) + ' in tutto'); })),
      h('p.small.muted', 'Controlla che le quantità bastino per tutti i piatti.')));
    if (sp.staples.length) extra.push(h('details.more', { 'data-staples': '' }, h('summary', 'Dalla tua dispensa (' + sp.staples.length + ')'),
      h('ul.plainl', sp.staples.map(function (x) { return h('li', h('b', C.name(x.id)), ' ' + C.fmtQty(C.ing(x.id), x.needG)); })),
      h('p.small.muted', 'Non li metto in lista perché li hai sempre in casa. Puoi cambiare la dispensa nelle impostazioni.')));
    function listText() {
      var out = ['Lista della spesa'];
      D.reparti.forEach(function (x) {
        var ls = byRep[x[0]]; if (!ls) return;
        out.push('', x[1] + ':');
        ls.forEach(function (l) { out.push('- ' + C.name(l.id) + ': ' + C.buyText(l.id, l.plan)); });
      });
      out.push('', 'Spesa stimata: ' + C.eur(sp.total));
      return out.join('\n');
    }
    function share() {
      var t = listText();
      if (navigator.share) { navigator.share({ title: 'Lista della spesa', text: t }).catch(function () {}); return; }
      copyText(t).then(function () { P.toast('Lista copiata. Incollala dove vuoi.'); }, function () { P.toast('Non riesco a copiare la lista.'); });
    }
    updateSum();
    var hid = sp.hidden.length ? h('div.note', ico('warn'), h('span', sp.hidden.length + (sp.hidden.length === 1 ? ' piatto del menu contiene' : ' piatti del menu contengono') + ' ingredienti che hai escluso e non sono nella lista. Toglili dal ',
      h('a', { href: '#/menu', onclick: function (e) { e.preventDefault(); C.go('#/menu'); } }, 'menu'), '.')) : null;
    var body = h('div.stack',
      h('div.box.sumbox', { 'data-summary': '' },
        h('div.sumrow', h('span', 'Spesa stimata'), sumTot),
        h('div.sumrow', h('span', 'Ancora da prendere'), sumLeft),
        h('p.small.muted', sumCnt, ' · ' + sp.recipes + (sp.recipes === 1 ? ' piatto' : ' piatti') + ', ' + sp.portions + (sp.portions === 1 ? ' porzione' : ' porzioni') + '. Costo delle quantità usate: ' + C.eur(sp.recipeCost) + '.')),
      hid,
      sp.lines.length ? h('div.stack', sections) : h('div.note.blue', ico('check'), h('span', 'Hai già tutto quello che serve tra frigo e dispensa.')),
      extra,
      h('div.stack-s',
        sp.lines.length ? h('button.btn.sec.block', { type: 'button', 'data-act': 'condividi', onclick: share }, ico('share'), 'Condividi la lista') : null,
        st.spesa.fatti.length ? h('button.btn.ghost.block', { type: 'button', 'data-act': 'togli-segni', onclick: function () { st.spesa.fatti = []; C.save(); C.render(); } }, 'Togli tutti i segni') : null),
      h('p.small.muted', 'I prezzi sono medie indicative e li puoi cambiare: tocca il prezzo di un ingrediente. Ogni ingrediente è contato a confezione intera o a peso, come lo compri.'));
    C.show(C.screen({ key: 'spesa', title: 'La spesa', back: '#/menu', body: body }));
  };

  /* =================== PREZZI (sezione delle impostazioni) =================== */
  C.secPrezzi = function () {
    var st = C.state, s = st.settings, chipsBox = h('div');
    var seg = h('div.chips', { role: 'group', 'aria-label': 'Livello dei prezzi' }, [['discount', 'Discount'], ['standard', 'Supermercato'], ['alto', 'Negozio di quartiere o bio']].map(function (o) {
      return h('button.tog', { type: 'button', 'data-liv': o[0], 'aria-pressed': s.livello === o[0] ? 'true' : 'false', onclick: function () {
        s.livello = o[0]; C.save(); [].forEach.call(seg.children, function (b) { b.setAttribute('aria-pressed', b.dataset.liv === s.livello ? 'true' : 'false'); });
      } }, o[1]);
    }));
    function drawChips() {
      var ids = Object.keys(st.prezzi).sort(function (a, b) { return C.name(a).localeCompare(C.name(b), 'it'); });
      if (!ids.length) { chipsBox.replaceChildren(h('p.small.muted', 'Nessun prezzo cambiato.')); return; }
      chipsBox.replaceChildren(h('ul.chips', ids.map(function (id) {
        return h('li.chip', { 'data-id': id },
          h('button.chipbtn', { type: 'button', 'aria-label': 'Cambia il prezzo di ' + C.name(id), onclick: function () { C.editPrice(id, drawChips); } }, C.name(id) + ' ' + C.eur(st.prezzi[id]) + ' al ' + C.unitLabel(id)),
          h('button.cb', { type: 'button', 'aria-label': 'Ripristina il prezzo di ' + C.name(id), onclick: function () { delete st.prezzi[id]; C.save(); drawChips(); } }, ico('close')));
      })));
    }
    var picker = C.picker({ label: 'Ingrediente di cui cambiare il prezzo', placeholder: 'Cerca un ingrediente', addLabel: 'Cambia prezzo',
      onPick: function (ing) { C.editPrice(ing.id, drawChips); return true; } });
    drawChips();
    return h('section.box', { id: 'sec-prezzi' }, h('h2.sect-h', 'Prezzi'),
      h('p.muted.small', 'Servono per il costo delle ricette e per la lista della spesa. Sono medie italiane indicative: scegli dove fai la spesa e correggi i singoli ingredienti.'),
      h('div', { style: 'margin:10px 0' }, seg),
      h('h3', { style: 'margin:14px 0 8px' }, 'Prezzi che hai cambiato'), chipsBox,
      h('div', { style: 'margin-top:10px' }, picker));
  };
})(window);
