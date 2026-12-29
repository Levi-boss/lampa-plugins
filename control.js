/**
 * control v1.0.1 — UK Control: plugin audit for Lampa
 *
 * Inventories installed/loaded plugins and flags the things that bite
 * on a TV: plain-http plugin URLs (code can be swapped in transit),
 * duplicate URLs, many plugins from one unknown host, disabled
 * leftovers. Cross-references UK Diag errors by plugin file name.
 *
 * Nothing is sent automatically. The audit can be shown on screen,
 * written into UK Diag, or sent to the user's own diag server
 * (reuses the UK Diag endpoint/token settings) from a button.
 */
(function () {
  'use strict';

  if (window.plugin_uk_control_ready) return;
  window.plugin_uk_control_ready = true;

  var VERSION = '1.0.1';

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
      if (window.UkDiag && UkDiag.log) UkDiag.log('uk-control', message);
    } catch (e) {}
  }

  function parseUrl(url) {
    var m = String(url || '').match(/^(https?):\/\/([^\/:?#]+)([^?#]*)/i);
    if (!m) return null;
    return { scheme: m[1].toLowerCase(), host: m[2].toLowerCase(), path: m[3] || '/' };
  }

  function cleanUrl(url) {
    // Lampac appends ?email=...&origin=... to plugin URLs: strip the
    // query for identity/dedupe and never report it (it carries email).
    return String(url || '').split(/[?#]/)[0];
  }

  function fileName(url) {
    var p = parseUrl(url);
    if (!p) return String(url || '');
    var parts = p.path.split('/');
    return parts[parts.length - 1] || p.host;
  }

  // Installed plugins: Lampa keeps them in Storage key "plugins"
  // as [{url|link, name, author, status}] (status 1 = enabled).
  function installedPlugins() {
    var out = [];
    try {
      var raw = Lampa.Storage.get('plugins', []);
      if (typeof raw === 'string') raw = JSON.parse(raw || '[]');
      if (Array.isArray(raw)) {
        raw.forEach(function (p) {
          if (!p) return;
          var url = cleanUrl(p.url || p.link || '');
          if (!url) return;
          out.push({
            url: url,
            name: String(p.name || ''),
            author: String(p.author || ''),
            status: (p.status === undefined ? 1 : Number(p.status)),
            source: 'installed'
          });
        });
      }
    } catch (e) {}
    return out;
  }

  // Actually loaded scripts (catches Lampac customPlugins and anything
  // injected outside the installed list). Same-origin app scripts are
  // skipped; only cross-origin .js counts as a plugin candidate.
  function loadedScripts() {
    var out = [];
    try {
      var seen = {};
      var entries = (window.performance && performance.getEntriesByType)
        ? performance.getEntriesByType('resource') : [];
      entries.forEach(function (e) {
        var url = cleanUrl(e.name || '');
        if (!/\.js($|\?)/i.test(url)) return;
        var p = parseUrl(url);
        if (!p) return;
        if (window.location && p.host === String(location.hostname).toLowerCase()) return;
        if (seen[url]) return;
        seen[url] = true;
        out.push({
          url: url,
          name: '',
          author: '',
          status: 1,
          source: 'loaded',
          duration_ms: Math.round(e.duration || 0),
          transfer_size: e.transferSize || 0
        });
      });
    } catch (e) {}
    return out;
  }

  function diagErrorsByFile() {
    var counts = {};
    try {
      if (!window.UkDiag || !UkDiag.entries) return counts;
      UkDiag.entries().forEach(function (e) {
        var text = String(e.msg || '') + ' ' + String(e.stack || '');
        var m = text.match(/([A-Za-z0-9_.-]+\.js)/g);
        if (m) { var uniq = {}; m.forEach(function (f) { uniq[f] = true; }); Object.keys(uniq).forEach(function (f) { counts[f] = (counts[f] || 0) + (e.count || 1); }); }
      });
    } catch (e) {}
    return counts;
  }

  function audit() {
    var installed = installedPlugins();
    var loaded = loadedScripts();
    var byUrl = {};
    installed.concat(loaded).forEach(function (p) {
      if (!byUrl[p.url]) byUrl[p.url] = p;
      else if (p.source === 'loaded') {
        byUrl[p.url].loaded = true;
        byUrl[p.url].duration_ms = p.duration_ms;
      }
    });
    var plugins = Object.keys(byUrl).map(function (u) { return byUrl[u]; });
    var errors = diagErrorsByFile();

    var urlCounts = {};
    var hostCounts = {};
    installed.forEach(function (p) { urlCounts[p.url] = (urlCounts[p.url] || 0) + 1; });
    plugins.forEach(function (p) {
      var parsed = parseUrl(p.url);
      p.host = parsed ? parsed.host : '';
      p.scheme = parsed ? parsed.scheme : '';
      p.file = fileName(p.url);
      if (p.host) hostCounts[p.host] = (hostCounts[p.host] || 0) + 1;
      p.errors = errors[p.file] || errors[p.file + '.js'] || 0;
      p.flags = [];
      var ownHost = window.location && p.host === String(location.hostname).toLowerCase();
      if (p.scheme === 'http' && ownHost) p.flags.push('own-server');
      else if (p.scheme === 'http') p.flags.push('http');
      if (p.status === 0) p.flags.push('disabled');
      if (p.errors > 0) p.flags.push('errors:' + p.errors);
      if (/\.github\.io$/.test(p.host)) p.flags.push('github-pages');
    });

    var duplicates = Object.keys(urlCounts).filter(function (u) { return urlCounts[u] > 1; });
    var http = plugins.filter(function (p) { return p.flags.indexOf('http') !== -1; });
    var disabled = plugins.filter(function (p) { return p.status === 0; });
    var withErrors = plugins.filter(function (p) { return p.errors > 0; });
    var topHosts = Object.keys(hostCounts)
      .map(function (h) { return { host: h, count: hostCounts[h] }; })
      .sort(function (a, b) { return b.count - a.count; })
      .slice(0, 5);

    return {
      version: VERSION,
      at: new Date().toISOString(),
      total: plugins.length,
      installed: installed.length,
      loaded: loaded.length,
      http: http.length,
      disabled: disabled.length,
      duplicates: duplicates,
      with_errors: withErrors.map(function (p) { return p.file + ' x' + p.errors; }),
      top_hosts: topHosts,
      plugins: plugins.map(function (p) {
        return {
          name: p.name, author: p.author, url: p.url, host: p.host,
          scheme: p.scheme, status: p.status, source: p.source,
          loaded: !!p.loaded || p.source === 'loaded',
          duration_ms: p.duration_ms || 0, errors: p.errors, flags: p.flags
        };
      })
    };
  }

  function summaryText(report) {
    var r = report || audit();
    var lines = [
      'Плагінів: ' + r.total + ' (установлено ' + r.installed + ', завантажено ' + r.loaded + ')'
    ];
    if (r.http) lines.push('⚠ по http: ' + r.http + ' — код можуть підмінити по дорозі');
    if (r.disabled) lines.push('Вимкнених: ' + r.disabled);
    if (r.duplicates.length) lines.push('⚠ дублі адрес: ' + r.duplicates.length);
    if (r.with_errors.length) lines.push('⚠ з помилками в UK Diag: ' + r.with_errors.join(', '));
    if (!r.http && !r.duplicates.length && !r.with_errors.length) lines.push('Критичних прапорців нема');
    if (r.top_hosts.length) {
      lines.push('Хости: ' + r.top_hosts.map(function (h) { return h.host + '×' + h.count; }).join(', '));
    }
    return lines.join('\n');
  }

  function sendReport() {
    var endpoint = String(setting('uk_diag_endpoint', '') || '').replace(/\s+/g, '');
    var token = String(setting('uk_diag_token', '') || '');
    if (!endpoint) {
      notify('UK Control: спочатку впиши адресу сервера в UK Diag');
      return;
    }
    var report = audit();
    var payload = JSON.stringify({
      plugin: 'uk-control',
      version: VERSION,
      sent_at: new Date().toISOString(),
      entries: [{ ts: Date.now(), type: 'plugin:uk-control', msg: summaryText(report).replace(/\n/g, ' | '), count: 1 }],
      audit: report
    });
    try {
      var xhr = new XMLHttpRequest();
      xhr.open('POST', endpoint, true);
      xhr.setRequestHeader('Content-Type', 'application/json');
      if (token) xhr.setRequestHeader('X-Diag-Token', token);
      xhr.timeout = 15000;
      xhr.onload = function () {
        notify(xhr.status >= 200 && xhr.status < 300
          ? 'UK Control: аудит надіслано (' + report.total + ' плагінів)'
          : 'UK Control: сервер відповів ' + xhr.status);
      };
      xhr.onerror = function () { notify('UK Control: не вдалося надіслати аудит'); };
      xhr.ontimeout = function () { notify('UK Control: таймаут надсилання'); };
      xhr.send(payload);
    } catch (e) {
      notify('UK Control: помилка надсилання');
    }
  }

  function addSettings() {
    try {
      if (!Lampa.SettingsApi || !Lampa.SettingsApi.addComponent) return;
      Lampa.SettingsApi.addComponent({
        component: 'uk_control',
        name: 'UK Control',
        icon: '<svg height="36" viewBox="0 0 24 24" width="36" xmlns="http://www.w3.org/2000/svg"><path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 16l-4-4 1.41-1.41L10 14.17l6.59-6.59L18 9l-8 8z" fill="currentColor"/></svg>'
      });
      Lampa.SettingsApi.addParam({
        component: 'uk_control',
        param: { name: 'uk_control_audit', type: 'button' },
        field: { name: 'Аудит плагінів', description: 'Скільки плагінів, хто по http, дублі, помилки' },
        onChange: function () {
          var report = audit();
          notify(summaryText(report));
          diagLog(summaryText(report).replace(/\n/g, ' | '));
        }
      });
      Lampa.SettingsApi.addParam({
        component: 'uk_control',
        param: { name: 'uk_control_send', type: 'button' },
        field: { name: 'Надіслати аудит на сервер', description: 'Повний список плагінів на твій VPS (адреса з UK Diag)' },
        onChange: function () { sendReport(); }
      });
    } catch (e) { /* older Lampa */ }
  }

  window.UkControl = {
    version: VERSION,
    audit: audit,
    summary: summaryText,
    send: sendReport
  };

  function start() {
    if (!window.Lampa) return;
    addSettings();
    // Give other plugins a moment to load before counting scripts.
    setTimeout(function () {
      try {
        var r = audit();
        diagLog('started v' + VERSION + ', plugins=' + r.total + ' http=' + r.http +
          ' disabled=' + r.disabled + ' dup=' + r.duplicates.length);
      } catch (e) {}
    }, 3000);
  }

  if (window.appready) {
    start();
  } else if (window.Lampa && Lampa.Listener) {
    Lampa.Listener.follow('app', function (e) {
      if (e.type === 'ready') start();
    });
  }
})();
