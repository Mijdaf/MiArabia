/* "How we work" — 3D coins + interactive stepper (progressive enhancement)
   - five coins act as tabs; the active one fills the progress rail and shows its
     description in the inline detail card
   - steps advance on their own while the section is on screen (pauses on hover /
     keyboard focus / when off screen / reduced motion) */
(function () {
  'use strict';
  var sec = document.getElementById('process');
  if (!sec || sec.__p3d) return;
  var stage = sec.querySelector('.process-stage');
  var row = sec.querySelector('.process-circles');
  var btns = [].slice.call(sec.querySelectorAll('.process-circle'));
  var panel = document.getElementById('processDetail');
  if (!stage || !row || !btns.length || !panel) return;
  sec.__p3d = true;

  var pNum = document.getElementById('processDetailNum');
  var pTitle = document.getElementById('processDetailTitle');
  var pText = document.getElementById('processDetailText');
  var bar = panel.querySelector('.process-detail-bar i');
  var total = panel.querySelector('.process-detail-num small');

  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia && matchMedia('(pointer:fine)').matches;
  var idx = 0;

  function el(tag, cls) { var e = document.createElement(tag); if (cls) e.className = cls; e.setAttribute('aria-hidden', 'true'); return e; }
  function isEn() { return document.documentElement.getAttribute('lang') === 'en'; }
  function isRtl() { return document.documentElement.getAttribute('dir') === 'rtl'; }

  /* ---------- build the coins ---------- */
  var scenes = [];
  btns.forEach(function (btn, i) {
    var ring = btn.querySelector('.process-circle-ring');
    var num = btn.querySelector('.process-circle-num');
    var label = btn.querySelector('.process-circle-label');
    if (!ring) return;
    var scene = el('span', 'p3d-scene'); scene.removeAttribute('aria-hidden');
    var flt = el('span', 'p3d-float'); flt.removeAttribute('aria-hidden');
    flt.appendChild(ring);
    var orbit = el('span', 'p3d-orbit'); orbit.appendChild(document.createElement('b')); flt.appendChild(orbit);
    if (num) flt.appendChild(num);
    scene.appendChild(flt);
    scenes[i] = scene;
    btn.insertBefore(el('i', 'p3d-shadow'), btn.firstChild);
    btn.insertBefore(scene, label || null);

    // a11y: the coins behave as tabs controlling the detail card
    btn.id = btn.id || 'processTab' + (i + 1);
    btn.setAttribute('role', 'tab');
    btn.setAttribute('aria-controls', 'processDetail');
    btn.addEventListener('click', function () { activate(i, true); });

    if (!reduce && fine) {
      btn.addEventListener('pointermove', function (e) {
        var r = scene.getBoundingClientRect();
        var nx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width * 0.8)));
        var ny = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height * 0.8)));
        scene.style.setProperty('--ty', (nx * 28).toFixed(1) + 'deg');
        scene.style.setProperty('--tx', (-ny * 28).toFixed(1) + 'deg');
      });
      btn.addEventListener('pointerleave', function () {
        scene.style.setProperty('--ty', '0deg'); scene.style.setProperty('--tx', '0deg');
      });
    }
  });
  row.setAttribute('role', 'tablist');
  if (total) total.textContent = '/' + (btns.length < 10 ? '0' : '') + btns.length;

  /* ---------- progress rail ---------- */
  var rail = el('div', 'p3d-rail');
  var fill = document.createElement('u');
  rail.appendChild(fill);
  row.insertBefore(rail, row.firstChild);

  // layout is read from offset* values (not getBoundingClientRect) so the 3D
  // entrance transforms can't skew the measurements
  function cx(btn) { return btn.offsetLeft + btn.offsetWidth / 2; }
  function layout() {
    var first = btns[0], last = btns[btns.length - 1];
    var x1 = Math.min(cx(first), cx(last)), x2 = Math.max(cx(first), cx(last));
    rail.style.left = x1 + 'px';
    rail.style.width = (x2 - x1) + 'px';
    var sc = scenes[0];
    rail.style.top = (first.offsetTop + (sc ? sc.offsetTop + sc.offsetHeight / 2 : 44)) + 'px';
    fill.style.width = Math.abs(cx(btns[idx]) - cx(first)) + 'px';

    updateNotch();
    updateFades();
  }

  /* ---------- swipeable row (when there are more steps than fit) ---------- */
  // distance (px) between the row's start-of-content on the LEFT and the visible left edge
  function viewLeft() {
    return isRtl() ? row.scrollLeft + (row.scrollWidth - row.clientWidth) : row.scrollLeft;
  }
  function updateNotch() {
    var x = cx(btns[idx]) - row.scrollLeft + row.offsetLeft - panel.offsetLeft;   // offsetLeft is negative for overflow in RTL, so scrollLeft (signed) is exactly the shift
    x = Math.max(28, Math.min(panel.offsetWidth - 28, x));
    panel.style.setProperty('--notch', x + 'px');
  }
  function updateFades() {
    var vl = viewLeft(), max = row.scrollWidth - row.clientWidth;
    row.classList.toggle('fade-l', max > 2 && vl > 2);
    row.classList.toggle('fade-r', max > 2 && vl < max - 2);
  }
  var holdUntil = 0;                       // while the user is touching/dragging, don't auto-scroll
  function holdAuto(ms) { holdUntil = Date.now() + (ms || 2500); }
  function centerActive(smooth) {
    if (row.scrollWidth <= row.clientWidth + 1) return;
    var b = btns[idx].getBoundingClientRect(), r = row.getBoundingClientRect();
    var delta = (b.left + b.width / 2) - (r.left + r.width / 2);
    if (Math.abs(delta) < 2) return;
    row.scrollBy({ left: delta, behavior: (smooth && !reduce) ? 'smooth' : 'auto' });
  }

  /* ---------- content ---------- */
  function renderText() {
    var b = btns[idx], en = isEn();
    var ar = function (k) { return b.getAttribute('data-' + k + '-ar') || ''; };
    var lang = function (k) { return en ? (b.getAttribute('data-' + k + '-en') || ar(k)) : ar(k); };
    pNum.textContent = b.getAttribute('data-num') || String(idx + 1);
    pTitle.textContent = lang('title');
    pText.textContent = lang('text');
    panel.setAttribute('aria-labelledby', b.id);
    row.setAttribute('aria-label', en ? 'How we work — steps' : 'مراحل العمل');
  }

  function restartBar() {
    if (reduce || !bar) return;
    bar.classList.remove('run');
    void bar.offsetWidth;
    bar.classList.add('run');
  }

  function activate(i, byUser) {
    i = (i + btns.length) % btns.length;
    var changed = i !== idx;
    idx = i;
    btns.forEach(function (b, j) {
      b.classList.toggle('is-active', j === i);
      b.classList.toggle('is-done', j < i);
      b.setAttribute('aria-selected', j === i ? 'true' : 'false');
      b.tabIndex = j === i ? 0 : -1;
    });
    renderText();
    layout();
    if (changed) {
      panel.classList.remove('is-swap');
      void panel.offsetWidth;
      panel.classList.add('is-swap');
    }
    restartBar();
    if (ready && (byUser || Date.now() > holdUntil)) centerActive(true);
  }
  var ready = false;

  if (bar) bar.addEventListener('animationend', function (e) {
    if (e.animationName === 'pdBar') activate(idx + 1);
  });

  /* ---------- keyboard: arrows follow the reading direction ---------- */
  row.addEventListener('keydown', function (e) {
    var n = null, rtl = isRtl();
    if (e.key === 'ArrowLeft') n = idx + (rtl ? 1 : -1);
    else if (e.key === 'ArrowRight') n = idx + (rtl ? -1 : 1);
    else if (e.key === 'ArrowDown') n = idx + 1;
    else if (e.key === 'ArrowUp') n = idx - 1;
    else if (e.key === 'Home') n = 0;
    else if (e.key === 'End') n = btns.length - 1;
    if (n === null) return;
    e.preventDefault();
    n = Math.max(0, Math.min(btns.length - 1, n));
    activate(n, true);
    btns[n].focus({ preventScroll: true });
  });

  /* ---------- init ---------- */
  activate(0);
  ready = true;
  sec.classList.add('p3d-ready');

  // scrolling the row: keep the notch + edge fades in sync
  var ticking = false, scrollT;
  row.addEventListener('scroll', function () {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(function () { ticking = false; updateNotch(); updateFades(); });
    }
    panel.classList.add('is-scrolling');
    clearTimeout(scrollT);
    scrollT = setTimeout(function () { panel.classList.remove('is-scrolling'); }, 140);
  }, { passive: true });
  ['touchstart', 'wheel'].forEach(function (ev) {
    row.addEventListener(ev, function () { holdAuto(); }, { passive: true });
  });

  // mouse users: click-and-drag to scroll (touch already scrolls natively)
  (function () {
    var down = false, moved = false, sx = 0, sl = 0, pid = null;
    row.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      if (row.scrollWidth <= row.clientWidth + 1) return;
      down = true; moved = false; sx = e.clientX; sl = row.scrollLeft; pid = e.pointerId;
    });
    row.addEventListener('pointermove', function (e) {
      if (!down) return;
      var dx = e.clientX - sx;
      if (!moved && Math.abs(dx) > 6) {
        moved = true; row.classList.add('is-dragging'); holdAuto(4000);
        try { row.setPointerCapture(pid); } catch (_) {}
      }
      if (moved) row.scrollLeft = sl - dx;
    });
    function end() {
      if (!down) return;
      down = false;
      if (moved) { row.classList.remove('is-dragging'); holdAuto(4000); }
    }
    row.addEventListener('pointerup', end);
    row.addEventListener('pointercancel', end);
    // a drag must not count as a click on the coin under the cursor
    row.addEventListener('click', function (e) {
      if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; }
    }, true);
  })();

  window.addEventListener('resize', layout);
  window.addEventListener('load', layout);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
  if (window.ResizeObserver) new ResizeObserver(layout).observe(row);

  // language switch: re-render the card in the new language
  if (window.MutationObserver) {
    new MutationObserver(function () { renderText(); layout(); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['lang', 'dir'] });
  }

  // pointer depth for headings + closing line
  if (!reduce && fine) {
    sec.addEventListener('pointermove', function (e) {
      var r = sec.getBoundingClientRect();
      sec.style.setProperty('--mx', (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
      sec.style.setProperty('--my', (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
    }, { passive: true });
    sec.addEventListener('pointerleave', function () { sec.style.setProperty('--mx', 0); sec.style.setProperty('--my', 0); });
  }

  // pause loops (and the auto-advance timer) while the section is off screen
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var on = e.intersectionRatio >= 0.2;
        sec.classList.toggle('p3d-paused', !on);
        if (on) layout();
      });
    }, { threshold: [0, 0.2] }).observe(sec);
  }
})();
