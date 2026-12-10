(function () {
  'use strict';
  var NAMA = /^(nilai|jilid|predikat|desk|ket_dim)\[/;
  var DEBOUNCE = 500;
  var timer = null;
  var lastForm = null;
  var queued = null;

  function api() { return window.RaportGrid || null; }

  function isField(el) {
    return !!el && !!el.name && NAMA.test(el.name) &&
      (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA');
  }

  function formOf(el) {
    return el && el.closest ? el.closest('form[data-autosave]') : null;
  }

  function schedule(form) {
    if (!form) return;
    lastForm = form;
    if (timer) clearTimeout(timer);
    timer = setTimeout(function () {
      timer = null;
      saveNow(form);
    }, DEBOUNCE);
  }

  function flush() {
    if (!timer || !lastForm) return;
    var f = lastForm;
    clearTimeout(timer);
    timer = null;
    saveNow(f);
  }

  function saveNow(form) {
    if (!form) return;
    if (form.dataset.asaving === '1') {
      queued = form;
      return;
    }
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    form.dataset.asaving = '1';
    var g = api();
    if (g) g.markSaving();
    var fd = new FormData(form);
    fd.append('ajax', '1');
    fetch(form.action, {
      method: 'POST',
      body: fd,
      keepalive: true,
      credentials: 'same-origin',
      headers: { 'X-Requested-With': 'XMLHttpRequest' }
    }).then(function (r) {
      if (!r.ok) {
        return r.text().then(function (t) { throw new Error(t || ('HTTP ' + r.status)); });
      }
      return r.json();
    }).then(function (j) {
      form.dataset.asaving = '';
      var g2 = api();
      if (g2) {
        if (j && j.ok) {
          g2.markSaved();
          applySiswa(j);
        } else {
          g2.markFailed();
        }
      }
      rerun();
    }).catch(function () {
      form.dataset.asaving = '';
      var g3 = api();
      if (g3) g3.markFailed();
      rerun();
    });
  }

  function rerun() {
    if (!queued) return;
    var f = queued;
    queued = null;
    saveNow(f);
  }

  function fmtNilai(n) {
    if (n === null || n === undefined) return '-';
    var r = Math.round(Number(n) * 10) / 10;
    return r % 1 === 0 ? String(Math.round(r)) : String(r);
  }

  function trendHtml(na, prev) {
    if (na === null || na === undefined) return '';
    if (prev === null || prev === undefined) return '<div class="trend-new">baru</div>';
    if (na < prev) return '<div class="trend-down">&darr;' + fmtNilai(prev) + '</div>';
    if (na > prev) return '<div class="trend-up">&uarr;' + fmtNilai(prev) + '</div>';
    return '<div class="trend-new">=' + fmtNilai(prev) + '</div>';
  }

  function applySiswa(j) {
    if (!j || !j.siswa) return;
    var kkm = (j.kkm === null || j.kkm === undefined) ? null : Number(j.kkm);
    Object.keys(j.siswa).forEach(function (sid) {
      var d = j.siswa[sid] || {};
      var tr = document.querySelector('tr[data-sid="' + sid + '"]');
      if (!tr) return;
      var na = (d.na === null || d.na === undefined) ? null : Number(d.na);
      var prev = (d.prev === null || d.prev === undefined) ? null : Number(d.prev);
      var tdNa = tr.querySelector('[data-na]');
      if (tdNa) {
        var red = (na !== null && kkm !== null && na < kkm) ? ' nilai-red' : '';
        tdNa.innerHTML = '<b class="' + red.trim() + '">' + fmtNilai(na) + '</b>' + trendHtml(na, prev);
        tdNa.classList.toggle('naik', na !== null && prev !== null && na < prev);
      }
      var tdAvg = tr.querySelector('[data-avg]');
      if (tdAvg) tdAvg.innerHTML = '<b>' + fmtNilai(na) + '</b>';
    });
  }

  document.addEventListener('focusout', function (ev) {
    var el = ev.target;
    if (!isField(el)) return;
    schedule(formOf(el));
  });

  document.addEventListener('change', function (ev) {
    var el = ev.target;
    if (!isField(el)) return;
    schedule(formOf(el));
  });

  document.addEventListener('submit', function (ev) {
    var f = ev.target;
    if (!f || !f.hasAttribute || !f.hasAttribute('data-autosave')) return;
    var sub = ev.submitter;
    if (sub && sub.name === 'generate') return;
    ev.preventDefault();
    saveNow(f);
  });

  document.addEventListener('click', function (ev) {
    var s = ev.target;
    if (!s || s.id !== 'saveStatus') return;
    if (!s.classList.contains('err') || !lastForm) return;
    saveNow(lastForm);
  });

  window.addEventListener('pagehide', flush);
  window.addEventListener('beforeunload', flush);
})();
