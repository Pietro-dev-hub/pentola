/* YouPot: schermate Ricetta, Cucina, Impostazioni, Introduzione e avvio. */
(function (w) {
  'use strict';
  var P = w.P, h = P.h, ico = P.ico, E = w.PentolaEngine, C = P.core, D = E.data();

  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function plainAllerg(a) { return C.allergLabel(a).replace(/ \(.*\)/, '').toLowerCase(); }
  function reasonText(why) {
    if (why.indexOf('allergia: ') === 0) return 'allergia a ' + plainAllerg(why.slice(10));
    if (why === 'ingrediente escluso') return 'l\'hai escluso';
    if (why === 'gruppo escluso' || why === 'categoria esclusa') return 'categoria che hai escluso';
    return why;
  }

  /* =================== RICETTA =================== */
  C.routes.ricetta = function (r) {
    var rc = D.recById[r.a], p = C.PASTI[r.q.p] ? r.q.p : null;
    var back = r.q.src === 'menu' ? '#/menu' : (r.q.src === 'idee' && p ? '#/idee/' + p : (p ? '#/risultati/' + p : '#/'));
    if (!rc) {
      C.show(C.screen({ key: 'ricetta', title: 'Ricetta', back: back, body: h('div.empty', h('h2', 'Ricetta non trovata'), h('button.btn.pri', { type: 'button', onclick: function () { C.go('#/', true); } }, 'Torna alla home')) }));
      return;
    }
    C.cleanFridge();
    var staples = E.stapleSet(C.state.settings.dispensa);
    var ev = E.evaluate(rc, E.userFrom(C.effSettings()), C.fridgeObj(), staples);
    if (ev.hidden) {
      var names = ev.why.map(function (x) { return C.name(x.id).toLowerCase(); });
      C.show(C.screen({ key: 'ricetta', title: 'Ricetta', back: back, body: h('div.empty', h('h2', rc.nome),
        h('p.muted', 'Questa ricetta contiene ' + names.join(', ') + ', che hai escluso, e non ha alternative. Per questo non te la propongo.'),
        h('button.btn.pri', { type: 'button', onclick: function () { C.go('#/impostazioni'); } }, 'Vedi le esclusioni')) }));
      return;
    }
    var nu = E.nutr(ev.used, rc.porz, rc), L = E.label(nu, rc, ev.used);
    var n = clamp(parseInt(r.q.n, 10) || C.state.settings.persone, 1, 12);
    var ingBox = h('div'), nOut = h('output', { 'aria-live': 'polite' }), ingTitle = h('h2');
    var minus = h('button', { type: 'button', 'aria-label': 'Meno porzioni', 'data-act': 'meno', onclick: function () { setN(n - 1); } }, ico('minus'));
    var plus = h('button', { type: 'button', 'aria-label': 'Più porzioni', 'data-act': 'piu', onclick: function () { setN(n + 1); } }, ico('plus'));
    function setN(v) { n = clamp(v, 1, 12); drawIng(); drawCost(); }
    var costBox = h('div.box', { 'data-costbox': '' });
    function nm(ids) { return ids.map(function (i) { return C.name(i).toLowerCase(); }).join(', '); }
    function drawCost() {
      var ctx = C.ctx(), tot = E.costOf(E.scaleUsed(ev.used, rc.porz, n), ctx);
      var sp = E.shopping([{ rid: rc.id, n: n }], C.effSettings(), C.fridgeObj(), ctx), seas = E.seasonOf(ev.used, C.month());
      costBox.replaceChildren.apply(costBox, [h('h2', 'Costo stimato'),
        h('div.costline', h('b.big', { 'data-cost': '' }, C.eur(tot)), h('span', ' per ' + n + (n === 1 ? ' porzione' : ' porzioni') + ', ' + C.eur(tot / n) + ' a porzione')),
        h('p.small.muted', { style: 'margin:6px 0 0' }, 'Calcolato sulle quantità che usi, con prezzi medi indicativi. Puoi cambiarli in Impostazioni.'),
        sp.lines.length ? h('p.small', { style: 'margin:8px 0 0' }, ico('cart'), ' Da comprare: ', h('b', C.eur(sp.total)), ' (' + sp.lines.length + (sp.lines.length === 1 ? ' ingrediente' : ' ingredienti') + ', confezioni intere)') : null,
        seas['in'].length ? h('p.small', { style: 'margin:8px 0 0' }, ico('leaf'), ' Di stagione: ' + nm(seas['in']) + '.') : null,
        seas.out.length ? h('p.small', { style: 'margin:8px 0 0' }, ico('warn'), ' Fuori stagione: ' + nm(seas.out) + '. Costano di più e hanno meno sapore.') : null].filter(Boolean));
    }

    function subNote(it) {
      if (!it.from) return null;
      var origins = [], notes = [];
      ev.subs.filter(function (x) { return x.to === it.id; }).forEach(function (s0) {
        /* risalgo la catena fino all'ingrediente originale della ricetta */
        var id = s0.from, reasons = [s0.why], guard = 0, s;
        while (guard++ < 4) { s = ev.subs.filter(function (x) { return x.to === id; })[0]; if (!s) break; reasons.push(s.why); id = s.from; }
        if (origins.indexOf(id) < 0) origins.push(id);
        reasons.forEach(function (w) { var t = w === 'frigo' ? 'usi quello che hai in frigo' : reasonText(w); if (notes.indexOf(t) < 0) notes.push(t); });
      });
      if (!origins.length) return null;
      notes.sort(function (a, b) { return (a.indexOf('usi quello') === 0 ? 1 : 0) - (b.indexOf('usi quello') === 0 ? 1 : 0); });
      return 'Al posto di ' + origins.map(function (x) { return C.name(x).toLowerCase(); }).join(' e ') + (notes.length ? ' (' + notes.join('; ') + ')' : '');
    }
    function drawIng() {
      nOut.textContent = n; minus.disabled = n <= 1; plus.disabled = n >= 12;
      ingTitle.textContent = 'Ingredienti per ' + n + (n === 1 ? ' porzione' : ' porzioni');
      var used = E.scaleUsed(ev.used, rc.porz, n), f = n / rc.porz, rows = [];
      used.forEach(function (it) {
        var ing = C.ing(it.id), stt = '', cls = '';
        if (staples[it.id]) stt = 'in dispensa';
        else if (ev.have.indexOf(it.id) >= 0) { stt = 'in frigo'; cls = 'have'; }
        else if (ev.missing.indexOf(it.id) >= 0) { stt = 'da comprare'; cls = 'miss'; }
        var sn = subNote(it);
        rows.push(h('li' + (it.opt ? '.optl' : ''), { 'data-ing': it.id, 'data-st': cls || (stt ? 'disp' : '') },
          h('span.q', C.fmtQty(ing, it.g)),
          h('span.nm', ing.nome + (it.opt ? ' (facoltativo)' : ''), sn ? h('span.sub', sn) : null),
          stt ? h('span.st' + (cls ? '.' + cls : ''), stt) : null));
      });
      var u = E.userFrom(C.effSettings());
      rc.items.filter(function (it) { return it.opt && ev.dropped.indexOf(it.id) >= 0 && !E.excludeReason(C.ing(it.id), u); }).forEach(function (it) {
        rows.push(h('li.optl', { 'data-ing': it.id, 'data-st': 'opt' }, h('span.q', C.fmtQty(C.ing(it.id), it.g * f)), h('span.nm', C.name(it.id) + ' (facoltativo)'), h('span.st', 'a piacere')));
      });
      ingBox.replaceChildren(h('ul.ings', rows));
    }
    var al = {};
    ev.used.forEach(function (it) { C.ing(it.id).allerg.forEach(function (a) { al[a] = 1; }); });
    var alList = Object.keys(al).map(plainAllerg).sort();
    var miss = ev.missing.filter(function (x, i, a) { return a.indexOf(x) === i; }).map(C.name);

    var labelBox = h('div.labelbox.' + (L.tipo === 'G' ? 'go' : 'eq'), { 'data-label': L.tipo },
      h('div.lt', ico(L.tipo === 'G' ? 'heart' : 'leaf'), L.tipo === 'G' ? 'Golosa' : 'Equilibrata'),
      L.tipo === 'G'
        ? h('ul', L.motivi.map(function (m) { return h('li', m); }).concat([h('li', 'Va bene ogni tanto, o in porzioni più piccole.')]))
        : h('ul', L.positivi.map(function (m) { return h('li', m); }).concat(L.note.map(function (m) { return h('li', m); }))));
    var k = function (x) { return C.gfmt(x) + '\u00a0g'; };
    var nutri = h('div.nutri', { 'data-nutri': '' },
      h('div.kc', h('b', Math.round(nu.kcal)), h('span', 'kcal a porzione')),
      h('div', h('b', k(nu.P)), h('span', 'Proteine')),
      h('div', h('b', k(nu.C)), h('span', 'Carboidrati'), h('em', 'di cui zuccheri ' + k(nu.Z))),
      h('div', h('b', k(nu.G)), h('span', 'Grassi'), h('em', 'di cui saturi ' + k(nu.S))),
      h('div', h('b', k(nu.F)), h('span', 'Fibre')),
      h('div', h('b', C.nfmt(nu.Sa, 1) + '\u00a0g'), h('span', 'Sale'), nu.autoSale ? h('em', 'incluso 1 g aggiunto') : null),
      h('div', h('b', k(nu.veg + nu.frutta)), h('span', 'Verdura e frutta')));

    var meta = h('div.meta', h('span', C.PORTATA[rc.portata]), h('span', ico('clock'), rc.min + ' min'), h('span', 'Difficoltà: ' + C.DIFF[rc.diff].toLowerCase()));
    var steps = h('ol.steps', rc.passi.map(function (s) { return h('li', C.stepNodes(s).nodes); }));
    var goCook = function () { C.go('#/cucina/' + rc.id + '?' + (p ? 'p=' + p + '&' : '') + 'n=' + n); };
    var body = h('div.stack', { 'data-recipe': rc.id },
      h('div.rhead', h('h2', { style: 'font-size:1.9rem' }, rc.nome), meta),
      labelBox,
      h('div.note', ico('warn'), h('span', alList.length ? h('span', h('b', 'Contiene: '), alList.join(', '), '. ') : 'Nessuno dei 14 allergeni principali tra gli ingredienti. ', 'Controlla sempre le etichette dei prodotti confezionati.')),
      costBox,
      h('div.box', h('div', { style: 'display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap' }, h('h2', 'Porzioni'), h('div.stepper', minus, nOut, plus))),
      h('div.box', ingTitle,
        miss.length ? h('p.small', { style: 'margin:8px 0 0' }, ico('cart'), ' Da comprare: ', h('b', miss.join(', '))) : null, ingBox,
        h('p.small.muted', { style: 'margin:8px 0 0' }, 'Gli ingredienti facoltativi non sono inclusi nei valori nutrizionali.')),
      h('div.box', h('h2', 'Valori per una porzione'), nutri, h('p.small.muted', { style: 'margin:10px 0 0' }, 'Sono stime, non un consiglio medico.')),
      h('div.box', h('h2', { style: 'margin-bottom:6px' }, 'Preparazione'), steps));
    drawIng(); drawCost();
    C.show(C.screen({ key: 'ricetta', title: 'Ricetta', back: back, body: body,
      foot: [h('button.btn.sec', { type: 'button', 'data-act': 'al-menu', onclick: function () { C.addSheet(rc.id, n, p, null); } }, ico('calendar'), 'Al menu'),
        h('button.btn.pri', { type: 'button', 'data-act': 'cucina', onclick: goCook }, ico('pot'), 'Inizia a cucinare')] }), { foot: true });
  };

  /* =================== CUCINA =================== */
  C.routes.cucina = function (r) {
    var rc = D.recById[r.a], p = C.PASTI[r.q.p] ? r.q.p : null;
    var back = '#/ricetta/' + r.a + (p ? '?p=' + p : '');
    if (!rc) { C.go('#/', true); return; }
    var staples = E.stapleSet(C.state.settings.dispensa);
    var ev = E.evaluate(rc, E.userFrom(C.effSettings()), C.fridgeObj(), staples);
    if (ev.hidden) { C.go(back, true); return; }
    var n = clamp(parseInt(r.q.n, 10) || C.state.settings.persone, 1, 12);
    var idx = 0, steps = rc.passi, timers = [], tid = 0, tick = null, audio = null, active = true;
    var prog = h('i'), stepBox = h('div.cstep', { 'data-step': '', 'aria-live': 'polite' }), tbtns = h('div.tbtns'), tlist = h('div.timers', { 'aria-label': 'Timer attivi' });
    var prev = h('button.btn.sec', { type: 'button', 'data-act': 'indietro', onclick: function () { go(idx - 1); } }, ico('back'), 'Indietro');
    var next = h('button.btn.pri', { type: 'button', 'data-act': 'avanti', onclick: function () { if (idx >= steps.length - 1) finish(); else go(idx + 1); } });
    var title = h('h1', { tabindex: '-1', id: 'screen-title' });

    function go(i) { idx = clamp(i, 0, steps.length - 1); drawStep(); }
    function drawStep() {
      var s = C.stepNodes(steps[idx]);
      title.textContent = 'Passo ' + (idx + 1) + ' di ' + steps.length;
      prog.style.width = ((idx + 1) / steps.length * 100) + '%';
      stepBox.replaceChildren.apply(stepBox, s.nodes);
      tbtns.replaceChildren.apply(tbtns, s.timers.map(function (m) {
        return h('button.btn.sec', { type: 'button', 'data-timer': m, onclick: function () { startTimer(m); } }, ico('timer'), 'Avvia timer di ' + m + (m === 1 ? ' minuto' : ' minuti'));
      }));
      prev.disabled = idx === 0;
      next.replaceChildren(idx >= steps.length - 1 ? 'Finito' : 'Avanti', idx >= steps.length - 1 ? ico('check') : ico('chev'));
    }
    function finish() { P.toast('Buon appetito!'); C.go(back, true); }

    /* timer */
    function fmt(ms) { var s = Math.max(0, Math.ceil(ms / 1000)), m = Math.floor(s / 60); return m + ':' + String(s % 60).padStart(2, '0'); }
    function ensureAudio() { try { if (!audio) { var AC = w.AudioContext || w.webkitAudioContext; if (AC) audio = new AC(); } if (audio && audio.state === 'suspended') audio.resume(); } catch (e) {} }
    function beep() {
      try {
        if (!audio) return;
        [0, 0.35, 0.7].forEach(function (d) {
          var o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + d;
          o.type = 'sine'; o.frequency.value = 880; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
          o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + 0.3);
        });
      } catch (e) {}
    }
    function startTimer(min) {
      ensureAudio();
      timers.push({ id: ++tid, label: 'Passo ' + (idx + 1), total: min * 60000, end: Date.now() + min * 60000, done: false });
      drawTimers();
      if (!tick) tick = setInterval(onTick, 250);
    }
    function onTick() {
      var now = Date.now(), changed = false;
      timers.forEach(function (t) {
        if (!t.done && now >= t.end) { t.done = true; changed = true; beep(); try { navigator.vibrate && navigator.vibrate([300, 150, 300, 150, 300]); } catch (e) {} P.toast('Timer finito: ' + t.label); }
      });
      if (changed) drawTimers(); else updateTimes();
      if (!timers.some(function (t) { return !t.done; })) { clearInterval(tick); tick = null; }
    }
    function updateTimes() { var now = Date.now(); timers.forEach(function (t) { var el = tlist.querySelector('[data-tid="' + t.id + '"] .t'); if (el && !t.done) el.textContent = fmt(t.end - now); }); }
    function drawTimers() {
      var now = Date.now();
      tlist.replaceChildren.apply(tlist, timers.map(function (t) {
        return h('div.timer' + (t.done ? '.done' : ''), { 'data-tid': t.id, role: t.done ? 'alert' : null },
          h('span.t', t.done ? 'Finito' : fmt(t.end - now)), h('span.l', t.label + ': ' + Math.round(t.total / 60000) + ' min'),
          h('button.btn.ghost', { type: 'button', onclick: function () { timers = timers.filter(function (x) { return x !== t; }); drawTimers(); } }, t.done ? 'Ok' : 'Ferma'));
      }));
    }

    /* schermo acceso */
    var wl = null;
    function lockOn() {
      try { if ('wakeLock' in navigator) navigator.wakeLock.request('screen').then(function (l) { wl = l; l.addEventListener('release', function () { if (wl === l) wl = null; }); }).catch(function () {}); } catch (e) {}
    }
    function lockOff() { try { if (wl) wl.release(); } catch (e) {} wl = null; }
    var onVis = function () { if (document.visibilityState === 'visible' && active) lockOn(); };
    var onKey = function (e) {
      if (P.sheetCount()) return;
      if (e.key === 'ArrowRight' && idx < steps.length - 1) go(idx + 1);
      else if (e.key === 'ArrowLeft' && idx > 0) go(idx - 1);
    };
    document.addEventListener('visibilitychange', onVis); document.addEventListener('keydown', onKey); lockOn();
    C.setTeardown(function () {
      active = false; clearInterval(tick); tick = null; timers = [];
      document.removeEventListener('visibilitychange', onVis); document.removeEventListener('keydown', onKey); lockOff();
      try { if (audio) audio.close(); } catch (e) {}
    });

    function openIngredients() {
      var used = E.scaleUsed(ev.used, rc.porz, n);
      var rows = used.map(function (it) { var ing = C.ing(it.id); return h('li', h('span.q', C.fmtQty(ing, it.g)), h('span.nm', ing.nome + (it.opt ? ' (facoltativo)' : ''))); });
      var sh = P.sheet({ title: 'Ingredienti per ' + n + (n === 1 ? ' porzione' : ' porzioni'), body: h('ul.ings', rows), footer: h('button.btn.pri', { type: 'button', onclick: function () { sh.close(); } }, 'Chiudi') });
    }
    var top = h('header.top',
      h('button.ibtn', { type: 'button', 'aria-label': 'Esci dalla modalità cucina', 'data-act': 'esci', onclick: function () { C.goBack(back); } }, ico('close')),
      title,
      h('button.ibtn', { type: 'button', 'aria-label': 'Ingredienti', 'data-act': 'ingredienti', onclick: openIngredients }, ico('list')),
      C.infoBtn('cucina'));
    var main = h('main.scr.has-foot', h('p.muted.small', { style: 'margin:0' }, rc.nome), h('div.cprog', prog), stepBox, tbtns, tlist);
    drawStep();
    C.show([top, main, h('div.foot', h('div.foot-in', prev, next))], { foot: true });
  };

  /* =================== IMPOSTAZIONI: sezioni riusate anche nell'introduzione =================== */
  function box(title, kids, id) { return h('section.box', { id: id }, h('h2.sect-h', title), kids); }
  function check(label, sub, checked, onch, attrs) {
    var inp = h('input', Object.assign({ type: 'checkbox', checked: checked ? true : null, onchange: function () { onch(this.checked); } }, attrs || {}));
    return h('label.check', inp, h('span', label, sub ? h('small', sub) : null));
  }
  function secPersone() {
    var s = C.state.settings, out = h('output', { 'aria-live': 'polite' }, s.persone);
    var minus = h('button', { type: 'button', 'aria-label': 'Meno persone', onclick: function () { set(s.persone - 1); } }, ico('minus'));
    var plus = h('button', { type: 'button', 'aria-label': 'Più persone', onclick: function () { set(s.persone + 1); } }, ico('plus'));
    function set(v) { s.persone = clamp(v, 1, 12); out.textContent = s.persone; minus.disabled = s.persone <= 1; plus.disabled = s.persone >= 12; C.save(); }
    set(s.persone);
    return box('Per quante persone cucini?', [h('p.muted.small', 'Le ricette partono da questo numero di porzioni. Lo cambi in ogni ricetta.'), h('div.stepper', minus, out, plus)], 'sec-persone');
  }
  function secAllergie() {
    var s = C.state.settings;
    return box('Allergie', [h('p.muted.small', 'Segna quelle da evitare. Le ricette con questi allergeni non compaiono, o compaiono con una sostituzione.'),
      h('div.grid2', D.raw.allergeni.map(function (a) {
        return check(a[1], null, s.allerg.indexOf(a[0]) >= 0, function (on) { s.allerg = s.allerg.filter(function (x) { return x !== a[0]; }); if (on) s.allerg.push(a[0]); C.save(); }, { 'data-allerg': a[0] });
      }))], 'sec-allergie');
  }
  function secDieta() {
    var s = C.state.settings, sub;
    function sync() { sub.hidden = !s.intollLattosio; }
    var radios = C.DIETE.map(function (d) {
      return h('label.check', h('input', { type: 'radio', name: 'dieta', value: d[0], checked: s.dieta === d[0] ? true : null, onchange: function () { s.dieta = d[0]; C.save(); } }), h('span', d[1]));
    });
    sub = check('Accetto formaggi stagionati e burro', 'Parmigiano, grana, pecorino e burro contengono pochissimo lattosio.', s.lattosioBasso, function (on) { s.lattosioBasso = on; C.save(); }, { 'data-opt': 'basso' });
    var out = box('Dieta e intolleranze', [h('div', { role: 'radiogroup', 'aria-label': 'Dieta' }, radios),
      check('Senza maiale', 'Niente carne di maiale, salumi e insaccati di maiale.', s.senzaMaiale, function (on) { s.senzaMaiale = on; C.save(); }, { 'data-opt': 'maiale' }),
      check('Intolleranza al lattosio', 'Niente latte, panna, yogurt e formaggi freschi, salvo quelli senza lattosio.', s.intollLattosio, function (on) { s.intollLattosio = on; sync(); C.save(); }, { 'data-opt': 'lattosio' }),
      h('div', { style: 'margin-left:34px' }, sub)], 'sec-dieta');
    sync();
    return out;
  }
  function chipList(ids, onRemove) {
    if (!ids.length) return h('p.small.muted', 'Nessuno.');
    return h('ul.chips', ids.map(function (id) {
      return h('li.chip', { 'data-id': id }, h('span', C.name(id)), h('button.cb', { type: 'button', 'aria-label': 'Togli ' + C.name(id), onclick: function () { onRemove(id); } }, ico('close')));
    }));
  }
  function secEsclusioni() {
    var s = C.state.settings, chipsBox = h('div');
    function drawChips() { chipsBox.replaceChildren(chipList(s.ingEsclusi, function (id) { s.ingEsclusi = s.ingEsclusi.filter(function (x) { return x !== id; }); C.save(); drawChips(); })); }
    var picker = C.picker({ label: 'Ingrediente da escludere', placeholder: 'Scrivi un ingrediente da escludere', addLabel: 'Escludi', list: true,
      info: function (ing) { return s.ingEsclusi.indexOf(ing.id) >= 0 ? { disabled: true, note: 'già escluso', msg: ing.nome + ' è già escluso.' } : {}; },
      onPick: function (ing) { s.ingEsclusi.push(ing.id); C.save(); drawChips(); P.toast('Escluso: ' + ing.nome); return true; } });
    drawChips();
    var checks = C.GRUPPI_EXCL.map(function (g) {
      return check(D.raw.gruppi[g][0], null, s.gruppiEsclusi.indexOf(g) >= 0, function (on) { s.gruppiEsclusi = s.gruppiEsclusi.filter(function (x) { return x !== g; }); if (on) s.gruppiEsclusi.push(g); C.save(); }, { 'data-grp': g });
    }).concat(C.TAG_EXCL.map(function (t) {
      return check(t[1], null, s.tagEsclusi.indexOf(t[0]) >= 0, function (on) { s.tagEsclusi = s.tagEsclusi.filter(function (x) { return x !== t[0]; }); if (on) s.tagEsclusi.push(t[0]); C.save(); }, { 'data-tag': t[0] });
    }));
    return box('Cosa non vuoi mangiare', [h('p.muted.small', 'Categorie intere o singoli ingredienti. Non è obbligatorio.'),
      h('h3', { style: 'margin:12px 0 4px' }, 'Categorie'), h('div.grid2', checks),
      h('h3', { style: 'margin:16px 0 8px' }, 'Singoli ingredienti'), picker, h('div', { style: 'margin-top:10px' }, chipsBox)], 'sec-esclusioni');
  }
  function secDispensa() {
    var s = C.state.settings, chipsBox = h('div');
    function drawChips() { chipsBox.replaceChildren(chipList(s.dispensa, function (id) { s.dispensa = s.dispensa.filter(function (x) { return x !== id; }); C.save(); drawChips(); })); }
    var picker = C.picker({ label: 'Ingrediente da aggiungere alla dispensa', placeholder: 'Per esempio farina', addLabel: 'Aggiungi',
      info: function (ing) { return s.dispensa.indexOf(ing.id) >= 0 ? { disabled: true, note: 'già in dispensa', msg: ing.nome + ' è già in dispensa.' } : {}; },
      onPick: function (ing) { s.dispensa.push(ing.id); C.save(); drawChips(); return true; } });
    drawChips();
    return box('Dispensa', [h('p.muted.small', 'Ingredienti che hai sempre in casa. Non servono nel frigo e non contano come mancanti.'), chipsBox, h('div', { style: 'margin-top:10px' }, picker),
      h('button.btn.ghost', { type: 'button', style: 'margin-top:8px', onclick: function () { s.dispensa = D.staples.slice(); C.save(); drawChips(); P.toast('Dispensa ripristinata.'); } }, 'Ripristina la dispensa di base')], 'sec-dispensa');
  }
  function secTema() {
    var s = C.state.settings;
    var seg = h('div.seg', { role: 'group', 'aria-label': 'Tema' }, [['auto', 'Automatico'], ['light', 'Chiaro'], ['dark', 'Scuro']].map(function (o) {
      return h('button', { type: 'button', 'data-tema': o[0], 'aria-pressed': s.tema === o[0] ? 'true' : 'false', onclick: function () {
        s.tema = o[0]; C.save(); C.applyTheme();
        [].forEach.call(seg.children, function (b) { b.setAttribute('aria-pressed', b.dataset.tema === s.tema ? 'true' : 'false'); });
      } }, o[1]);
    }));
    return box('Aspetto', [seg], 'sec-tema');
  }

  /* backup */
  function ymd() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function exportBackup() {
    var data = JSON.stringify({ app: 'youpot', versione: 2, esportato: new Date().toISOString(), dati: C.state }, null, 1);
    var url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    var a = h('a', { href: url, download: 'youpot-backup-' + ymd() + '.json' });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    P.toast('Backup creato. Lo trovi nei download.');
  }
  function importBackup(file) {
    var rd = new FileReader();
    rd.onerror = function () { P.toast('Non riesco a leggere il file.'); };
    rd.onload = function () {
      var o; try { o = JSON.parse(rd.result); } catch (e) { P.toast('Il file non è un backup di YouPot.'); return; }
      if (!o || (o.app !== 'pentola' && o.app !== 'youpot') || !o.dati) { P.toast('Il file non è un backup di YouPot.'); return; }
      var st = C.sanitize(o.dati); st.settings.onboarded = true;
      P.confirm({ title: 'Importare il backup?', text: 'Sostituisce impostazioni, frigo, menu e prezzi che hai ora. Backup del ' + (o.esportato ? String(o.esportato).slice(0, 10) : 'giorno sconosciuto') + '.', ok: 'Importa' }).then(function (ok) {
        if (!ok) return;
        C.setState(st); C.applyTheme(); P.toast('Backup importato.'); C.render();
      });
    };
    rd.readAsText(file);
  }
  function secBackup() {
    var fileInp = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, 'data-file': '', onchange: function () { if (this.files && this.files[0]) importBackup(this.files[0]); this.value = ''; } });
    return box('Dati e backup', [h('p.muted.small', 'I dati restano su questo dispositivo. Per cambiare telefono o fare una copia, esporta un backup e importalo sull\'altro dispositivo.'),
      h('div.stack-s',
        h('button.btn.sec.block', { type: 'button', 'data-act': 'esporta', onclick: exportBackup }, ico('download'), 'Esporta backup'),
        h('button.btn.sec.block', { type: 'button', 'data-act': 'importa', onclick: function () { fileInp.click(); } }, ico('upload'), 'Importa backup'),
        h('button.btn.sec.block', { type: 'button', onclick: function () { C.go('#/benvenuto/1'); } }, 'Rivedi la presentazione iniziale'),
        h('button.btn.danger.block', { type: 'button', 'data-act': 'cancella', onclick: function () {
          P.confirm({ title: 'Cancellare tutto?', text: 'Elimino impostazioni, frigo, filtri, menu e prezzi. Non si può annullare. Se ti serve, esporta prima un backup.', ok: 'Cancella tutto', danger: true }).then(function (ok) {
            if (!ok) return; C.reset(); C.applyTheme(); C.go('#/benvenuto/1', true);
          });
        } }, ico('trash'), 'Cancella tutto')), fileInp], 'sec-backup');
  }
  function secInfo() {
    return box('Informazioni', [h('p.small', 'YouPot versione ' + C.VERSION + '. ' + D.rec.length + ' ricette e ' + D.ingList.length + ' ingredienti.'),
      h('p.small.muted', 'Calorie e nutrienti sono stime a partire da valori medi degli alimenti. YouPot non è un dispositivo medico e non sostituisce il parere di un medico o di un dietista. Se hai allergie gravi, controlla sempre le etichette dei prodotti.'),
      h('p.small.muted', 'Caratteri: Young Serif, Familjen Grotesk e Onest, licenza SIL Open Font License.')], 'sec-info');
  }

  C.routes.impostazioni = function () {
    var body = h('div.stack', secPersone(), secAllergie(), secDieta(), secEsclusioni(), secDispensa(), C.secPrezzi(), secTema(), secBackup(), secInfo());
    C.show(C.screen({ key: 'impostazioni', title: 'Impostazioni', back: '#/', body: body }));
  };

  /* =================== INTRODUZIONE =================== */
  C.routes.benvenuto = function (r) {
    var step = clamp(parseInt(r.a, 10) || 1, 1, 6), s = C.state.settings, was = s.onboarded, N = 6;
    function finish() { s.onboarded = true; C.save(); C.go(was ? '#/impostazioni' : '#/', true); }
    var body;
    if (step === 1) {
      body = h('div.stack', h('h2', 'Benvenuto in YouPot'),
        h('p', 'Scrivi cosa hai in frigo e ti propongo cosa cucinare. Ogni ricetta è etichettata Equilibrata o Golosa, con calorie e nutrienti per porzione.'),
        h('p', 'Prima ti faccio poche domande su allergie e preferenze, così non ti propongo cose che non puoi o non vuoi mangiare.'),
        h('div.note', ico('warn'), h('span', 'YouPot non è un dispositivo medico. I valori sono stime. Con allergie gravi leggi sempre le etichette dei prodotti.')));
    } else if (step === 2) body = h('div.stack', secPersone());
    else if (step === 3) body = h('div.stack', secAllergie());
    else if (step === 4) body = h('div.stack', secDieta());
    else if (step === 5) body = h('div.stack', secEsclusioni());
    else body = h('div.stack', secDispensa(), secTema());
    var dots = h('div.dots', { role: 'img', 'aria-label': 'Passo ' + step + ' di ' + N }, [1, 2, 3, 4, 5, 6].map(function (i) { return h('i' + (i === step ? '.on' : '')); }));
    var foot = [step < N ? h('button.btn.pri', { type: 'button', 'data-act': 'avanti', onclick: function () { C.go('#/benvenuto/' + (step + 1)); } }, step === 1 ? 'Iniziamo' : 'Avanti')
      : h('button.btn.pri', { type: 'button', 'data-act': 'fine', onclick: finish }, 'Inizia a usare YouPot'),
      step < N ? h('button.btn.ghost', { type: 'button', 'data-act': 'salta', style: 'flex:0 0 auto', onclick: finish }, 'Salta') : null];
    C.show(C.screen({ key: 'ob' + step, title: step === 1 ? 'Benvenuto' : 'Passo ' + step + ' di ' + N, back: step > 1 ? '#/benvenuto/' + (step - 1) : (was ? '#/impostazioni' : null), right: dots, body: body, foot: foot }), { foot: true });
  };

  /* =================== AVVIO =================== */
  C.applyTheme();
  C.render();
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    w.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
})(window);
