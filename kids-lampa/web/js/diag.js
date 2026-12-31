/* Diagnostics: ring buffer + POST /log with X-Diag-Token. Never throws into UI. */
(function (w) {
  'use strict';

  var MAX = 150;
  var entries = [];

  function load() {
    var raw = w.KidsStorage.get('diag_log', []);
    entries = Array.isArray(raw) ? raw : [];
  }

  function save() {
    w.KidsStorage.set('diag_log', entries.slice(-MAX));
  }

  function add(type, message) {
    try {
      var msg = String(message || '').slice(0, 400);
      var now = Date.now();
      var last = entries[entries.length - 1];
      if (last && last.type === type && last.msg === msg && now - last.ts < 8000) {
        last.count = (last.count || 1) + 1;
        last.ts = now;
      } else {
        entries.push({ ts: now, type: type, msg: msg, count: 1 });
      }
      save();
    } catch (e) {}
  }

  function send(done) {
    var base = w.KidsConfig.diagBase();
    var token = String(w.KidsConfig.get('uk_diag_token') || '');
    if (!base) { if (done) done(false, 'no diag url'); return; }
    var payload = JSON.stringify({
      plugin: 'kids-lampa',
      version: '0.1.0',
      sent_at: new Date().toISOString(),
      device: {
        ua: String((w.navigator && navigator.userAgent) || '').slice(0, 300),
        href: String((w.location && location.href) || '').slice(0, 300)
      },
      entries: entries
    });
    try {
      var xhr = new XMLHttpRequest();
      xhr.open('POST', base + '/log', true);
      xhr.setRequestHeader('Content-Type', 'application/json');
      if (token) xhr.setRequestHeader('X-Diag-Token', token);
      xhr.timeout = 15000;
      xhr.onload = function () { if (done) done(xhr.status >= 200 && xhr.status < 300, String(xhr.status)); };
      xhr.onerror = function () { if (done) done(false, 'network'); };
      xhr.ontimeout = function () { if (done) done(false, 'timeout'); };
      xhr.send(payload);
    } catch (e) {
      if (done) done(false, 'error');
    }
  }

  function install() {
    w.addEventListener('error', function (e) {
      add('error', (e && e.message) || 'error');
    });
    w.addEventListener('unhandledrejection', function (e) {
      var r = e && e.reason;
      add('rejection', r && r.message ? r.message : String(r));
    });
  }

  load();
  install();

  w.KidsDiag = { log: add, send: send, entries: function () { return entries; } };
})(window);
