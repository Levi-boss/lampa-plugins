/**
 * diag v1.0.0 — Lampa diagnostics plugin
 *
 * Collects JS errors locally (ring buffer in Lampa.Storage) so they can be
 * inspected on devices without a console (TV). Nothing is sent anywhere
 * automatically: sending happens only from the settings button, to the
 * endpoint the user configured, with the user's token.
 *
 * Other plugins can log via window.UkDiag.log('tag', 'message').
 */
(function () {
  'use strict';

  if (window.plugin_uk_diag_ready) return;
  window.plugin_uk_diag_ready = true;

  var VERSION = '1.0.0';
  var STORE_KEY = 'uk_diag_log_v1';
  var MAX_ENTRIES = 200;
  var MAX_MSG = 500;
  var MAX_STACK = 1500;

  function setting(name, fallback) {
    try {
      var v = Lampa.Storage.field(name);
      if (v === undefined || v === null || v === '') v = Lampa.Storage.get(name, fallback);
      return (v === undefined || v === null) ? fallback : v;
    } catch (e) {
      return fallback;
    }
  }

  function load() {
    try {
      var raw = Lampa.Storage.get(STORE_KEY, []);
      if (typeof raw === 'string') raw = JSON.parse(raw || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch (e) {
      return [];
    }
  }

  function save(entries) {
    try { Lampa.Storage.set(STORE_KEY, entries.slice(-MAX_ENTRIES)); } catch (e) {}
  }

  function deviceInfo() {
    var info = {
      ua: String((window.navigator && navigator.userAgent) || '').slice(0, 300),
      href: String(window.location && location.href || '').slice(0, 300),
      lang: String(setting('language', '')),
      tmdb_lang: String(setting('tmdb_lang', ''))
    };
    try {
      if (window.Lampa && Lampa.Manifest) info.lampa_version = String(Lampa.Manifest.app_version || Lampa.Manifest.version || '');
      if (window.Lampa && Lampa.Platform) info.platform = String(Lampa.Platform.screen && Lampa.Platform.screen() || '');
    } catch (e) {}
    return info;
  }

  function add(type, message, stack) {
    try {
      var entries = load();
      var msg = String(message || '').slice(0, MAX_MSG);
      var now = Date.now();
      var last = entries[entries.length - 1];
      // Collapse repeats of the same error within 10 seconds.
      if (last && last.type === type && last.msg === msg && now - last.ts < 10000) {
        last.count = (last.count || 1) + 1;
        last.ts = now;
      } else {
        entries.push({
          ts: now,
          type: type,
          msg: msg,
          stack: stack ? String(stack).slice(0, MAX_STACK) : '',
          count: 1
        });
      }
      save(entries);
    } catch (e) { /* diagnostics must never break the app */ }
  }

  function fmtArgs(args) {
    var parts = [];
    for (var i = 0; i < args.length; i++) {
      var a = args[i];
      if (a instanceof Error) parts.push(a.message);
      else if (typeof a === 'object') {
        try { parts.push(JSON.stringify(a).slice(0, 300)); } catch (e) { parts.push('[object]'); }
      } else parts.push(String(a));
    }
    return parts.join(' ');
  }

  function installHooks() {
    var prevOnError = window.onerror;
    window.onerror = function (message, source, lineno, colno, error) {
      add('error', message + ' @ ' + String(source || '').slice(-120) + ':' + lineno + ':' + colno,
          error && error.stack);
      if (typeof prevOnError === 'function') return prevOnError.apply(this, arguments);
      return false;
    };

    if (window.addEventListener) {
      window.addEventListener('unhandledrejection', function (e) {
        var r = e && e.reason;
        add('rejection', r instanceof Error ? r.message : fmtArgs([r]), r && r.stack);
      });
    }

    if (window.console && console.error && !console.error.__uk_diag) {
      var origError = console.error;
      var wrapped = function () {
        add('console.error', fmtArgs(arguments));
        return origError.apply(console, arguments);
      };
      wrapped.__uk_diag = true;
      console.error = wrapped;
    }
  }

  function notify(text) {
    try {
      if (window.Lampa && Lampa.Noty) Lampa.Noty.show(text);
    } catch (e) {}
  }

  function send() {
    var endpoint = String(setting('uk_diag_endpoint', '') || '').replace(/\s+/g, '');
    var token = String(setting('uk_diag_token', '') || '');
    if (!endpoint) {
      notify('UK Diag: не вказано адресу сервера в налаштуваннях');
      return;
    }
    var payload = JSON.stringify({
      plugin: 'uk-diag',
      version: VERSION,
      sent_at: new Date().toISOString(),
      device: deviceInfo(),
      entries: load()
    });
    try {
      var xhr = new XMLHttpRequest();
      xhr.open('POST', endpoint, true);
      xhr.setRequestHeader('Content-Type', 'application/json');
      if (token) xhr.setRequestHeader('X-Diag-Token', token);
      xhr.timeout = 15000;
      xhr.onload = function () {
        notify(xhr.status >= 200 && xhr.status < 300
          ? 'UK Diag: лог надіслано (' + load().length + ' записів)'
          : 'UK Diag: сервер відповів ' + xhr.status);
      };
      xhr.onerror = function () { notify('UK Diag: не вдалося надіслати лог'); };
      xhr.ontimeout = function () { notify('UK Diag: таймаут надсилання'); };
      xhr.send(payload);
    } catch (e) {
      notify('UK Diag: помилка надсилання');
    }
  }

  function summaryText() {
    var entries = load();
    if (!entries.length) return 'Лог порожній';
    var lines = ['Записів: ' + entries.length];
    var tail = entries.slice(-5);
    for (var i = 0; i < tail.length; i++) {
      var d = new Date(tail[i].ts);
      lines.push(d.toLocaleTimeString() + ' [' + tail[i].type + '] ' + tail[i].msg.slice(0, 120));
    }
    return lines.join('\n');
  }

  function addSettings() {
    try {
      if (!Lampa.SettingsApi || !Lampa.SettingsApi.addComponent) return;
      Lampa.SettingsApi.addComponent({
        component: 'uk_diag',
        name: 'UK Diag',
        icon: '<svg height="36" viewBox="0 0 24 24" width="36" xmlns="http://www.w3.org/2000/svg"><path d="M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z" fill="currentColor"/></svg>'
      });
      Lampa.SettingsApi.addParam({
        component: 'uk_diag',
        param: { name: 'uk_diag_endpoint', type: 'input', values: '', placeholder: 'http://SERVER:8787/log', default: '' },
        field: { name: 'Адреса сервера логів', description: 'Куди надсилати лог за кнопкою нижче' }
      });
      Lampa.SettingsApi.addParam({
        component: 'uk_diag',
        param: { name: 'uk_diag_token', type: 'input', values: '', placeholder: 'токен', default: '' },
        field: { name: 'Токен сервера', description: 'Збігається з токеном на VPS' }
      });
      Lampa.SettingsApi.addParam({
        component: 'uk_diag',
        param: { name: 'uk_diag_send', type: 'button' },
        field: { name: 'Надіслати лог на сервер', description: 'Надсилає тільки за цією кнопкою' },
        onChange: function () { send(); }
      });
      Lampa.SettingsApi.addParam({
        component: 'uk_diag',
        param: { name: 'uk_diag_summary', type: 'button' },
        field: { name: 'Показати останні помилки', description: 'Короткий підсумок прямо на екрані' },
        onChange: function () { notify(summaryText()); }
      });
      Lampa.SettingsApi.addParam({
        component: 'uk_diag',
        param: { name: 'uk_diag_clear', type: 'button' },
        field: { name: 'Очистити лог', description: 'Видалити всі зібрані записи' },
        onChange: function () { save([]); notify('UK Diag: лог очищено'); }
      });
    } catch (e) { /* older Lampa: hooks still collect */ }
  }

  window.UkDiag = {
    version: VERSION,
    log: function (tag, message) { add('plugin:' + String(tag || 'log'), message); },
    entries: load,
    clear: function () { save([]); },
    send: send,
    summary: summaryText
  };

  installHooks();

  function start() {
    if (!window.Lampa) return;
    addSettings();
    add('plugin:uk-diag', 'started v' + VERSION);
  }

  if (window.appready) {
    start();
  } else if (window.Lampa && Lampa.Listener) {
    Lampa.Listener.follow('app', function (e) {
      if (e && e.type === 'ready') start();
    });
  }
})();
