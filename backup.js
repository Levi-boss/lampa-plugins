/**
 * backup v1.2.1 — UK Backup: Lampa settings backup to your own VPS
 *
 * Button 1: collect localStorage (plugins, favorites, history,
 * settings, timecodes) and POST it to <diag server>/backup.
 * Button 2: fetch the latest backup and write it back, then restart
 * Lampa. Server address and token are taken from UK Diag settings.
 *
 * Sensitive keys are never backed up: account/session/token/password
 * keys and the UK Diag token itself stay on the device.
 */
(function () {
  'use strict';

  if (window.plugin_uk_backup_ready) return;
  window.plugin_uk_backup_ready = true;

  var VERSION = '1.2.1';
  var SKIP = /(account|session|token|password|passwd|secret|auth|uk_diag_token|(_|^)(key|uid|pin)$)/i;

  function setting(name, fallback) {
    try {
      var v = Lampa.Storage.field(name);
      if (v === undefined || v === null || v === '') v = Lampa.Storage.get(name, fallback);
      return (v === undefined || v === null) ? fallback : v;
    } catch (e) {
      return fallback;
    }
  }

  function notify(text) {
    try {
      if (window.Lampa && Lampa.Noty) Lampa.Noty.show(text);
    } catch (e) {}
  }

  function diagLog(message) {
    try {
      if (window.UkDiag && UkDiag.log) UkDiag.log('uk-backup', message);
    } catch (e) {}
  }

  function serverBase() {
    var endpoint = String(setting('uk_diag_endpoint', '') || '').replace(/\s+/g, '');
    return endpoint.replace(/\/log\/?$/, '');
  }

  function collect() {
    var storage = {};
    var skipped = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var key = localStorage.key(i);
        if (!key) continue;
        if (SKIP.test(key)) { skipped.push(key); continue; }
        storage[key] = localStorage.getItem(key);
      }
    } catch (e) {}
    return { storage: storage, skipped: skipped };
  }

  function request(method, path, body, done) {
    var base = serverBase();
    var token = String(setting('uk_diag_token', '') || '');
    if (!base) {
      notify('UK Backup: спочатку впиши адресу сервера в UK Diag');
      return;
    }
    try {
      var xhr = new XMLHttpRequest();
      xhr.open(method, base + path, true);
      xhr.setRequestHeader('Content-Type', 'application/json');
      if (token) xhr.setRequestHeader('X-Diag-Token', token);
      xhr.timeout = 30000;
      xhr.onload = function () { done(xhr.status, xhr.responseText); };
      xhr.onerror = function () { done(0, ''); };
      xhr.ontimeout = function () { done(-1, ''); };
      xhr.send(body || null);
    } catch (e) {
      done(0, '');
    }
  }

  function backup() {
    var data = collect();
    var keys = Object.keys(data.storage).length;
    var payload = JSON.stringify({
      plugin: 'uk-backup',
      version: VERSION,
      created_at: new Date().toISOString(),
      storage: data.storage,
      skipped_keys: data.skipped
    });
    notify('UK Backup: надсилаю ' + keys + ' ключів (' + Math.round(payload.length / 1024) + ' КБ)…');
    request('POST', '/backup', payload, function (status, text) {
      if (status >= 200 && status < 300) {
        notify('UK Backup: збережено на сервері (' + keys + ' ключів)');
        diagLog('backup saved keys=' + keys + ' bytes=' + payload.length);
      } else {
        notify('UK Backup: сервер відповів ' + status);
        diagLog('backup failed status=' + status);
      }
    });
  }

  function restore() {
    request('GET', '/backup/latest', null, function (status, text) {
      if (status === 404) { notify('UK Backup: на сервері ще нема бекапу'); return; }
      if (status < 200 || status >= 300) { notify('UK Backup: сервер відповів ' + status); return; }
      var data;
      try { data = JSON.parse(text); } catch (e) { notify('UK Backup: бекап пошкоджений'); return; }
      var storage = data && data.storage;
      if (!storage || typeof storage !== 'object') { notify('UK Backup: у бекапі нема даних'); return; }
      var count = 0;
      Object.keys(storage).forEach(function (key) {
        if (SKIP.test(key)) return;
        try { localStorage.setItem(key, storage[key]); count++; } catch (e) {}
      });
      diagLog('restored keys=' + count + ' from=' + (data.created_at || '?'));
      notify('UK Backup: відновлено ' + count + ' ключів. Перезапусти Lampa');
    });
  }

  function applyStorage(storage) {
    var count = 0;
    Object.keys(storage || {}).forEach(function (key) {
      if (SKIP.test(key)) return;
      try { localStorage.setItem(key, storage[key]); count++; } catch (e) {}
    });
    return count;
  }

  // Pair a new device with a one-time code from the Telegram bot (/pair).
  function pair() {
    var code = String(setting('uk_backup_pair_code', '') || '').replace(/\D/g, '');
    if (!code) { notify('UK Backup: впиши код з Telegram-бота (/pair)'); return; }
    var base = 'http://' + window.location.hostname + ':8787';
    try {
      var xhr = new XMLHttpRequest();
      xhr.open('POST', base + '/pair/redeem', true);
      xhr.setRequestHeader('Content-Type', 'application/json');
      xhr.timeout = 30000;
      xhr.onload = function () {
        var data = null;
        try { data = JSON.parse(xhr.responseText); } catch (e) {}
        if (xhr.status < 200 || xhr.status >= 300 || !data || !data.ok) {
          notify('UK Backup: код не підійшов або прострочений');
          return;
        }
        try { Lampa.Storage.set('uk_diag_endpoint', base + '/log'); } catch (e) {}
        try { Lampa.Storage.set('uk_diag_token', data.token); } catch (e) {}
        var count = data.backup ? applyStorage(data.backup.storage) : 0;
        diagLog('paired, restored keys=' + count);
        notify('UK Backup: пристрій підключено, відновлено ' + count + ' ключів. Перезапусти Lampa');
      };
      xhr.onerror = function () { notify('UK Backup: сервер недоступний'); };
      xhr.ontimeout = function () { notify('UK Backup: таймаут'); };
      xhr.send(JSON.stringify({ code: code, device: { ua: navigator.userAgent, name: (Lampa.Storage.field && Lampa.Storage.field('device_name')) || '' } }));
    } catch (e) {
      notify('UK Backup: помилка підключення');
    }
  }

  function addSettings() {
    try {
      if (!Lampa.SettingsApi || !Lampa.SettingsApi.addComponent) return;
      Lampa.SettingsApi.addComponent({
        component: 'uk_backup',
        name: 'UK Backup',
        icon: '<svg height="36" viewBox="0 0 24 24" width="36" xmlns="http://www.w3.org/2000/svg"><path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z" fill="currentColor"/></svg>'
      });
      Lampa.SettingsApi.addParam({
        component: 'uk_backup',
        param: { name: 'uk_backup_pair_code', type: 'input', values: '', placeholder: '6 цифр з бота', default: '' },
        field: { name: 'Код підключення пристрою', description: 'У Telegram-боті: /pair — код діє 10 хвилин' }
      });
      Lampa.SettingsApi.addParam({
        component: 'uk_backup',
        param: { name: 'uk_backup_pair', type: 'button' },
        field: { name: 'Підключити цей пристрій', description: 'Підтягне налаштування з сервера за кодом вище' },
        onChange: function () { pair(); }
      });
      Lampa.SettingsApi.addParam({
        component: 'uk_backup',
        param: { name: 'uk_backup_save', type: 'button' },
        field: { name: 'Зробити бекап на сервер', description: 'Плагіни, обране, історія, налаштування — на твій VPS' },
        onChange: function () { backup(); }
      });
      Lampa.SettingsApi.addParam({
        component: 'uk_backup',
        param: { name: 'uk_backup_restore', type: 'button' },
        field: { name: 'Відновити з сервера', description: 'Останній бекап перезапише поточні налаштування' },
        onChange: function () { restore(); }
      });
    } catch (e) { /* older Lampa */ }
  }

  window.UkBackup = { version: VERSION, backup: backup, restore: restore, collect: collect, pair: pair };

  // One-link setup for a new device (e.g. Windows):
  //   http://<lampac-host>:9118/#uk-restore=TOKEN
  // Sets the diag endpoint/token, pulls the latest backup and
  // removes the token from the address bar. No typing passwords.
  function autoRestoreFromLink() {
    try {
      var m = String(window.location.hash || '').match(/uk-restore=([^&]+)/);
      if (!m) return false;
      var token = decodeURIComponent(m[1]);
      var endpoint = 'http://' + window.location.hostname + ':8787/log';
      try { Lampa.Storage.set('uk_diag_endpoint', endpoint); } catch (e) {}
      try { Lampa.Storage.set('uk_diag_token', token); } catch (e) {}
      try {
        history.replaceState(null, '', window.location.pathname + window.location.search);
      } catch (e) {}
      notify('UK Backup: підтягую налаштування з сервера…');
      setTimeout(restore, 800);
      return true;
    } catch (e) {
      return false;
    }
  }

  function start() {
    if (!window.Lampa) return;
    addSettings();
    diagLog('started v' + VERSION);
    autoRestoreFromLink();
  }

  if (window.appready) {
    start();
  } else if (window.Lampa && Lampa.Listener) {
    Lampa.Listener.follow('app', function (e) {
      if (e.type === 'ready') start();
    });
  }
})();
