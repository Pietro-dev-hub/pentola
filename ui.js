/* Pentola: piccoli strumenti per costruire la pagina (elementi, icone, fogli, avvisi). */
(function (w) {
  'use strict';
  var P = w.P = w.P || {};

  function addKids(el, kids) {
    for (var i = 0; i < kids.length; i++) {
      var k = kids[i];
      if (k == null || k === false) continue;
      if (Array.isArray(k)) addKids(el, k);
      else el.appendChild(k.nodeType ? k : document.createTextNode(String(k)));
    }
  }
  /* h('div.card.g', {attributi}, figli...) */
  P.h = function (spec, attrs) {
    var parts = spec.split('.'), el = document.createElement(parts[0] || 'div');
    if (parts.length > 1) el.className = parts.slice(1).join(' ');
    var start = 1;
    if (attrs && !attrs.nodeType && !Array.isArray(attrs) && typeof attrs === 'object') {
      start = 2;
      for (var k in attrs) {
        var v = attrs[k];
        if (v == null || v === false) continue;
        if (k === 'class') el.className += (el.className ? ' ' : '') + v;
        else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
        else if (v === true) el.setAttribute(k, '');
        else el.setAttribute(k, v);
      }
    }
    addKids(el, Array.prototype.slice.call(arguments, start));
    return el;
  };
  var h = P.h;

  /* ---------- icone (tracciati semplici, 24x24) ---------- */
  var IC = {
    back: '<path d="M15 5l-7 7 7 7"/>', chev: '<path d="M9 5l7 7-7 7"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>',
    sliders: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
    star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.7 1-5.9L3.5 9.7l5.9-.8z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    cart: '<path d="M3 4h2.5l2 11h10.5l2-8H7"/><circle cx="9" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    flame: '<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 .2 1.2.8 2 1.6 2.4C10 8.5 10.8 5.5 12 3z"/>',
    leaf: '<path d="M5 19C5 10 10 5 19 5c0 9-5 14-14 14z"/><path d="M5 19l8-8"/>',
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
    trash: '<path d="M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7"/>',
    cup: '<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10h2a2.5 2.5 0 0 1 0 5h-2"/><path d="M8 3.5c0 1.5 1.5 1.5 1.5 3M12 3.5c0 1.5 1.5 1.5 1.5 3"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>',
    moon: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',
    download: '<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14"/>', upload: '<path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M5 19.5h14"/>',
    list: '<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
    timer: '<circle cx="12" cy="13.5" r="7"/><path d="M12 10v3.5l2 1.5M9.5 3h5"/>',
    pot: '<path d="M5 10h14v5a5 5 0 0 1-5 5h-4a5 5 0 0 1-5-5z"/><path d="M3 10h18M9 6.5c0-1.2 1-1.2 1-2.5M14 6.5c0-1.2 1-1.2 1-2.5"/>',
    warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4.5M12 17.4v.1"/>',
    bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z"/>',
    fridge: '<rect x="6" y="3" width="12" height="18" rx="2.5"/><path d="M6 10h12M9 6.5v1.5M9 13v3"/>',
    calendar: '<rect x="4" y="5.5" width="16" height="14" rx="2.5"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/>',
    share: '<circle cx="6.5" cy="12" r="2.3"/><circle cx="17" cy="6.5" r="2.3"/><circle cx="17" cy="17.5" r="2.3"/><path d="M8.5 10.9l6.5-3.2M8.5 13.1l6.5 3.2"/>',
    euro: '<path d="M17 6.5A6.5 6.5 0 1 0 17 17.5M4.5 10.5h9M4.5 13.5h9"/>',
    shuffle: '<path d="M4 7h3c4 0 5 10 9 10h4M4 17h3c1.5 0 2.5-1.5 3.4-3M13.5 9.5C14.3 8.2 15 7 16.5 7H20M17.5 4.5L20 7l-2.5 2.5M17.5 14.5L20 17l-2.5 2.5"/>',
    swap: '<path d="M5 8h13M14.5 4.5L18 8l-3.5 3.5M19 16H6M9.5 12.5L6 16l3.5 3.5"/>'
  };
  P.ico = function (name, cls) {
    var s = document.createElement('span');
    s.className = 'ico' + (cls ? ' ' + cls : '');
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML = '<svg viewBox="0 0 24 24" focusable="false">' + (IC[name] || '') + '</svg>';
    return s;
  };

  /* ---------- avviso breve ---------- */
  var toastEl, toastT;
  P.toast = function (msg) {
    if (!toastEl) {
      toastEl = h('div', { id: 'toast', role: 'status', 'aria-live': 'polite' });
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    void toastEl.offsetWidth;
    toastEl.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(function () { toastEl.classList.remove('on'); }, 2800);
  };

  /* ---------- fogli (finestre che salgono dal basso) ---------- */
  var sheets = [];
  P.sheetCount = function () { return sheets.length; };
  function setInert(on) {
    var app = document.getElementById('app');
    if (!app) return;
    if (on) { app.setAttribute('inert', ''); app.setAttribute('aria-hidden', 'true'); }
    else { app.removeAttribute('inert'); app.removeAttribute('aria-hidden'); }
  }
  P.skipPop = 0;
  var idleQ = [];
  function flushIdle() { var q = idleQ.splice(0); q.forEach(function (f) { f(); }); }
  /* Esegue fn quando la navigazione provocata dalla chiusura di un foglio e' finita. */
  P.whenIdle = function (fn) { if (P.skipPop > 0) idleQ.push(fn); else fn(); };
  /* Chiamata dal gestore popstate: true se l'evento era solo la chiusura di un foglio. */
  P.onPop = function () {
    if (P.skipPop > 0) { P.skipPop--; if (!P.skipPop) flushIdle(); return true; }
    return false;
  };
  /* opts: {title, body (nodo), footer (nodo), onClose} -> {close()} */
  P.sheet = function (opts) {
    var opener = document.activeElement;
    var tid = 'sh' + Math.random().toString(36).slice(2, 7);
    var closeBtn = h('button.ibtn', { type: 'button', 'aria-label': 'Chiudi', onclick: function () { api.close(); } }, P.ico('close'));
    var box = h('div.sheet', { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': tid },
      h('div.sheet-h', h('h2', { id: tid }, opts.title), closeBtn),
      h('div.sheet-b', opts.body),
      opts.footer ? h('div.sheet-f', opts.footer) : null);
    var wrap = h('div.sheet-wrap', { onmousedown: function (e) { if (e.target === wrap) api.close(); } }, box);
    var api = { el: wrap, closed: false };
    api.close = function (fromPop) {
      if (api.closed) return;
      api.closed = true;
      var i = sheets.indexOf(api); if (i >= 0) sheets.splice(i, 1);
      wrap.remove();
      if (!sheets.length) setInert(false);
      if (opener && opener.focus && document.contains(opener)) opener.focus();
      if (!fromPop && history.state && history.state.sheet) {
        P.skipPop++; history.back();
        setTimeout(function () { if (P.skipPop > 0) { P.skipPop = 0; flushIdle(); } }, 700);
      }
      if (opts.onClose) opts.onClose();
    };
    sheets.push(api);
    setInert(true);
    document.body.appendChild(wrap);
    try { history.pushState({ i: (history.state && history.state.i || 0), sheet: 1 }, '', location.href); } catch (e) {}
    setTimeout(function () { (opts.focus || closeBtn).focus(); }, 30);
    return api;
  };
  P.closeTopSheet = function (fromPop) { var s = sheets[sheets.length - 1]; if (s) s.close(fromPop); return !!s; };
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && sheets.length) { e.preventDefault(); P.closeTopSheet(); }
  });

  /* Conferma: restituisce una Promise con true/false. */
  P.confirm = function (o) {
    return new Promise(function (res) {
      var done = false, sh;
      function fin(v) { if (done) return; done = true; sh.close(); P.whenIdle(function () { res(v); }); }
      var body = h('div', h('p', o.text));
      var foot = [h('button.btn.sec', { type: 'button', onclick: function () { fin(false); } }, o.cancel || 'Annulla'),
        h('button.btn.' + (o.danger ? 'danger' : 'pri'), { type: 'button', onclick: function () { fin(true); } }, o.ok || 'Conferma')];
      sh = P.sheet({ title: o.title, body: body, footer: foot, onClose: function () { if (!done) { done = true; P.whenIdle(function () { res(false); }); } } });
    });
  };
})(window);
