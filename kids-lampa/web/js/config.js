/* Config: config.json + remote GET /settings (uk_* keys only). Secrets never hardcoded. */
(function (w) {
  'use strict';

  var DEFAULTS = {
    uk_lampac_url: '',
    uk_lampac_token: '',
    uk_account_email: '',
    uk_kids_pin: '0000',
    uk_diag_url: '',
    uk_diag_token: '',
    uk_tmdb_key: '',
    uk_tmdb_lang: 'uk-UA',
    uk_tmdb_proxy: '',
    uk_player: 'inner',
    uk_web_url: '',
    uk_poster_size: 'w185',
    uk_max_rows: 24
  };

  var current = {};
  Object.keys(DEFAULTS).forEach(function (k) { current[k] = DEFAULTS[k]; });

  function applyMap(map) {
    if (!map || typeof map !== 'object') return 0;
    var n = 0;
    Object.keys(map).forEach(function (key) {
      if (key.indexOf('uk_') !== 0) return;
      if (map[key] === undefined || map[key] === null) return;
      current[key] = map[key];
      n++;
    });
    return n;
  }

  function loadLocal() {
    var stored = w.KidsStorage.get('config', {});
    applyMap(stored);
  }

  function persist() {
    w.KidsStorage.set('config', current);
  }

  function xhrJson(method, url, headers, body, timeout, done) {
    try {
      var xhr = new XMLHttpRequest();
      xhr.open(method, url, true);
      xhr.timeout = timeout || 10000;
      if (headers) {
        Object.keys(headers).forEach(function (h) { xhr.setRequestHeader(h, headers[h]); });
      }
      xhr.onload = function () { done(xhr.status, xhr.responseText); };
      xhr.onerror = function () { done(0, ''); };
      xhr.ontimeout = function () { done(-1, ''); };
      xhr.send(body || null);
    } catch (e) {
      done(0, '');
    }
  }

  function loadFile(done) {
    xhrJson('GET', 'config.json', null, null, 5000, function (status, text) {
      if (status >= 200 && status < 300) {
        try { applyMap(JSON.parse(text)); persist(); } catch (e) {}
      }
      done();
    });
  }

  function diagBase() {
    return String(current.uk_diag_url || '').replace(/\s+/g, '').replace(/\/log\/?$/, '').replace(/\/$/, '');
  }

  function loadRemote(done) {
    var base = diagBase();
    var token = String(current.uk_diag_token || '');
    if (!base) { done(0); return; }
    var headers = {};
    if (token) headers['X-Diag-Token'] = token;
    xhrJson('GET', base + '/settings', headers, null, 10000, function (status, text) {
      var n = 0;
      if (status >= 200 && status < 300) {
        try {
          var data = JSON.parse(text);
          n = applyMap((data && data.settings) || data || {});
          persist();
        } catch (e) {}
      }
      done(n);
    });
  }

  function get(key) {
    return current[key];
  }

  function all() {
    return current;
  }

  w.KidsConfig = {
    loadLocal: loadLocal,
    loadFile: loadFile,
    loadRemote: loadRemote,
    get: get,
    all: all,
    applyMap: applyMap,
    persist: persist,
    diagBase: diagBase,
    defaults: DEFAULTS
  };
})(window);
