/* Arabic kashida justification for the site's multi-line Arabic paragraphs (see SEL below).
   Browsers can't stretch Arabic with kashida (tatweel) by themselves, so this script
   measures each line and inserts tatweel (ـ) inside words until every line fills the
   column width. Re-runs on resize, font load and language switch. English is untouched. */
(function () {
  'use strict';
  var SEL = ['.pw-text', '.about-copy p', '#identity p', '.ocv-safety-text', '.ocv-text', '.cm-text-ar',
    '#gallery .section-head > p', '#contact .contact-info > p', '.footer-brand p'].join(',');
  var els = [].slice.call(document.querySelectorAll(SEL));
  if (!els.length) return;
  var TAT = 'ـ';
  // letters that join to the NEXT letter
  var JOIN = 'بتثجحخسشصضطظعغفقكلمنهيئى';
  var AR = /[ء-ي]/;
  var MIN_LAST = 0.7;          // last line is stretched only if it is already at least this full

  els.forEach(function (el) { el.__src = (el.getAttribute('data-ar') || el.textContent).trim(); });

  function slots(w) {           // indexes (after which a tatweel may be inserted)
    var out = [];
    for (var i = 0; i < w.length - 1; i++) {
      var c = w[i], n = w[i + 1];
      if (JOIN.indexOf(c) < 0 || !AR.test(n)) continue;
      if (c === 'ل' && 'اأإآ'.indexOf(n) >= 0) continue;          // keep lam-alef ligature intact
      if (i === 0 && w.length <= 2) continue;
      out.push(i);
    }
    return out;
  }
  function build(w, counts) {
    var s = '', sl = slots(w);
    for (var i = 0; i < w.length; i++) {
      s += w[i];
      var k = sl.indexOf(i);
      if (k >= 0 && counts[k]) s += new Array(counts[k] + 1).join(TAT);
    }
    return s;
  }

  function lineBreaks(el, words) {
    el.textContent = '';
    var spans = words.map(function (w, i) {
      var s = document.createElement('span'); s.textContent = w;
      el.appendChild(s); if (i < words.length - 1) el.appendChild(document.createTextNode(' '));
      return s;
    });
    var lines = [], top = null;
    spans.forEach(function (s, i) {
      var t = s.offsetTop;
      if (top === null || Math.abs(t - top) > 4) { lines.push([]); top = t; }
      lines[lines.length - 1].push(words[i]);
    });
    return lines;
  }

  function justify(el) {
    var src = el.__src;
    el.style.removeProperty('--k');
    if (document.documentElement.getAttribute('lang') === 'en') { el.textContent = el.getAttribute('data-en') || src; return; }
    el.textContent = src;
    var W = el.clientWidth;
    if (!W) return;
    var lines = lineBreaks(el, src.split(/\s+/));
    if (lines.length < 2) { el.textContent = src; return; }     // one-liners stay natural
    el.textContent = '';
    var blocks = lines.map(function (ws, li) {
      var b = document.createElement('span');
      b.style.cssText = 'display:block;white-space:nowrap;width:max-content;max-width:none';
      b.textContent = ws.join(' ');
      el.appendChild(b);
      return b;
    });
    blocks.forEach(function (b, li) {
      var ws = lines[li], last = li === lines.length - 1;
      var natural = b.getBoundingClientRect().width;
      if (ws.length < 1 || natural >= W || (last && natural < W * MIN_LAST)) { b.style.width = ''; b.style.whiteSpace = ''; return; }
      var data = ws.map(function (w) { return { w: w, sl: slots(w), c: [] }; });
      data.forEach(function (d) { d.c = d.sl.map(function () { return 0; }); });
      var cap = 2, guard = 0, progress = true;
      while (progress && guard++ < 400) {
        progress = false;
        for (var r = 0; r < data.length; r++) {
          var d = data[r];
          if (!d.sl.length) continue;
          // pick the slot with fewest tatweels, preferring the middle of the word
          var best = -1, bestScore = 1e9;
          for (var k = 0; k < d.sl.length; k++) {
            if (d.c[k] >= cap) continue;
            var sc = d.c[k] * 10 + Math.abs(k - (d.sl.length - 1) / 2);
            if (sc < bestScore) { bestScore = sc; best = k; }
          }
          if (best < 0) continue;
          d.c[best]++;
          b.textContent = data.map(function (x) { return build(x.w, x.c); }).join(' ');
          if (b.getBoundingClientRect().width > W) { d.c[best]--; b.textContent = data.map(function (x) { return build(x.w, x.c); }).join(' '); return finish(b, W, ws.length, last, ws); }
          progress = true;
        }
        if (!progress && cap < 4) { cap++; progress = true; }
      }
      finish(b, W, ws.length, last, ws);
    });
    function finish(b, W, n, last, ws) {
      var gap = W - b.getBoundingClientRect().width;
      // last line that kashida can't fill without big word gaps: keep it natural
      if (last && n > 1 && gap / (n - 1) > 10) { b.textContent = ws.join(' '); b.style.width = ''; b.style.whiteSpace = ''; return; }
      if (gap > 0 && n > 1) b.style.wordSpacing = (gap / (n - 1)).toFixed(2) + 'px';
      b.style.width = W + 'px';
    }
    el.setAttribute('aria-label', src);
  }

  var raf, widths = new WeakMap();
  function run(force) {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(function () {
      els.forEach(function (el) {
        var w = el.clientWidth;
        if (!force && widths.get(el) === w) return;
        widths.set(el, w); justify(el);
      });
    });
  }
  function all() { run(true); }
  if (document.readyState === 'complete') all(); else window.addEventListener('load', all);
  window.addEventListener('resize', function () { run(false); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (document.readyState === 'complete') all(); });
  if (window.ResizeObserver) { var ro = new ResizeObserver(function () { run(false); }); els.forEach(function (el) { ro.observe(el); }); }
  if (window.MutationObserver) {
    new MutationObserver(function () { setTimeout(all, 30); })
      .observe(document.documentElement, { attributes: true, attributeFilter: ['lang', 'dir'] });
  }
})();
