(function () {
  'use strict';
  var root = document.documentElement;
  var C = window.CFG || {};
  // Filet : si quoi que ce soit plante, la page ne reste pas noire.
  setTimeout(function () { root.classList.remove('noir'); }, 4500);

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var N = 22, STOPS = [2, 8, 13, 19];
  var VUES = ['accueil', 'modeles', 'reserver', 'atelier'];
  var TITRES = {
    accueil: 'Planche à shot lumineuse — faite main, en précommande',
    modeles: 'Les deux modèles — Planche à shot lumineuse',
    reserver: 'Réserver — Planche à shot lumineuse',
    atelier: "L'atelier — Planche à shot lumineuse"
  };
  var TEINTES = { blanc: [255, 214, 150], rose: [255, 64, 160], bleu: [95, 135, 255], rouge: [255, 48, 40] };

  // ---- valeurs de config : <span data-cfg="prix"> ; la ligne [data-if] disparaît si la valeur est vide
  $$('[data-cfg]').forEach(function (el) { var v = C[el.dataset.cfg]; if (v != null) el.textContent = v; });
  $$('[data-if]').forEach(function (el) { if (C[el.dataset.if] == null) el.remove(); });

  // ---- le rail de 22 anneaux
  var rail = $('#rail'), glow = $('#glow'), vid = $('#atelier video');
  for (var i = 0; i < N; i++) rail.appendChild(document.createElement('i'));
  var cells = $$('i', rail);

  // ---- état
  var cur = -1, pos = -2, target = STOPS[0], drag = false, ignT0 = null;
  var noir = root.classList.contains('noir');
  var lum = TEINTES.blanc.slice(), tgt = lum.slice(), lumTxt = '';
  var raf = 0, last = 0, kc = [];
  var reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function eteindreNoir() { if (noir) { noir = false; root.classList.remove('noir'); } }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }

  function rendu() {
    for (var i = 0; i < N; i++) {
      var k = Math.max(0, 1 - Math.abs(i - pos) / 2.4);
      k = k * k * (3 - 2 * k);
      if (STOPS.indexOf(i) >= 0) k = Math.max(k, 0.2);
      k = Math.round(k * 100) / 100;
      if (k !== kc[i]) { kc[i] = k; cells[i].style.setProperty('--k', k); }
    }
    glow.style.setProperty('--hx', ((pos + 0.5) / N * 100).toFixed(1) + '%');
  }

  function frame(t) {
    raf = 0;
    var dt = last ? Math.min(0.05, (t - last) / 1000) : 1 / 60;
    last = t;
    var busy = false, d;
    if (ignT0 !== null) {                       // l'allumage : une lumière court le long de la planche
      var u = (t - ignT0) / 1400;
      busy = true;
      if (u < 0) pos = -2;
      else if (u < 1) {
        pos = -2 + (N + 1) * (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);
        if (pos > 7) eteindreNoir();
      } else { ignT0 = null; eteindreNoir(); }
    } else if (!drag) {                          // la lumière rejoint son repère
      d = target - pos;
      if (reduit || Math.abs(d) < 0.004) pos = target;
      else { pos += d * (1 - Math.exp(-dt * 9)); busy = true; }
    }
    var f = reduit ? 1 : 1 - Math.exp(-dt * 6), m = 0;
    for (var c = 0; c < 3; c++) { d = tgt[c] - lum[c]; lum[c] += d * f; m = Math.max(m, Math.abs(d)); }
    if (m > 0.4) busy = true; else lum = tgt.slice();
    var txt = lum.map(Math.round).join(' ');
    if (txt !== lumTxt) { lumTxt = txt; root.style.setProperty('--lum', txt); }
    rendu();
    if (busy || drag) kick(); else last = 0;
  }

  // ---- couleur de la lumière
  function setTeinte(n) {
    if (!TEINTES[n]) return;
    tgt = TEINTES[n].slice();
    root.dataset.teinte = n;
    $$('.teintes button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.c === n); });
    $$('#accueil .hublot img').forEach(function (im) { im.classList.toggle('on', im.dataset.c === n); });
    kick();
  }

  // ---- navigation : une seule vue visible à la fois
  function go(n, o) {
    o = o || {};
    var i = VUES.indexOf(n);
    if (i < 0 || i === cur) return;
    cur = i;
    $$('.vue').forEach(function (v) { v.classList.toggle('on', v.id === n); });
    root.dataset.vue = n;
    $$('.reperes a').forEach(function (a) {
      if (a.getAttribute('href') === '#' + n) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.title = TITRES[n];
    // la vidéo de l'époxy ne tourne que dans l'atelier
    if (n === 'atelier' && !reduit) { var p = vid.play(); if (p) p.catch(function () {}); } else vid.pause();
    var v = $('#' + n);
    v.scrollTop = 0;
    if (o.push) history.pushState(null, '', '#' + n);
    if (!drag) target = STOPS[i];
    if (o.focus) { var h = $('h1, h2', v); h.tabIndex = -1; h.focus({ preventScroll: true }); }
    kick();
  }
  function pas(d) {
    var i = cur + d;
    if (i < 0 || i >= VUES.length) return;
    root.classList.add('appris');
    go(VUES[i], { push: true, focus: true });
  }

  // ---- glisser le doigt (ou la souris) sur la planche
  var x0 = 0, x1 = 1, depart = 0;
  function mesure() {
    var a = cells[0].getBoundingClientRect(), b = cells[N - 1].getBoundingClientRect();
    x0 = a.left + a.width / 2; x1 = b.left + b.width / 2;
  }
  function scrub(e) {
    pos = Math.min(N - 1, Math.max(0, (e.clientX - x0) / (x1 - x0) * (N - 1)));
    var best = 0;
    STOPS.forEach(function (s, j) { if (Math.abs(pos - s) < Math.abs(pos - STOPS[best])) best = j; });
    go(VUES[best]);
    kick();
  }
  rail.addEventListener('pointerdown', function (e) {
    drag = true; depart = cur; ignT0 = null; eteindreNoir();
    root.classList.add('appris');
    try { rail.setPointerCapture(e.pointerId); } catch (_) {}
    mesure(); scrub(e);
  });
  rail.addEventListener('pointermove', function (e) { if (drag) scrub(e); });
  function fin() {
    if (!drag) return;
    drag = false; target = STOPS[cur];
    if (cur !== depart) history.pushState(null, '', '#' + VUES[cur]);
    kick();
  }
  rail.addEventListener('pointerup', fin);
  rail.addEventListener('pointercancel', fin);

  // ---- balayage gauche/droite sur la scène, flèches du clavier
  var sx = 0, sy = 0, sok = false;
  var scene = $('#scene');
  scene.addEventListener('touchstart', function (e) {
    var t = e.touches[0]; sx = t.clientX; sy = t.clientY;
    sok = e.touches.length === 1 && !e.target.closest('input, textarea, select, summary, video');
  }, { passive: true });
  scene.addEventListener('touchend', function (e) {
    if (!sok) return; sok = false;
    var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (Math.abs(dx) > 60 && Math.abs(dx) > 1.6 * Math.abs(dy)) pas(dx < 0 ? 1 : -1);
  }, { passive: true });
  addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest('input, textarea, select, summary, video')) return;
    if (e.key === 'ArrowRight' || e.key === 'PageDown') pas(1);
    else if (e.key === 'ArrowLeft' || e.key === 'PageUp') pas(-1);
  });

  // ---- clics : liens internes, teintes, modèles, étapes
  document.addEventListener('click', function (e) {
    var a = e.target.closest('a[href^="#"]');
    if (a) {
      var n = a.getAttribute('href').slice(1);
      if (VUES.indexOf(n) < 0) return;
      e.preventDefault();
      if (a.dataset.reserve) { var r = $('#resa input[value="' + a.dataset.reserve + '"]'); if (r) r.checked = true; }
      root.classList.add('appris');
      go(n, { push: true, focus: true });
      return;
    }
    var b = e.target.closest('button');
    if (b && b.dataset.c) setTeinte(b.dataset.c);
  });

  function depuisHash() {
    var n = location.hash.slice(1);
    go(VUES.indexOf(n) >= 0 ? n : 'accueil');
  }
  addEventListener('popstate', depuisHash);
  addEventListener('hashchange', depuisHash);

  // ---- réservation : un message WhatsApp ou e-mail pré-rempli, aucun service tiers
  var f = $('#resa');
  var NOMS = { grande: 'La grande (2 m, 22 shots)', petite: 'La petite (9 shots)' };
  function wa(t) { return 'https://wa.me/' + C.whatsapp + '?text=' + encodeURIComponent(t); }
  function mail(t) { return 'mailto:' + C.email + '?subject=' + encodeURIComponent(f.test.checked ? 'Test gratuit planche à shot' : 'Réservation planche à shot') + '&body=' + encodeURIComponent(t); }
  function texte() {
    var d = new FormData(f), m = d.get('modele');
    var px = m === 'petite' ? C.prix_petite : C.prix;
    return 'Bonjour, je souhaite réserver une planche à shot lumineuse' + (d.get('test') ? ', d\'abord pour la tester gratuitement' : '') + '.\n' +
      'Modèle : ' + NOMS[m] + (px ? ' — ' + px : '') + '\n' +
      'Prénom : ' + String(d.get('prenom')).trim() + '\n' +
      'Nombre de planches : ' + d.get('nombre') + '\n' +
      (String(d.get('message')).trim() ? 'Message : ' + String(d.get('message')).trim() + '\n' : '');
  }
  f.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!f.reportValidity()) return;
    var mode = e.submitter && e.submitter.value === 'mail';
    var url = mode ? mail(texte()) : wa(texte());
    if (mode) location.href = url; else window.open(url, '_blank', 'noopener');
  });

  // ---- départ
  if (matchMedia('(hover: hover)').matches) $('#indice').textContent = 'Cliquez ou glissez sur la planche';
  setTeinte('blanc');
  var h0 = location.hash.slice(1);
  go(VUES.indexOf(h0) >= 0 ? h0 : 'accueil');
  if (reduit) { eteindreNoir(); pos = target; kick(); }
  else { ignT0 = performance.now() + 300; pos = -2; kick(); }
  addEventListener('load', function () {
    $$('img[loading="lazy"]').forEach(function (im) { im.loading = 'eager'; });
  });
})();
