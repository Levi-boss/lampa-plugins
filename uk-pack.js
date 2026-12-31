/**
 * uk-pack v1.10.0 — всі UK-плагіни в одному файлі
 *
 * Модулі: Diag, Fallback, Control, Badge, Backup, Continue,
 * Rating, Trailer, Speed, Remote, IPTV.
 * Кожен вмикається окремою галочкою в налаштуваннях "UK Pack"
 * (пункт також є в головному меню). Зміна галочки діє після
 * перезапуску Lampa. Налаштування самих модулів лишаються
 * у своїх розділах, як раніше.
 *
 * v1.8.0 — UK IPTV переписано: вкладки категорій зверху,
 * картки каналів, EPG, типовий плейлист ua.m3u.
 * v1.8.1 — виправлено падіння налаштувань UK IPTV, якщо в
 * uk_iptv_playlists збережено рядок адрес.
 * v1.9.0 — UK IPTV запускає канали через IPTV-плеєр Lampa
 * і має власний запасний плеєр на hls.js.
 * v1.10.0 — рядок UK IPTV на головній і одноразове
 * заповнення обраного: Прямий, Перший, 5 канал.
 */
(function () {
  'use strict';
  if (window.plugin_uk_pack_ready) return;
  window.plugin_uk_pack_ready = true;

  var VERSION = '1.10.0';
  var MODULES = [
    { key: 'diag', setting: 'uk_pack_diag', label: 'UK Diag — лог помилок' },
    { key: 'fallback', setting: 'uk_pack_fallback', label: 'UK Fallback — опис українською' },
    { key: 'control', setting: 'uk_pack_control', label: 'UK Control — аудит плагінів' },
    { key: 'badge', setting: 'uk_pack_badge', label: 'UK Badge — доступність UA/PT' },
    { key: 'backup', setting: 'uk_pack_backup', label: 'UK Backup — бекап і парування' },
    { key: 'continue', setting: 'uk_pack_continue', label: 'UK Continue — продовжити перегляд' },
    { key: 'rating', setting: 'uk_pack_rating', label: 'UK Rating — рейтинг TMDB' },
    { key: 'trailer', setting: 'uk_pack_trailer', label: 'UK Trailer — трейлери' },
    { key: 'speed', setting: 'uk_pack_speed', label: 'UK Speed — тест швидкості' },
    { key: 'remote', setting: 'uk_pack_remote', label: 'UK Remote — налаштування з сервера' },
    { key: 'iptv', setting: 'uk_pack_iptv', label: 'UK IPTV — власний IPTV без CUB' },
  ];

  function enabled(setting) {
    try {
      var v = Lampa.Storage.field(setting);
      if (v === undefined || v === null || v === '') v = Lampa.Storage.get(setting, true);
      return v !== false && v !== 'false' && v !== 0;
    } catch (e) { return true; }
  }

  function addSettings() {
    if (!Lampa.SettingsApi || !Lampa.SettingsApi.addComponent) return;
    Lampa.SettingsApi.addComponent({
      component: 'uk_pack',
      name: 'UK Pack',
      icon: '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>'
    });
    MODULES.forEach(function (m) {
      Lampa.SettingsApi.addParam({
        component: 'uk_pack',
        param: { name: m.setting, type: 'trigger', default: true },
        field: {
          name: m.label,
          description: 'Діє після перезапуску Lampa'
        }
      });
    });
  }


  function openPack() {
    if (!Lampa.Select || !Lampa.Controller) {
      if (Lampa.Noty) Lampa.Noty.show('UK Pack: Налаштування → UK Pack');
      return;
    }
    var previous = Lampa.Controller.enabled().name;
    var items = MODULES.map(function (m) {
      return {
        title: (enabled(m.setting) ? '✅ ' : '❌ ') + m.label,
        subtitle: 'Натисни, щоб ' + (enabled(m.setting) ? 'вимкнути' : 'увімкнути') + '. Діє після перезапуску Lampa',
        module: m
      };
    });
    items.push({ title: 'Закрити' });
    Lampa.Select.show({
      title: 'UK Pack — модулі',
      items: items,
      onSelect: function (item) {
        Lampa.Controller.toggle(previous);
        if (item.module) {
          Lampa.Storage.set(item.module.setting, !enabled(item.module.setting));
          if (Lampa.Noty) Lampa.Noty.show(item.module.label + ': ' + (enabled(item.module.setting) ? 'увімкнено' : 'вимкнено') + '. Перезапусти Lampa');
          setTimeout(openPack, 50);
        }
      },
      onBack: function () { Lampa.Controller.toggle(previous); }
    });
  }

  function addMenu() {
    if (!Lampa.Menu || !Lampa.Menu.addButton) return;
    Lampa.Menu.addButton(
      '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
      'UK Pack',
      function () { openPack(); }
    );
  }

  function sanitizeSelect(name, allowed, fallback) {
    try {
      var v = Lampa.Storage.get(name, fallback);
      if (allowed.indexOf(String(v)) < 0) Lampa.Storage.set(name, fallback);
    } catch (e) {}
  }

  function sanitizeSettings() {
    sanitizeSelect('uk_fallback_order', ['uk-orig-en', 'uk-en-orig', 'uk-en'], 'uk-orig-en');
    sanitizeSelect('uk_badge_countries', ['ua-pt', 'ua', 'pt'], 'ua-pt');
    sanitizeSelect('uk_iptv_player', ['auto', 'lampa', 'custom'], 'auto');
  }

  function init() {
    sanitizeSettings();
    addSettings();
    addMenu();
    try {
      if (window.UkDiag && UkDiag.log) UkDiag.log('uk-pack', 'started ' + VERSION);
    } catch (e) {}
  }

  window.UkPack = { version: VERSION, modules: MODULES, enabled: enabled };

  if (window.appready) init();
  else if (Lampa.Listener) {
    Lampa.Listener.follow('app', function (e) {
      if (e.type === 'ready') init();
    });
  }
})();


/* ===== модуль UK Diag — лог помилок ===== */
if (window.UkPack && window.UkPack.enabled('uk_pack_diag')) {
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
      href: redact(window.location && location.href).slice(0, 300),
      lang: String(setting('language', '')),
      tmdb_lang: String(setting('tmdb_lang', ''))
    };
    try {
      if (window.Lampa && Lampa.Manifest) info.lampa_version = String(Lampa.Manifest.app_version || Lampa.Manifest.version || '');
      if (window.Lampa && Lampa.Platform) info.platform = String(Lampa.Platform.screen && Lampa.Platform.screen() || '');
    } catch (e) {}
    return info;
  }

  // Strip query and hash from URLs: they may carry email or tokens.
  function redact(v) {
    return String(v || '').replace(/(https?:\/\/[^\s?#"']+)[?#][^\s"']*/g, '$1');
  }

  function add(type, message, stack) {
    try {
      var entries = load();
      var msg = redact(message).slice(0, MAX_MSG);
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
          stack: stack ? redact(stack).slice(0, MAX_STACK) : '',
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
      entries: load().map(function (e) {
        // entries saved by the previous version are not redacted yet
        e.msg = redact(e.msg);
        e.stack = redact(e.stack);
        return e;
      })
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

}

/* ===== модуль UK Fallback — опис українською ===== */
if (window.UkPack && window.UkPack.enabled('uk_pack_fallback')) {
/**
 * uk-fallback v2.0.1 — Lampa plugin
 *
 * When Ukrainian is selected and a TMDB card has no overview,
 * fetch TMDB translations and fill overview (and optionally
 * title/tagline) in the order: Ukrainian -> original language -> English
 * (order is configurable in settings).
 *
 * v2 changes vs v1:
 *  - no request at all when the card already has an overview;
 *  - persistent cache in Lampa.Storage (30 days, negative cache 3 days);
 *  - title/tagline fallback;
 *  - settings: language order, title fallback on/off, debug log;
 *  - in-flight request de-duplication.
 */
(function () {
  'use strict';

  if (window.plugin_uk_fallback_overview_ready) return;
  window.plugin_uk_fallback_overview_ready = true;

  var VERSION = '2.0.1';
  var CACHE_KEY = 'uk_fallback_cache_v2';
  var TTL_OK = 30 * 24 * 60 * 60 * 1000;
  var TTL_NONE = 3 * 24 * 60 * 60 * 1000;
  var CACHE_MAX = 300;
  var INFLIGHT = {};

  function cleanText(val) {
    if (!val) return '';
    return String(val).replace(/^\s+|\s+$/g, '');
  }

  function setting(name, fallback) {
    try {
      var v = Lampa.Storage.field(name);
      if (v === undefined || v === null || v === '') v = Lampa.Storage.get(name, fallback);
      return (v === undefined || v === null || v === '') ? fallback : v;
    } catch (e) {
      return fallback;
    }
  }

  function debug() {
    if (setting('uk_fallback_debug', false)) {
      var parts = Array.prototype.slice.call(arguments);
      if (window.console && console.log) {
        console.log.apply(console, ['[uk-fallback]'].concat(parts));
      }
      // Mirror into UK Diag (if installed) so debug lines can be sent
      // from a TV without a console. Only while debug is enabled.
      try {
        if (window.UkDiag && UkDiag.log) {
          UkDiag.log('uk-fallback', parts.map(function (a) {
            return (a instanceof Error) ? a.message : String(a);
          }).join(' '));
        }
      } catch (e) {}
    }
  }

  function isUkSelected() {
    var tmdbLang = String(setting('tmdb_lang', '') || '').toLowerCase();
    var uiLang = String(setting('language', '') || '').toLowerCase();
    var lang = tmdbLang || uiLang;
    return lang.indexOf('uk') === 0;
  }

  function getMethod(e, movie) {
    var method = (e.object && e.object.method) || movie.media_type || '';
    if (method === 'movie' || method === 'tv') return method;
    if (movie.original_name || movie.first_air_date || movie.number_of_seasons) return 'tv';
    return 'movie';
  }

  function getTmdbId(e, movie) {
    var source = String((e.object && e.object.source) || movie.source || 'tmdb').toLowerCase();
    if (source !== 'tmdb' && source !== 'cub') return '';
    var id = movie.tmdb_id || movie.id || '';
    return /^\d+$/.test(String(id)) ? String(id) : '';
  }

  function buildTranslationsUrl(method, id) {
    var url = Lampa.TMDB.api(method + '/' + id + '/translations');
    var key = (typeof Lampa.TMDB.key === 'function') ? Lampa.TMDB.key() : '';
    if (key && url.indexOf('api_key=') === -1) {
      url += (url.indexOf('?') === -1 ? '?' : '&') + 'api_key=' + encodeURIComponent(key);
    }
    return url;
  }

  // ---- persistent cache -------------------------------------------------
  function cacheLoad() {
    try {
      var raw = Lampa.Storage.get(CACHE_KEY, {});
      if (typeof raw === 'string') raw = JSON.parse(raw || '{}');
      return (raw && typeof raw === 'object') ? raw : {};
    } catch (e) {
      return {};
    }
  }

  function cacheSave(cache) {
    try {
      var keys = Object.keys(cache);
      if (keys.length > CACHE_MAX) {
        keys.sort(function (a, b) { return (cache[a].ts || 0) - (cache[b].ts || 0); });
        for (var i = 0; i < keys.length - CACHE_MAX; i++) delete cache[keys[i]];
      }
      Lampa.Storage.set(CACHE_KEY, cache);
    } catch (e) { /* storage full/unavailable: plugin still works uncached */ }
  }

  function cacheGet(key) {
    var entry = cacheLoad()[key];
    if (!entry || !entry.ts) return undefined;
    var ttl = entry.none ? TTL_NONE : TTL_OK;
    if (Date.now() - entry.ts > ttl) return undefined;
    return entry;
  }

  function cachePut(key, entry) {
    var cache = cacheLoad();
    entry.ts = Date.now();
    cache[key] = entry;
    cacheSave(cache);
  }

  // ---- translation picking ---------------------------------------------
  function getCountryCodes(movie) {
    var codes = [], i;
    if (movie.origin_country) {
      for (i = 0; i < movie.origin_country.length; i++) {
        codes.push(String(movie.origin_country[i]).toUpperCase());
      }
    }
    if (movie.production_countries) {
      for (i = 0; i < movie.production_countries.length; i++) {
        var pc = movie.production_countries[i];
        if (pc && pc.iso_3166_1) codes.push(String(pc.iso_3166_1).toUpperCase());
      }
    }
    return codes;
  }

  function findTranslation(list, lang, preferredCountries) {
    if (!list || !list.length || !lang) return null;
    lang = String(lang).toLowerCase();
    var fallback = null;
    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      if (!item || !item.data) continue;
      if (String(item.iso_639_1 || '').toLowerCase() !== lang) continue;
      var data = {
        overview: cleanText(item.data.overview),
        title: cleanText(item.data.title || item.data.name),
        tagline: cleanText(item.data.tagline)
      };
      if (!data.overview && !data.title && !data.tagline) continue;
      var country = String(item.iso_3166_1 || '').toUpperCase();
      if (preferredCountries && preferredCountries.indexOf(country) !== -1) return data;
      if (!fallback) fallback = data;
    }
    return fallback;
  }

  function languageOrder(movie) {
    var orig = String(movie.original_language || '').toLowerCase();
    var order = String(setting('uk_fallback_order', 'uk-orig-en'));
    var seq;
    if (order === 'uk-en-orig') seq = ['uk', 'en', orig];
    else if (order === 'uk-en') seq = ['uk', 'en'];
    else seq = ['uk', orig, 'en'];
    var out = [];
    for (var i = 0; i < seq.length; i++) {
      if (seq[i] && out.indexOf(seq[i]) === -1) out.push(seq[i]);
    }
    return out;
  }

  function pickBest(translations, movie) {
    var countries = getCountryCodes(movie);
    var orig = String(movie.original_language || '').toLowerCase();
    var order = languageOrder(movie);
    var picked = { overview: '', title: '', tagline: '', lang: '' };
    for (var i = 0; i < order.length; i++) {
      var lang = order[i];
      var preferred = lang === 'uk' ? ['UA'] : lang === 'en' ? ['US', 'GB'] : countries;
      var data = findTranslation(translations, lang, preferred);
      if (!data) continue;
      if (!picked.overview && data.overview) {
        picked.overview = data.overview;
        picked.lang = lang;
      }
      if (!picked.title && data.title) picked.title = data.title;
      if (!picked.tagline && data.tagline) picked.tagline = data.tagline;
      if (picked.overview && picked.title && picked.tagline) break;
      if (lang === orig && picked.overview) break;
    }
    return (picked.overview || picked.title || picked.tagline) ? picked : null;
  }

  // ---- applying to the card --------------------------------------------
  function setText(render, selectors, text) {
    if (!render || !render.find || !text) return;
    for (var i = 0; i < selectors.length; i++) {
      var el = render.find(selectors[i]);
      if (el && el.length) el.text(text);
    }
  }

  function applyPicked(render, movie, picked) {
    if (picked.overview) {
      movie.overview = picked.overview;
      setText(render, ['.full-descr__text', '.full-start-new__descr', '.full-start__descr'], picked.overview);
    }
    if (setting('uk_fallback_title', true)) {
      var currentTitle = cleanText(movie.title || movie.name);
      var originalTitle = cleanText(movie.original_title || movie.original_name);
      // Only replace a missing or untranslated (original) title.
      if (picked.title && (!currentTitle || currentTitle === originalTitle)) {
        if (movie.title !== undefined || movie.original_title) movie.title = picked.title;
        if (movie.name !== undefined || movie.original_name) movie.name = picked.title;
        setText(render, ['.full-start-new__title', '.full-start__title'], picked.title);
      }
      if (picked.tagline && !cleanText(movie.tagline)) {
        movie.tagline = picked.tagline;
        setText(render, ['.full-start-new__tagline', '.full-start__tagline'], picked.tagline);
      }
    }
  }

  function handleFullCard(e) {
    try {
      if (!e || e.type !== 'complite') return;
      if (!isUkSelected()) return;

      var movie = e.data && e.data.movie;
      if (!movie) return;

      // v2: card already has an overview -> nothing to do, no request.
      if (cleanText(movie.overview)) { debug('overview present, skip'); return; }

      var id = getTmdbId(e, movie);
      if (!id) return;

      var method = getMethod(e, movie);
      var render = e.object && e.object.activity ? e.object.activity.render() : null;
      var cacheKey = method + ':' + id;

      var cached = cacheGet(cacheKey);
      if (cached !== undefined) {
        debug('cache hit', cacheKey, cached.none ? '(none)' : cached.lang);
        if (!cached.none) applyPicked(render, movie, cached);
        return;
      }
      if (INFLIGHT[cacheKey]) return;
      INFLIGHT[cacheKey] = true;

      var network = new Lampa.Reguest();
      network.timeout(10000);
      network.silent(
        buildTranslationsUrl(method, id),
        function (res) {
          delete INFLIGHT[cacheKey];
          try {
            if (typeof res === 'string') res = JSON.parse(res);
            var picked = (res && res.translations) ? pickBest(res.translations, movie) : null;
            if (!picked) {
              cachePut(cacheKey, { none: true });
              debug('no translation found', cacheKey);
              return;
            }
            cachePut(cacheKey, picked);
            debug('applied', cacheKey, 'lang=' + picked.lang);
            applyPicked(render, movie, picked);
          } catch (err) {
            debug('parse error', err);
          }
        },
        function () {
          delete INFLIGHT[cacheKey];
          debug('request failed', cacheKey);
        }
      );
    } catch (err) {
      debug('error', err);
    }
  }

  // ---- settings ---------------------------------------------------------
  function addSettings() {
    try {
      if (!Lampa.SettingsApi || !Lampa.SettingsApi.addComponent) return;
      Lampa.SettingsApi.addComponent({
        component: 'uk_fallback',
        name: 'UK Fallback',
        icon: '<svg height="36" viewBox="0 0 24 24" width="36" xmlns="http://www.w3.org/2000/svg"><path d="M12.87 15.07l-2.54-2.51.03-.03c1.74-1.94 2.98-4.17 3.71-6.53H17V4h-7V2H8v2H1v1.99h11.17C11.5 7.92 10.44 9.75 9 11.35 8.07 10.32 7.3 9.19 6.69 8h-2c.73 1.63 1.73 3.17 2.98 4.56l-5.09 5.02L4 19l5-5 3.11 3.11.76-2.04zM18.5 10h-2L12 22h2l1.12-3h4.75L21 22h2l-4.5-12zm-2.62 7l1.62-4.33L19.12 17h-3.24z" fill="currentColor"/></svg>'
      });
      Lampa.SettingsApi.addParam({
        component: 'uk_fallback',
        param: {
          name: 'uk_fallback_order',
          type: 'select',
          values: {
            'uk-orig-en': 'Українська → оригінал → англійська',
            'uk-en-orig': 'Українська → англійська → оригінал',
            'uk-en': 'Українська → англійська'
          },
          default: 'uk-orig-en'
        },
        field: { name: 'Порядок мов опису', description: 'Який переклад підставляти, якщо українського немає' }
      });
      Lampa.SettingsApi.addParam({
        component: 'uk_fallback',
        param: { name: 'uk_fallback_title', type: 'trigger', default: true },
        field: { name: 'Підставляти назву і слоган', description: 'Якщо назва не перекладена або відсутня' }
      });
      Lampa.SettingsApi.addParam({
        component: 'uk_fallback',
        param: { name: 'uk_fallback_debug', type: 'trigger', default: false },
        field: { name: 'Debug-лог у консоль', description: 'Для діагностики плагіна' }
      });
    } catch (e) { /* older Lampa without SettingsApi: defaults apply */ }
  }

  function start() {
    if (!window.Lampa || !Lampa.Listener || !Lampa.TMDB || !Lampa.Reguest) return;
    addSettings();
    Lampa.Listener.follow('full', handleFullCard);
    debug('started, version', VERSION);
  }

  if (window.appready) {
    start();
  } else if (window.Lampa && Lampa.Listener) {
    Lampa.Listener.follow('app', function (e) {
      if (e && e.type === 'ready') start();
    });
  }
})();

}

/* ===== модуль UK Control — аудит плагінів ===== */
if (window.UkPack && window.UkPack.enabled('uk_pack_control')) {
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

}

/* ===== модуль UK Badge — доступність UA/PT ===== */
if (window.UkPack && window.UkPack.enabled('uk_pack_badge')) {
/**
 * badge v1.0.1 — Ukrainian availability badge for Lampa
 *
 * On a movie/TV card shows where it is legally available in Ukraine
 * (and optionally Portugal) according to TMDB watch providers
 * (JustWatch data): subscription, free, rent, buy.
 *
 * Example line under the description:
 *   🇺🇦 Netflix, MEGOGO · 🇵🇹 Max, Netflix
 * If there is no data for a country, nothing is shown for it.
 * Results are cached in Lampa.Storage for 7 days.
 */
(function () {
  'use strict';

  if (window.plugin_uk_badge_ready) return;
  window.plugin_uk_badge_ready = true;

  var VERSION = '1.0.1';
  var CACHE_KEY = 'uk_badge_cache_v1';
  var CACHE_MAX = 300;
  var TTL = 7 * 24 * 60 * 60 * 1000;
  var INFLIGHT = {};

  var COUNTRIES = {
    UA: { flag: '🇺🇦', name: 'Україна' },
    PT: { flag: '🇵🇹', name: 'Португалія' }
  };
  var TYPE_LABELS = {
    flatrate: '',
    free: 'безкоштовно',
    ads: 'з рекламою',
    rent: 'оренда',
    buy: 'купівля'
  };
  var TYPE_ORDER = ['flatrate', 'free', 'ads', 'rent', 'buy'];

  function setting(name, fallback) {
    try {
      var v = Lampa.Storage.field(name);
      if (v === undefined || v === null || v === '') v = Lampa.Storage.get(name, fallback);
      return (v === undefined || v === null) ? fallback : v;
    } catch (e) {
      return fallback;
    }
  }

  function debug() {
    if (!setting('uk_badge_debug', false)) return;
    var parts = Array.prototype.slice.call(arguments);
    if (window.console && console.log) console.log.apply(console, ['[uk-badge]'].concat(parts));
    try {
      if (window.UkDiag && UkDiag.log) {
        UkDiag.log('uk-badge', parts.map(function (a) {
          return (a instanceof Error) ? a.message : String(a);
        }).join(' '));
      }
    } catch (e) {}
  }

  function countriesWanted() {
    var mode = String(setting('uk_badge_countries', 'ua-pt'));
    if (mode === 'ua') return ['UA'];
    if (mode === 'pt') return ['PT'];
    return ['UA', 'PT'];
  }

  function getMethod(e, movie) {
    var method = (e.object && e.object.method) || movie.media_type || '';
    if (method === 'movie' || method === 'tv') return method;
    if (movie.original_name || movie.first_air_date || movie.number_of_seasons) return 'tv';
    return 'movie';
  }

  function getTmdbId(e, movie) {
    var source = String((e.object && e.object.source) || movie.source || 'tmdb').toLowerCase();
    if (source !== 'tmdb' && source !== 'cub') return '';
    var id = movie.tmdb_id || movie.id || '';
    return /^\d+$/.test(String(id)) ? String(id) : '';
  }

  function buildUrl(method, id) {
    var url = Lampa.TMDB.api(method + '/' + id + '/watch/providers');
    var key = (typeof Lampa.TMDB.key === 'function') ? Lampa.TMDB.key() : '';
    if (key && url.indexOf('api_key=') === -1) {
      url += (url.indexOf('?') === -1 ? '?' : '&') + 'api_key=' + encodeURIComponent(key);
    }
    return url;
  }

  // ---- cache ------------------------------------------------------------
  function cacheLoad() {
    try {
      var raw = Lampa.Storage.get(CACHE_KEY, {});
      if (typeof raw === 'string') raw = JSON.parse(raw || '{}');
      return (raw && typeof raw === 'object') ? raw : {};
    } catch (e) {
      return {};
    }
  }

  function cacheGet(key) {
    var entry = cacheLoad()[key];
    if (!entry || !entry.ts) return undefined;
    if (Date.now() - entry.ts > TTL) return undefined;
    return entry;
  }

  function cachePut(key, entry) {
    try {
      var cache = cacheLoad();
      entry.ts = Date.now();
      cache[key] = entry;
      var keys = Object.keys(cache);
      if (keys.length > CACHE_MAX) {
        keys.sort(function (a, b) { return (cache[a].ts || 0) - (cache[b].ts || 0); });
        for (var i = 0; i < keys.length - CACHE_MAX; i++) delete cache[keys[i]];
      }
      Lampa.Storage.set(CACHE_KEY, cache);
    } catch (e) {}
  }

  // ---- providers -> text --------------------------------------------------
  function providersText(results) {
    var chunks = [];
    countriesWanted().forEach(function (code) {
      var country = results && results[code];
      if (!country) return;
      var names = [];
      var seen = {};
      TYPE_ORDER.forEach(function (type) {
        (country[type] || []).forEach(function (p) {
          var name = String(p.provider_name || '').trim();
          // "Apple TV Amazon Channel" next to "Apple TV" is the same service.
          name = name.replace(/ Amazon Channel$/i, '');
          if (!name || seen[name]) return;
          seen[name] = true;
          var label = TYPE_LABELS[type];
          names.push(label ? name + ' (' + label + ')' : name);
        });
      });
      if (names.length) {
        chunks.push(COUNTRIES[code].flag + ' ' + names.slice(0, 6).join(', '));
      }
    });
    return chunks.join('  ·  ');
  }

  function applyBadge(render, text) {
    if (!render || !render.find || !text) return false;
    if (render.find('.uk-badge').length) return true;
    var anchors = ['.full-descr__text', '.full-start-new__descr', '.full-start__descr',
      '.full-start-new__tagline', '.full-start__title', '.full-start-new__title'];
    for (var i = 0; i < anchors.length; i++) {
      var el = render.find(anchors[i]);
      if (el && el.length) {
        var div = document.createElement('div');
        div.className = 'uk-badge';
        div.style.cssText = 'margin-top:0.6em;font-size:0.95em;opacity:0.9;line-height:1.4';
        div.textContent = text;
        el.first().after(div);
        return true;
      }
    }
    return false;
  }

  function handleFullCard(e) {
    try {
      if (!e || e.type !== 'complite') return;
      var movie = e.data && e.data.movie;
      if (!movie) return;
      var id = getTmdbId(e, movie);
      if (!id) return;
      var method = getMethod(e, movie);
      var render = e.object && e.object.activity ? e.object.activity.render() : null;
      var cacheKey = method + ':' + id + ':' + countriesWanted().join('-');

      var cached = cacheGet(cacheKey);
      if (cached !== undefined) {
        debug('cache hit', cacheKey, cached.text || '(none)');
        if (cached.text) applyBadge(render, cached.text);
        return;
      }
      if (INFLIGHT[cacheKey]) return;
      INFLIGHT[cacheKey] = true;

      var network = new Lampa.Reguest();
      network.timeout(10000);
      network.silent(buildUrl(method, id), function (data) {
        delete INFLIGHT[cacheKey];
        var text = providersText(data && data.results);
        cachePut(cacheKey, { text: text });
        debug('providers', cacheKey, text || '(none)');
        if (text) applyBadge(render, text);
      }, function (err) {
        delete INFLIGHT[cacheKey];
        debug('request failed', cacheKey, err && err.status || '');
      });
    } catch (err) {
      debug('error', err);
    }
  }

  function addSettings() {
    try {
      if (!Lampa.SettingsApi || !Lampa.SettingsApi.addComponent) return;
      Lampa.SettingsApi.addComponent({
        component: 'uk_badge',
        name: 'UK Badge',
        icon: '<svg height="36" viewBox="0 0 24 24" width="36" xmlns="http://www.w3.org/2000/svg"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5S10.62 6.5 12 6.5s2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" fill="currentColor"/></svg>'
      });
      Lampa.SettingsApi.addParam({
        component: 'uk_badge',
        param: {
          name: 'uk_badge_countries', type: 'select',
          values: { 'ua-pt': 'Україна і Португалія', 'ua': 'Тільки Україна', 'pt': 'Тільки Португалія' },
          default: 'ua-pt'
        },
        field: { name: 'Країни доступності', description: 'Для яких країн показувати сервіси на картці' }
      });
      Lampa.SettingsApi.addParam({
        component: 'uk_badge',
        param: { name: 'uk_badge_debug', type: 'trigger', default: false },
        field: { name: 'Debug-лог', description: 'Писати події плагіна в UK Diag' }
      });
    } catch (e) { /* older Lampa */ }
  }

  window.UkBadge = { version: VERSION, text: providersText };

  function start() {
    if (!window.Lampa) return;
    addSettings();
    Lampa.Listener.follow('full', handleFullCard);
    debug('started, version', VERSION);
  }

  if (window.appready) {
    start();
  } else if (window.Lampa && Lampa.Listener) {
    Lampa.Listener.follow('app', function (e) {
      if (e.type === 'ready') start();
    });
  }
})();

}

/* ===== модуль UK Backup — бекап і парування ===== */
if (window.UkPack && window.UkPack.enabled('uk_pack_backup')) {
/**
 * backup v1.3.0 — UK Backup: Lampa settings backup to your own VPS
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

  var VERSION = '1.3.0';
  // Необов'язково: своя адреса сервера без /log. Порожньо = як раніше.
  var SERVER = '';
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
    return (SERVER || endpoint).replace(/\/(log\/?)?$/, '');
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
      confirmApply(data, function () {
        var count = applyStorage(storage);
        diagLog('restored keys=' + count + ' from=' + (data.created_at || '?'));
        notify('UK Backup: відновлено ' + count + ' ключів. Перезапусти Lampa');
      });
    });
  }

  function pluginHosts(storage) {
    var hosts = [];
    try {
      JSON.parse(storage.plugins || '[]').forEach(function (p) {
        var m = String((p && (p.url || p.link)) || '').match(/^(https?:\/\/[^\/?#]+)/i);
        if (m && hosts.indexOf(m[1]) === -1) hosts.push(m[1]);
      });
    } catch (e) {}
    return hosts;
  }

  // Nothing is written until the user picks "restore".
  function confirmApply(data, apply) {
    if (!window.Lampa || !Lampa.Select || !Lampa.Controller) {
      notify('UK Backup: нема вікна підтвердження, відновлення скасовано');
      return;
    }
    var previous = Lampa.Controller.enabled().name;
    var items = [
      { title: 'Скасувати' },
      { title: 'Відновити', subtitle: 'Бекап від ' + (data.created_at || '?'), ok: true }
    ];
    pluginHosts(data.storage).forEach(function (h) {
      items.push({ title: 'Плагіни з ' + h });
    });
    Lampa.Select.show({
      title: 'Відновити налаштування?',
      items: items,
      onSelect: function (item) {
        Lampa.Controller.toggle(previous);
        if (item.ok) apply();
      },
      onBack: function () { Lampa.Controller.toggle(previous); }
    });
  }

  function applyStorage(storage) {
    var count = 0;
    Object.keys(storage || {}).forEach(function (key) {
      // keep the current server address
      if (SKIP.test(key) || key === 'uk_diag_endpoint') return;
      try { localStorage.setItem(key, storage[key]); count++; } catch (e) {}
    });
    return count;
  }

  // Pair a new device with a one-time code from the Telegram bot (/pair).
  function pair() {
    var code = String(setting('uk_backup_pair_code', '') || '').replace(/\D/g, '');
    if (!code) { notify('UK Backup: впиши код з Telegram-бота (/pair)'); return; }
    var base = (SERVER || 'http://' + window.location.hostname + ':8787').replace(/\/$/, '');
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
        diagLog('paired');
        if (!data.backup || !data.backup.storage) {
          notify('UK Backup: пристрій підключено, бекапу ще нема');
          return;
        }
        confirmApply(data.backup, function () {
          var count = applyStorage(data.backup.storage);
          diagLog('restored after pairing, keys=' + count);
          notify('UK Backup: відновлено ' + count + ' ключів. Перезапусти Lampa');
        });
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

  function start() {
    if (!window.Lampa) return;
    addSettings();
    diagLog('started v' + VERSION);
  }

  if (window.appready) {
    start();
  } else if (window.Lampa && Lampa.Listener) {
    Lampa.Listener.follow('app', function (e) {
      if (e.type === 'ready') start();
    });
  }
})();

}

/* ===== модуль UK Continue — продовжити перегляд ===== */
if (window.UkPack && window.UkPack.enabled('uk_pack_continue')) {
/**
 * continue v1.0.0 — UK Continue for Lampa
 *
 * Row "Продовжити перегляд" at the top of the main screen, built from
 * local watch progress: lampac_timecode_cards (what was watched) +
 * file_view* (percent/time). Cards are fetched from TMDB and cached
 * in Lampa.Storage for 7 days. Finished titles (>95%) are hidden.
 */
(function () {
  'use strict';
  if (window.plugin_uk_continue_ready) return;
  window.plugin_uk_continue_ready = true;

  var VERSION = '1.0.0';
  var CACHE_KEY = 'uk_continue_cache_v2';
  var CACHE_MAX = 100;
  var TTL = 7 * 24 * 60 * 60 * 1000;
  var MAX_ITEMS = 20;

  function debug() {
    try {
      if (window.UkDiag && UkDiag.log) {
        UkDiag.log('uk-continue', Array.prototype.slice.call(arguments).join(' '));
      }
    } catch (e) {}
  }

  function parseJSON(v, fallback) {
    try {
      if (typeof v === 'string') return JSON.parse(v);
      return v || fallback;
    } catch (e) { return fallback; }
  }

  function progressMap() {
    var map = {};
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!k || k.indexOf('file_view') !== 0) continue;
        var data = parseJSON(localStorage.getItem(k), {});
        Object.keys(data || {}).forEach(function (h) {
          var e = data[h] || {};
          if (e.card) map[e.card] = e;
          if (e.id) map[String(e.id).replace('-', '_')] = e;
        });
      }
    } catch (e) {}
    return map;
  }

  function watchedList() {
    var cards = [];
    try {
      cards = parseJSON(Lampa.Storage.get('lampac_timecode_cards', '[]'), []);
    } catch (e) {}
    if (!Array.isArray(cards)) cards = [];
    var prog = progressMap();
    var seen = {};
    var out = [];
    cards.forEach(function (c) {
      if (!c || !c.i || !c.t) return;
      var key = c.t + '_' + c.i;
      if (seen[key]) return;
      seen[key] = true;
      var p = prog[key] || {};
      if (p.percent !== undefined && p.percent >= 95) return;
      out.push({ id: c.i, type: c.t, percent: p.percent, updated: p.updated || 0 });
    });
    out.sort(function (a, b) { return b.updated - a.updated; });
    return out.slice(0, MAX_ITEMS);
  }

  function cacheGet() {
    try { return parseJSON(Lampa.Storage.get(CACHE_KEY, '{}'), {}); }
    catch (e) { return {}; }
  }
  function cacheSet(cache) {
    var keys = Object.keys(cache);
    if (keys.length > CACHE_MAX) {
      keys.sort(function (a, b) { return (cache[a].at || 0) - (cache[b].at || 0); });
      keys.slice(0, keys.length - CACHE_MAX).forEach(function (k) { delete cache[k]; });
    }
    try { Lampa.Storage.set(CACHE_KEY, JSON.stringify(cache)); } catch (e) {}
  }

  function fetchCard(item, cache, done) {
    var key = item.type + '_' + item.id;
    var hit = cache[key];
    if (hit && Date.now() - hit.at < TTL) return done(hit.card);
    var url;
    try {
      url = Lampa.TMDB.api(item.type + '/' + item.id);
      if (url.indexOf('api_key=') === -1) {
        url += (url.indexOf('?') === -1 ? '?' : '&') + 'api_key=' + Lampa.TMDB.key();
      }
    } catch (e) { return done(null); }
    var xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.timeout = 10000;
    xhr.onload = function () {
      if (xhr.status < 200 || xhr.status >= 300) return done(null);
      try {
        var card = JSON.parse(xhr.responseText);
        card.media_type = item.type;
        cache[key] = { at: Date.now(), card: card };
        done(card);
      } catch (e) { done(null); }
    };
    xhr.onerror = xhr.ontimeout = function () { done(null); };
    xhr.send();
  }

  function loadCards(cb) {
    var items = watchedList();
    if (!items.length) return cb([]);
    var cache = cacheGet();
    var results = new Array(items.length);
    var left = items.length;
    items.forEach(function (item, idx) {
      fetchCard(item, cache, function (card) {
        results[idx] = card;
        if (--left === 0) {
          cacheSet(cache);
          cb(results.filter(Boolean));
        }
      });
    });
  }

  function init() {
    if (!Lampa.ContentRows || !Lampa.ContentRows.add) {
      debug('ContentRows unavailable');
      return;
    }
    Lampa.ContentRows.add({
      name: 'uk_continue',
      title: 'Продовжити перегляд',
      index: 0,
      screen: ['main'],
      call: function () {
        return function (call) {
          loadCards(function (cards) {
            debug('row cards', cards.length);
            if (!cards.length) return call();
            call({
              title: 'Продовжити перегляд',
              results: cards,
              total_pages: 1
            });
          });
        };
      }
    });
    debug('started', VERSION);
  }

  window.UkContinue = { version: VERSION, list: watchedList };

  if (window.appready) init();
  else if (Lampa.Listener) {
    Lampa.Listener.follow('app', function (e) {
      if (e.type === 'ready') init();
    });
  }
})();

}

/* ===== модуль UK Rating — рейтинг TMDB ===== */
if (window.UkPack && window.UkPack.enabled('uk_pack_rating')) {
/**
 * rating v1.0.0 — UK Rating: рейтинг TMDB на картці
 *
 * Під описом фільму/серіалу показує рядок:
 *   ⭐ TMDB 7.8 · 1 234 голосів
 * Дані з TMDB details, кеш у Lampa.Storage на 7 днів.
 * Якщо рейтингів нема — нічого не показує.
 */
(function () {
  'use strict';

  if (window.plugin_uk_rating_ready) return;
  window.plugin_uk_rating_ready = true;

  var VERSION = '1.0.0';
  var CACHE_KEY = 'uk_rating_cache_v1';
  var CACHE_MAX = 300;
  var TTL = 7 * 24 * 60 * 60 * 1000;
  var INFLIGHT = {};

  function setting(name, fallback) {
    try {
      var v = Lampa.Storage.field(name);
      if (v === undefined || v === null || v === '') v = Lampa.Storage.get(name, fallback);
      return (v === undefined || v === null) ? fallback : v;
    } catch (e) { return fallback; }
  }

  function debug() {
    if (!setting('uk_rating_debug', false)) return;
    var parts = Array.prototype.slice.call(arguments);
    try {
      if (window.UkDiag && UkDiag.log) {
        UkDiag.log('uk-rating', parts.map(function (a) { return String(a); }).join(' '));
      }
    } catch (e) {}
  }

  function cacheGet(key) {
    try {
      var cache = Lampa.Storage.get(CACHE_KEY, {}) || {};
      var hit = cache[key];
      if (hit && Date.now() - hit.at < TTL) return hit;
    } catch (e) {}
    return null;
  }

  function cachePut(key, value) {
    try {
      var cache = Lampa.Storage.get(CACHE_KEY, {}) || {};
      cache[key] = value;
      var keys = Object.keys(cache);
      if (keys.length > CACHE_MAX) {
        keys.sort(function (a, b) { return (cache[a].at || 0) - (cache[b].at || 0); });
        keys.slice(0, keys.length - CACHE_MAX).forEach(function (k) { delete cache[k]; });
      }
      Lampa.Storage.set(CACHE_KEY, cache);
    } catch (e) {}
  }

  function formatVotes(n) {
    n = Number(n) || 0;
    if (n >= 1000000) return (n / 1000000).toFixed(1).replace('.', ',') + ' млн';
    if (n >= 1000) return (n / 1000).toFixed(1).replace('.', ',') + ' тис.';
    return String(n);
  }

  function buildText(data) {
    if (!data) return '';
    var avg = Number(data.vote_average) || 0;
    var votes = Number(data.vote_count) || 0;
    if (!avg || !votes) return '';
    return '⭐ TMDB ' + avg.toFixed(1) + ' · ' + formatVotes(votes) + ' голосів';
  }


  function fetchKp(apiKey, imdbId, done) {
    var xhr = new XMLHttpRequest();
    xhr.open('GET', 'https://kinopoiskapiunofficial.tech/api/v2.2/films?imdbId=' + encodeURIComponent(imdbId), true);
    xhr.setRequestHeader('X-API-KEY', apiKey);
    xhr.timeout = 15000;
    xhr.onload = function () {
      debug('kp status', xhr.status, imdbId);
      if (xhr.status < 200 || xhr.status >= 300) return done('');
      try {
        var data = JSON.parse(xhr.responseText);
        var film = data && data.items && data.items[0];
        debug('kp film', film ? (film.ratingKinopoisk + '/' + film.ratingImdb) : 'none');
        if (film && film.ratingKinopoisk) {
          return done('Кінопошук ' + Number(film.ratingKinopoisk).toFixed(1) +
            (film.ratingImdb ? ' · IMDb ' + Number(film.ratingImdb).toFixed(1) : ''));
        }
      } catch (e) {}
      done('');
    };
    xhr.onerror = xhr.ontimeout = function () { done(''); };
    xhr.send();
  }

  function insert(render, text) {
    if (!text) return;
    var anchors = ['.uk-badge', '.full-descr__text', '.full-start-new__descr', '.full-start__descr', '.full-descr', '.full-start-new__details', '.full-start__details', '.full-start-new', '.full-start'];
    for (var i = 0; i < anchors.length; i++) {
      var found = render && render.find ? render.find(anchors[i]) : null;
      var el = found && found.length ? found[0] : document.querySelector(anchors[i]);
      if (el && el.parentNode) {
        if (el.parentNode.querySelector('.uk-rating')) return;
        var div = document.createElement('div');
        div.className = 'uk-rating';
        div.style.cssText = 'margin-top:.6em;font-size:1.05em;opacity:.95';
        div.textContent = text;
        el.parentNode.insertBefore(div, el.nextSibling);
        return;
      }
    }
  }

  function handle(e) {
    var render = e.object && e.object.activity ? e.object.activity.render() : null;
    var movie = (e.data && e.data.movie) || (e.object && e.object.movie) || e.movie || {};
    var method = (e.object && e.object.method) || movie.media_type || '';
    if (method !== 'movie' && method !== 'tv') {
      method = (movie.original_name || movie.first_air_date) ? 'tv' : 'movie';
    }
    var source = String((e.object && e.object.source) || movie.source || 'tmdb').toLowerCase();
    debug('card', method, movie.tmdb_id || movie.id || '?', 'source', source);
    if (source !== 'tmdb' && source !== 'cub') return;
    var id = movie.tmdb_id || movie.id || '';
    if (!/^\d+$/.test(String(id))) return;

    var key = method + ':' + id;
    var cached = cacheGet(key);
    if (cached) {
      debug('cache hit', key, cached.text || '(none)');
      insert(render, cached.text);
      return;
    }
    if (INFLIGHT[key]) return;
    INFLIGHT[key] = true;

    var url = Lampa.TMDB.api(method + '/' + id) + '?append_to_response=external_ids';
    if (url.indexOf('api_key=') === -1) {
      url += (url.indexOf('?') === -1 ? '?' : '&') + 'api_key=' + Lampa.TMDB.key();
    }
    var xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.timeout = 15000;
    xhr.onload = function () {
      delete INFLIGHT[key];
      if (xhr.status < 200 || xhr.status >= 300) return;
      try {
        var data = JSON.parse(xhr.responseText);
        var text = buildText(data);
        var imdbId = (data.external_ids && data.external_ids.imdb_id) || data.imdb_id || '';
        var kpKey = String(setting('uk_rating_kp_key', '') || '').trim();
        if (kpKey && imdbId) {
          fetchKp(kpKey, imdbId, function (kpText) {
            var full = text + (kpText ? ' · ' + kpText : '');
            cachePut(key, { text: full, at: Date.now() });
            debug('rating', key, full || '(none)');
            insert(render, full);
          });
        } else {
          cachePut(key, { text: text, at: Date.now() });
          debug('rating', key, text || '(none)');
          insert(render, text);
        }
      } catch (err) {}
    };
    xhr.onerror = xhr.ontimeout = function () { delete INFLIGHT[key]; };
    xhr.send();
  }

  function addSettings() {
    if (!Lampa.SettingsApi || !Lampa.SettingsApi.addComponent) return;
    Lampa.SettingsApi.addComponent({
      component: 'uk_rating',
      name: 'UK Rating',
      icon: '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.3 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8L12 2z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>'
    });
    Lampa.SettingsApi.addParam({
      component: 'uk_rating',
      param: { name: 'uk_rating_kp_key', type: 'input', values: '', placeholder: 'Ключ kinopoiskapiunofficial', default: '' },
      field: { name: 'Ключ Кінопошуку', description: 'kinopoiskapiunofficial.tech — рейтинг Кінопошуку й IMDb на картці' }
    });
    Lampa.SettingsApi.addParam({
      component: 'uk_rating',
      param: { name: 'uk_rating_debug', type: 'trigger', default: false },
      field: { name: 'Debug-лог у UK Diag', description: 'Писати події модуля в UK Diag' }
    });
  }

  function init() {
    addSettings();
    if (Lampa.Listener) {
      Lampa.Listener.follow('full', function (e) {
        if (e.type === 'complite') handle(e);
      });
    }
    debug('started', VERSION);
  }

  window.UkRating = { version: VERSION, text: buildText };

  if (window.appready) init();
  else if (Lampa.Listener) {
    Lampa.Listener.follow('app', function (e) {
      if (e.type === 'ready') init();
    });
  }
})();

}

/* ===== модуль UK Trailer — трейлери ===== */
if (window.UkPack && window.UkPack.enabled('uk_pack_trailer')) {
/**
 * trailer v1.0.0 — UK Trailer: трейлери на картці
 *
 * Під описом показує кнопку «🎬 Трейлери». Список бере з TMDB videos:
 * спочатку українські, потім англійські. Вибір відкриває YouTube.
 * Кеш у Lampa.Storage на 7 днів. Трейлерів нема — кнопки нема.
 */
(function () {
  'use strict';

  if (window.plugin_uk_trailer_ready) return;
  window.plugin_uk_trailer_ready = true;

  var VERSION = '1.0.0';
  var CACHE_KEY = 'uk_trailer_cache_v1';
  var CACHE_MAX = 300;
  var TTL = 7 * 24 * 60 * 60 * 1000;
  var INFLIGHT = {};

  function setting(name, fallback) {
    try {
      var v = Lampa.Storage.field(name);
      if (v === undefined || v === null || v === '') v = Lampa.Storage.get(name, fallback);
      return (v === undefined || v === null) ? fallback : v;
    } catch (e) { return fallback; }
  }

  function debug() {
    if (!setting('uk_trailer_debug', false)) return;
    var parts = Array.prototype.slice.call(arguments);
    try {
      if (window.UkDiag && UkDiag.log) {
        UkDiag.log('uk-trailer', parts.map(function (a) { return String(a); }).join(' '));
      }
    } catch (e) {}
  }

  function cacheGet(key) {
    try {
      var cache = Lampa.Storage.get(CACHE_KEY, {}) || {};
      var hit = cache[key];
      if (hit && Date.now() - hit.at < TTL) return hit;
    } catch (e) {}
    return null;
  }

  function cachePut(key, value) {
    try {
      var cache = Lampa.Storage.get(CACHE_KEY, {}) || {};
      cache[key] = value;
      var keys = Object.keys(cache);
      if (keys.length > CACHE_MAX) {
        keys.sort(function (a, b) { return (cache[a].at || 0) - (cache[b].at || 0); });
        keys.slice(0, keys.length - CACHE_MAX).forEach(function (k) { delete cache[k]; });
      }
      Lampa.Storage.set(CACHE_KEY, cache);
    } catch (e) {}
  }

  function pickVideos(results, lang) {
    return (results || []).filter(function (v) {
      return v && v.site === 'YouTube' && v.key &&
        (v.type === 'Trailer' || v.type === 'Teaser');
    }).map(function (v) {
      return { key: v.key, name: v.name || 'Трейлер', lang: lang, type: v.type };
    });
  }

  function fetchVideos(method, id, lang, done) {
    var url = Lampa.TMDB.api(method + '/' + id + '/videos');
    url += (url.indexOf('?') === -1 ? '?' : '&') + 'language=' + lang;
    if (url.indexOf('api_key=') === -1) url += '&api_key=' + Lampa.TMDB.key();
    var xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.timeout = 15000;
    xhr.onload = function () {
      if (xhr.status < 200 || xhr.status >= 300) return done([]);
      try { done(pickVideos(JSON.parse(xhr.responseText).results, lang)); }
      catch (e) { done([]); }
    };
    xhr.onerror = xhr.ontimeout = function () { done([]); };
    xhr.send();
  }

  function openList(videos) {
    if (!Lampa.Select || !Lampa.Controller) {
      window.open('https://www.youtube.com/watch?v=' + videos[0].key, '_blank');
      return;
    }
    var previous = Lampa.Controller.enabled().name;
    var items = videos.slice(0, 10).map(function (v) {
      return {
        title: (v.lang === 'uk-UA' ? '🇺🇦 ' : '🌍 ') + v.name,
        subtitle: v.type === 'Teaser' ? 'Тизер' : 'Трейлер',
        video: v
      };
    });
    Lampa.Select.show({
      title: 'Трейлери',
      items: items,
      onSelect: function (item) {
        Lampa.Controller.toggle(previous);
        window.open('https://www.youtube.com/watch?v=' + item.video.key, '_blank');
      },
      onBack: function () { Lampa.Controller.toggle(previous); }
    });
  }

  function insert(render, videos) {
    if (!videos || !videos.length) return;
    var anchors = ['.uk-rating', '.uk-badge', '.full-descr__text', '.full-start-new__descr', '.full-start__descr', '.full-descr', '.full-start-new__details', '.full-start__details', '.full-start-new', '.full-start'];
    for (var i = 0; i < anchors.length; i++) {
      var found = render && render.find ? render.find(anchors[i]) : null;
      var el = found && found.length ? found[0] : document.querySelector(anchors[i]);
      if (el && el.parentNode) {
        if (el.parentNode.querySelector('.uk-trailer')) return;
        var div = document.createElement('div');
        div.className = 'uk-trailer selector';
        div.style.cssText = 'margin-top:.6em;font-size:1.05em;cursor:pointer;text-decoration:underline';
        var uk = videos.filter(function (v) { return v.lang === 'uk-UA'; }).length;
        div.textContent = '🎬 Трейлери (' + videos.length + (uk ? ', українських: ' + uk : '') + ')';
        div.addEventListener('click', function () { openList(videos); });
        el.parentNode.insertBefore(div, el.nextSibling);
        return;
      }
    }
  }

  function handle(e) {
    var render = e.object && e.object.activity ? e.object.activity.render() : null;
    var movie = (e.data && e.data.movie) || (e.object && e.object.movie) || e.movie || {};
    var method = (e.object && e.object.method) || movie.media_type || '';
    if (method !== 'movie' && method !== 'tv') {
      method = (movie.original_name || movie.first_air_date) ? 'tv' : 'movie';
    }
    var source = String((e.object && e.object.source) || movie.source || 'tmdb').toLowerCase();
    debug('card', method, movie.tmdb_id || movie.id || '?', 'source', source);
    if (source !== 'tmdb' && source !== 'cub') return;
    var id = movie.tmdb_id || movie.id || '';
    if (!/^\d+$/.test(String(id))) return;

    var key = method + ':' + id;
    var cached = cacheGet(key);
    if (cached) {
      debug('cache hit', key, (cached.videos || []).length);
      insert(render, cached.videos);
      return;
    }
    if (INFLIGHT[key]) return;
    INFLIGHT[key] = true;

    fetchVideos(method, id, 'uk-UA', function (uk) {
      fetchVideos(method, id, 'en-US', function (en) {
        delete INFLIGHT[key];
        var seen = {};
        var videos = uk.concat(en).filter(function (v) {
          if (seen[v.key]) return false;
          seen[v.key] = true;
          return true;
        });
        cachePut(key, { videos: videos, at: Date.now() });
        debug('videos', key, videos.length, 'uk', uk.length);
        insert(render, videos);
      });
    });
  }

  function addSettings() {
    if (!Lampa.SettingsApi || !Lampa.SettingsApi.addComponent) return;
    Lampa.SettingsApi.addComponent({
      component: 'uk_trailer',
      name: 'UK Trailer',
      icon: '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="2" y="5" width="20" height="14" rx="2" stroke="currentColor" stroke-width="2"/><path d="M10 9l5 3-5 3V9z" fill="currentColor"/></svg>'
    });
    Lampa.SettingsApi.addParam({
      component: 'uk_trailer',
      param: { name: 'uk_trailer_debug', type: 'trigger', default: false },
      field: { name: 'Debug-лог у UK Diag', description: 'Писати події модуля в UK Diag' }
    });
  }

  function init() {
    addSettings();
    if (Lampa.Listener) {
      Lampa.Listener.follow('full', function (e) {
        if (e.type === 'complite') handle(e);
      });
    }
    debug('started', VERSION);
  }

  window.UkTrailer = { version: VERSION };

  if (window.appready) init();
  else if (Lampa.Listener) {
    Lampa.Listener.follow('app', function (e) {
      if (e.type === 'ready') init();
    });
  }
})();

}

/* ===== модуль UK Speed — тест швидкості ===== */
if (window.UkPack && window.UkPack.enabled('uk_pack_speed')) {
/**
 * speed v1.0.0 — UK Speed: пінг і швидкість до сервера
 *
 * У налаштуваннях UK Speed кнопка «Тест швидкості»:
 *  - пінг до Lampac (цей сервер)
 *  - пінг до diag/backup сервера (з налаштувань UK Diag)
 *  - швидкість завантаження файлу плагіна з GitHub Pages
 * Результат показує сповіщенням і пише в UK Diag.
 */
(function () {
  'use strict';

  if (window.plugin_uk_speed_ready) return;
  window.plugin_uk_speed_ready = true;

  var VERSION = '1.0.0';

  function setting(name, fallback) {
    try {
      var v = Lampa.Storage.field(name);
      if (v === undefined || v === null || v === '') v = Lampa.Storage.get(name, fallback);
      return (v === undefined || v === null) ? fallback : v;
    } catch (e) { return fallback; }
  }

  function notify(text) {
    if (Lampa.Noty) Lampa.Noty.show(text);
    try {
      if (window.UkDiag && UkDiag.log) UkDiag.log('uk-speed', text);
    } catch (e) {}
  }

  function ping(url, done) {
    var start = Date.now();
    var xhr = new XMLHttpRequest();
    xhr.open('GET', url + (url.indexOf('?') === -1 ? '?' : '&') + '_=' + start, true);
    xhr.timeout = 10000;
    xhr.onload = function () { done(Date.now() - start); };
    xhr.onerror = xhr.ontimeout = function () { done(-1); };
    xhr.send();
  }

  function download(url, done) {
    var start = Date.now();
    var xhr = new XMLHttpRequest();
    xhr.open('GET', url + '?_=' + start, true);
    xhr.timeout = 30000;
    xhr.onload = function () {
      var sec = (Date.now() - start) / 1000;
      var bytes = (xhr.responseText || '').length;
      done(sec > 0 ? (bytes * 8 / sec / 1000000) : 0, bytes);
    };
    xhr.onerror = xhr.ontimeout = function () { done(-1, 0); };
    xhr.send();
  }

  function runTest() {
    notify('UK Speed: міряю…');
    var lampac = window.location.origin + '/';
    var diagEndpoint = String(setting('uk_diag_endpoint', '') || '');
    var diagBase = diagEndpoint.replace(/\/log\/?$/, '');
    var lines = [];

    ping(lampac, function (ms1) {
      lines.push('Lampac: ' + (ms1 < 0 ? 'нема відповіді' : ms1 + ' мс'));
      var next = function () {
        download('https://levi-boss.github.io/lampa-plugins/uk-pack.js', function (mbps, bytes) {
          lines.push('Завантаження: ' + (mbps < 0 ? 'помилка' : mbps.toFixed(1) + ' Мбіт/с'));
          notify('UK Speed — ' + lines.join(' · '));
        });
      };
      if (diagBase) {
        ping(diagBase + '/health', function (ms2) {
          lines.push('Сервер бекапів: ' + (ms2 < 0 ? 'нема відповіді' : ms2 + ' мс'));
          next();
        });
      } else next();
    });
  }

  function addSettings() {
    if (!Lampa.SettingsApi || !Lampa.SettingsApi.addComponent) return;
    Lampa.SettingsApi.addComponent({
      component: 'uk_speed',
      name: 'UK Speed',
      icon: '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M13 2L4.5 13.5H11L9.5 22 19 10h-6.5L13 2z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>'
    });
    Lampa.SettingsApi.addParam({
      component: 'uk_speed',
      param: { name: 'uk_speed_test', type: 'button' },
      field: { name: 'Тест швидкості', description: 'Пінг до Lampac і сервера бекапів, швидкість завантаження' },
      onChange: function () { runTest(); }
    });
  }

  function init() { addSettings(); }

  window.UkSpeed = { version: VERSION, test: runTest };

  if (window.appready) init();
  else if (Lampa.Listener) {
    Lampa.Listener.follow('app', function (e) {
      if (e.type === 'ready') init();
    });
  }
})();

}

/* ===== модуль UK Remote — налаштування з сервера ===== */
if (window.UkPack && window.UkPack.enabled('uk_pack_remote')) {
/**
 * remote v1.0.0 — UK Remote: налаштування з власного сервера
 *
 * При старті забирає GET /settings з diag/backup сервера
 * (адреса й токен — з налаштувань UK Diag) і застосовує
 * тільки ключі uk_* у Storage. Так власник керує параметрами
 * модулів без ручного введення на кожному пристрої.
 */
(function () {
  'use strict';

  if (window.plugin_uk_remote_ready) return;
  window.plugin_uk_remote_ready = true;

  var VERSION = '1.0.0';

  function setting(name, fallback) {
    try {
      var v = Lampa.Storage.field(name);
      if (v === undefined || v === null || v === '') v = Lampa.Storage.get(name, fallback);
      return (v === undefined || v === null) ? fallback : v;
    } catch (e) { return fallback; }
  }

  function log(msg) {
    try {
      if (window.UkDiag && UkDiag.log) UkDiag.log('uk-remote', msg);
    } catch (e) {}
  }

  function apply() {
    var endpoint = String(setting('uk_diag_endpoint', '') || '');
    var token = String(setting('uk_diag_token', '') || '');
    if (!endpoint || !token) return;
    var base = endpoint.replace(/\/log\/?$/, '');
    var xhr = new XMLHttpRequest();
    xhr.open('GET', base + '/settings', true);
    xhr.setRequestHeader('X-Diag-Token', token);
    xhr.timeout = 10000;
    xhr.onload = function () {
      if (xhr.status < 200 || xhr.status >= 300) return;
      try {
        var data = JSON.parse(xhr.responseText);
        var settings = (data && data.settings) || {};
        var count = 0;
        Object.keys(settings).forEach(function (key) {
          if (key.indexOf('uk_') !== 0) return;
          try { Lampa.Storage.set(key, settings[key]); count++; } catch (e) {}
        });
        if (count) log('applied settings=' + count);
      } catch (e) {}
    };
    xhr.onerror = xhr.ontimeout = function () {};
    xhr.send();
  }

  window.UkRemote = { version: VERSION, apply: apply };

  if (window.appready) apply();
  else if (Lampa.Listener) {
    Lampa.Listener.follow('app', function (e) {
      if (e.type === 'ready') apply();
    });
  }
})();

}

/* ===== модуль UK IPTV — власний IPTV без CUB ===== */
if (window.UkPack && window.UkPack.enabled('uk_pack_iptv')) {
/**
 * iptv v1.10.0 — UK IPTV: вкладки категорій, картки каналів, EPG, плеєр, рядок на головній
 *
 * Типовий плейлист: https://levi-boss.github.io/lampa-plugins/ua.m3u
 * Телепрограма: url-tvg з плейлиста або epg.xml.gz
 * Свої адреси — налаштування UK IPTV, ключ uk_iptv_playlists (через кому).
 */
(function () {
  'use strict';
  if (window.plugin_uk_iptv_ready) return;
  window.plugin_uk_iptv_ready = true;

  var VERSION = '1.10.0';
  var COMPONENT = 'uk_iptv';
  var DEFAULT_PLAYLIST = 'https://levi-boss.github.io/lampa-plugins/ua.m3u';
  var DEFAULT_EPG = 'https://levi-boss.github.io/lampa-plugins/epg.xml.gz';
  var CACHE_KEY = 'uk_iptv_cache_v2';
  var FAV_KEY = 'uk_iptv_favorites';
  var LAST_CAT_KEY = 'uk_iptv_last_cat';
  var FAV_SEED_KEY = 'uk_iptv_fav_seeded_v1';
  var HOME_ROW_NAME = 'uk_iptv_home';
  var HOME_LIMIT = 20;
  var PLAYLIST_TTL = 6 * 60 * 60 * 1000;
  var EPG_TTL = 3 * 60 * 60 * 1000;
  var STYLE_ID = 'uk-iptv-style';

  var state = {
    channels: [],
    groups: [],
    epg: {},
    epgNames: {},
    epgUrl: '',
    loadedAt: 0,
    epgAt: 0,
    loading: false
  };

  function log(msg) {
    try { if (window.UkDiag) window.UkDiag.log('uk-iptv', msg); } catch (e) {}
  }

  function debugOn() {
    try { return !!Lampa.Storage.field('uk_iptv_debug'); } catch (e) { return false; }
  }

  function noty(text) {
    try { if (Lampa.Noty) Lampa.Noty.show(text); } catch (e) {}
  }

  function setting(name, fallback) {
    try {
      var v = Lampa.Storage.field(name);
      if (v === undefined || v === null || v === '') v = Lampa.Storage.get(name, fallback);
      if (v === undefined || v === null || v === '' || v === 'undefined' || v === 'null') return fallback;
      return v;
    } catch (e) { return fallback; }
  }

  function isLegacyPlaylist(value) {
    var v = String(value || '').toLowerCase();
    if (!v) return false;
    if (v.indexOf('iptv-org.github.io/iptv/countries/pt.m3u') >= 0) return true;
    if (v.indexOf('iptv-org.github.io/iptv/countries/ua.m3u') >= 0 && v.indexOf('pt.m3u') >= 0) return true;
    return false;
  }

  function migratePlaylists() {
    var v = '';
    try { v = String(Lampa.Storage.get('uk_iptv_playlists', '') || ''); } catch (e) { v = ''; }
    if (!v || v === 'undefined' || v === 'null') {
      try { v = String(Lampa.Storage.field('uk_iptv_playlists') || ''); } catch (e2) { v = ''; }
    }
    if (v === 'undefined' || v === 'null') {
      try { Lampa.Storage.set('uk_iptv_playlists', ''); } catch (eClear) {}
      return;
    }
    if (!isLegacyPlaylist(v)) return;
    try { Lampa.Storage.set('uk_iptv_playlists', ''); } catch (e3) {}
    try { Lampa.Storage.set(CACHE_KEY, null); } catch (e4) {}
    log('migrated legacy playlists');
  }

  function playlistUrls() {
    var forced = '';
    try {
      if (typeof window.UK_IPTV_FORCE_PLAYLIST === 'string') forced = window.UK_IPTV_FORCE_PLAYLIST;
    } catch (e0) { forced = ''; }
    forced = String(forced || '').replace(/^\s+|\s+$/g, '');
    if (forced && forced !== 'undefined' && forced !== 'null') {
      return forced.split(',').map(function (s) { return String(s || '').replace(/^\s+|\s+$/g, ''); }).filter(function (s) { return !!s; });
    }
    migratePlaylists();
    var v = String(setting('uk_iptv_playlists', '') || '');
    if (!v || v === 'undefined' || v === 'null' || isLegacyPlaylist(v)) v = DEFAULT_PLAYLIST;
    return v.split(',').map(function (s) { return String(s || '').replace(/^\s+|\s+$/g, ''); }).filter(function (s) { return !!s; });
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function attr(line, name) {
    var m = String(line || '').match(new RegExp(name + '="([^"]*)"', 'i'));
    return m ? m[1] : '';
  }

  function parseHeaderEpg(text) {
    var first = String(text || '').split(/\r?\n/)[0] || '';
    return attr(first, 'url-tvg') || attr(first, 'x-tvg-url') || '';
  }

  function parseM3u(text) {
    var channels = [];
    var lines = String(text || '').split(/\r?\n/);
    var cur = null;
    var i, line, name, group, logo, tvgId, tvgName;
    for (i = 0; i < lines.length; i++) {
      line = String(lines[i] || '').replace(/^\s+|\s+$/g, '');
      if (!line) continue;
      if (line.indexOf('#EXTINF') === 0) {
        name = line.slice(line.lastIndexOf(',') + 1).replace(/^\s+|\s+$/g, '');
        group = attr(line, 'group-title') || 'Інше';
        logo = attr(line, 'tvg-logo');
        tvgId = attr(line, 'tvg-id');
        tvgName = attr(line, 'tvg-name');
        cur = {
          name: name || tvgName || 'Канал',
          group: group,
          logo: logo,
          tvgId: tvgId,
          tvgName: tvgName,
          url: '',
          ua: attr(line, 'user-agent') || attr(line, 'http-user-agent'),
          referrer: attr(line, 'http-referrer') || attr(line, 'referrer')
        };
      } else if (cur && line.indexOf('#EXTVLCOPT:') === 0) {
        if (/http-user-agent=/i.test(line)) cur.ua = line.split('=').slice(1).join('=');
        if (/http-referrer=/i.test(line) || /http-referer=/i.test(line)) cur.referrer = line.split('=').slice(1).join('=');
      } else if (cur && line.indexOf('#EXTGRP:') === 0) {
        cur.group = line.slice(8).replace(/^\s+|\s+$/g, '') || cur.group;
      } else if (cur && line.charAt(0) !== '#') {
        cur.url = line;
        if (cur.url) channels.push(cur);
        cur = null;
      }
    }
    return channels;
  }

  function channelKey(ch) {
    return String((ch && (ch.tvgId || ch.url || ch.name)) || '');
  }

  function normalizeName(value) {
    return String(value || '').toLowerCase().replace(/[^a-zа-яіїєґ0-9]+/gi, ' ').replace(/^\s+|\s+$/g, '');
  }

  function xhr(url, asBuffer, done) {
    var req;
    try {
      req = new XMLHttpRequest();
      req.open('GET', url, true);
      req.timeout = 25000;
      if (asBuffer) {
        try { req.responseType = 'arraybuffer'; } catch (e1) {}
      }
      req.onload = function () {
        if (req.status >= 200 && req.status < 300) done(null, asBuffer ? req.response : req.responseText);
        else done(new Error('HTTP ' + req.status));
      };
      req.onerror = function () { done(new Error('network')); };
      req.ontimeout = function () { done(new Error('timeout')); };
      req.send();
    } catch (e) {
      done(e);
    }
  }

  function toUint8(buf) {
    if (!buf) return null;
    if (buf instanceof Uint8Array) return buf;
    try { return new Uint8Array(buf); } catch (e) { return null; }
  }

  function utf8decode(bytes) {
    if (typeof TextDecoder !== 'undefined') {
      try { return new TextDecoder('utf-8').decode(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)); } catch (e) {}
    }
    var out = '';
    var i = 0;
    var c, c2, c3, c4, u;
    while (i < bytes.length) {
      c = bytes[i++];
      if (c < 128) out += String.fromCharCode(c);
      else if (c < 224) {
        c2 = bytes[i++];
        out += String.fromCharCode(((c & 31) << 6) | (c2 & 63));
      } else if (c < 240) {
        c2 = bytes[i++];
        c3 = bytes[i++];
        out += String.fromCharCode(((c & 15) << 12) | ((c2 & 63) << 6) | (c3 & 63));
      } else {
        c2 = bytes[i++];
        c3 = bytes[i++];
        c4 = bytes[i++];
        u = ((c & 7) << 18) | ((c2 & 63) << 12) | ((c3 & 63) << 6) | (c4 & 63);
        u -= 0x10000;
        out += String.fromCharCode(0xD800 + (u >> 10), 0xDC00 + (u & 1023));
      }
    }
    return out;
  }

  function inflateRaw(src) {
    var bitBuf = 0, bitCnt = 0, ip = 0;
    var out = [];
    function bits(n) {
      while (bitCnt < n) {
        if (ip >= src.length) throw new Error('inflate eof');
        bitBuf |= src[ip++] << bitCnt;
        bitCnt += 8;
      }
      var v = bitBuf & ((1 << n) - 1);
      bitBuf >>= n;
      bitCnt -= n;
      return v;
    }
    function decode(tree) {
      var code = 0, first = 0, idx = 0, len, count;
      for (len = 1; len <= 15; len++) {
        code |= bits(1);
        count = tree.count[len];
        if (code < first + count) return tree.symbol[idx + (code - first)];
        idx += count;
        first = (first + count) << 1;
        code <<= 1;
      }
      throw new Error('inflate bad code');
    }
    function build(lengths, n) {
      var count = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      var offs = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
      var symbol = [];
      var i, len, left;
      for (i = 0; i < n; i++) symbol[i] = 0;
      for (i = 0; i < n; i++) count[lengths[i]]++;
      left = 1;
      for (len = 1; len <= 15; len++) {
        left <<= 1;
        left -= count[len];
        if (left < 0) throw new Error('inflate bad lengths');
      }
      offs[1] = 0;
      for (len = 1; len < 15; len++) offs[len + 1] = offs[len] + count[len];
      for (i = 0; i < n; i++) if (lengths[i]) symbol[offs[lengths[i]]++] = i;
      return { count: count, symbol: symbol };
    }
    var LBASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
    var LEXT = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
    var DBASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
    var DEXT = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
    var CLORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
    var last = 0;
    while (!last) {
      last = bits(1);
      var type = bits(2);
      if (type === 0) {
        bitBuf = 0;
        bitCnt = 0;
        if (ip + 4 > src.length) throw new Error('inflate stored');
        var len = src[ip] | (src[ip + 1] << 8);
        ip += 4;
        if (ip + len > src.length) throw new Error('inflate stored len');
        for (var s = 0; s < len; s++) out.push(src[ip++]);
      } else {
        var litTree, distTree, k, fl, fd;
        if (type === 1) {
          fl = [];
          fd = [];
          for (k = 0; k <= 143; k++) fl[k] = 8;
          for (k = 144; k <= 255; k++) fl[k] = 9;
          for (k = 256; k <= 279; k++) fl[k] = 7;
          for (k = 280; k <= 287; k++) fl[k] = 8;
          for (k = 0; k < 30; k++) fd[k] = 5;
          litTree = build(fl, 288);
          distTree = build(fd, 30);
        } else if (type === 2) {
          var nlit = bits(5) + 257;
          var ndist = bits(5) + 1;
          var nlen = bits(4) + 4;
          var cl = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
          for (var c = 0; c < nlen; c++) cl[CLORDER[c]] = bits(3);
          var clTree = build(cl, 19);
          var lengths = [];
          while (lengths.length < nlit + ndist) {
            var sym = decode(clTree);
            if (sym < 16) lengths.push(sym);
            else if (sym === 16) {
              var prev = lengths[lengths.length - 1];
              var rpt = bits(2) + 3;
              while (rpt--) lengths.push(prev);
            } else if (sym === 17) {
              var z = bits(3) + 3;
              while (z--) lengths.push(0);
            } else {
              var z2 = bits(7) + 11;
              while (z2--) lengths.push(0);
            }
          }
          litTree = build(lengths.slice(0, nlit), nlit);
          distTree = build(lengths.slice(nlit), ndist);
        } else throw new Error('inflate bad type');
        while (true) {
          var lit = decode(litTree);
          if (lit < 256) out.push(lit);
          else if (lit === 256) break;
          else {
            lit -= 257;
            var length = LBASE[lit] + bits(LEXT[lit]);
            var distSym = decode(distTree);
            var dist = DBASE[distSym] + bits(DEXT[distSym]);
            var from = out.length - dist;
            if (from < 0) throw new Error('inflate bad dist');
            for (var d = 0; d < length; d++) out.push(out[from + d]);
          }
        }
      }
    }
    return out;
  }

  function gunzipBytes(u8) {
    if (!u8 || u8.length < 18) throw new Error('gzip too short');
    if (u8[0] !== 0x1f || u8[1] !== 0x8b) throw new Error('not gzip');
    var flg = u8[3];
    var i = 10;
    if (flg & 4) {
      var xlen = u8[i] | (u8[i + 1] << 8);
      i += 2 + xlen;
    }
    if (flg & 8) { while (i < u8.length && u8[i]) i++; i++; }
    if (flg & 16) { while (i < u8.length && u8[i]) i++; i++; }
    if (flg & 2) i += 2;
    var src = [];
    var end = u8.length - 8;
    for (var p = i; p < end; p++) src.push(u8[p]);
    return inflateRaw(src);
  }

  function decodeMaybeGzip(buf, done) {
    var u8 = toUint8(buf);
    if (!u8) return done(new Error('empty'));
    if (u8.length >= 2 && u8[0] === 0x1f && u8[1] === 0x8b) {
      if (typeof DecompressionStream !== 'undefined' && typeof Blob !== 'undefined' && typeof Response !== 'undefined') {
        try {
          var stream = new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'));
          new Response(stream).arrayBuffer().then(function (ab) {
            done(null, utf8decode(new Uint8Array(ab)));
          }, function () {
            try { done(null, utf8decode(gunzipBytes(u8))); } catch (e2) { done(e2); }
          });
          return;
        } catch (e) {}
      }
      try { return done(null, utf8decode(gunzipBytes(u8))); } catch (e3) { return done(e3); }
    }
    done(null, utf8decode(u8));
  }

  function parseXmltvTime(value) {
    var m = String(value || '').match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(?:\s*([+-]\d{4}))?/);
    if (!m) return 0;
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
    if (m[7]) {
      var sign = m[7].charAt(0) === '-' ? 1 : -1;
      t += sign * ((+m[7].slice(1, 3)) * 60 + (+m[7].slice(3, 5))) * 60000;
    }
    return t;
  }

  function parseXmltv(xml) {
    var epg = {};
    var names = {};
    var now = Date.now();
    var min = now - 6 * 60 * 60 * 1000;
    var max = now + 18 * 60 * 60 * 1000;
    var chRe = /<channel\s+id="([^"]+)"[^>]*>([\s\S]*?)<\/channel>/gi;
    var m, id, body, dn, progRe, attrs, start, stop, title, ch;
    while ((m = chRe.exec(xml))) {
      id = m[1];
      body = m[2] || '';
      dn = (body.match(/<display-name[^>]*>([^<]*)<\/display-name>/i) || [])[1] || '';
      if (dn) names[normalizeName(dn)] = id;
    }
    progRe = /<programme\s+([^>]+)>([\s\S]*?)<\/programme>/gi;
    while ((m = progRe.exec(xml))) {
      attrs = m[1] || '';
      body = m[2] || '';
      ch = (attrs.match(/channel="([^"]+)"/i) || [])[1] || '';
      start = parseXmltvTime((attrs.match(/start="([^"]+)"/i) || [])[1]);
      stop = parseXmltvTime((attrs.match(/stop="([^"]+)"/i) || [])[1]);
      if (!ch || !start || !stop || stop < min || start > max) continue;
      title = (body.match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1] || '';
      if (!epg[ch]) epg[ch] = [];
      epg[ch].push({ start: start, stop: stop, title: title });
    }
    return { epg: epg, names: names };
  }

  function epgIdFor(ch) {
    var id = String((ch && ch.tvgId) || '');
    if (id && state.epg[id]) return id;
    if (id && id.indexOf('@') > 0) {
      var base = id.split('@')[0];
      if (state.epg[base]) return base;
    }
    var n = normalizeName((ch && (ch.tvgName || ch.name)) || '');
    if (n && state.epgNames[n] && state.epg[state.epgNames[n]]) return state.epgNames[n];
    return id;
  }

  function currentProgram(ch) {
    var id = epgIdFor(ch);
    var list = (id && state.epg[id]) || [];
    var now = Date.now();
    var i;
    for (i = 0; i < list.length; i++) {
      if (list[i].start <= now && list[i].stop > now) return list[i];
    }
    return null;
  }

  function nextProgram(ch) {
    var id = epgIdFor(ch);
    var list = (id && state.epg[id]) || [];
    var now = Date.now();
    var i;
    for (i = 0; i < list.length; i++) {
      if (list[i].start > now) return list[i];
    }
    return null;
  }

  function playerMode() {
    var v = String(setting('uk_iptv_player', 'auto') || 'auto');
    if (v !== 'lampa' && v !== 'custom' && v !== 'auto') v = 'auto';
    return v;
  }

  function wantsExternalPlayer() {
    try {
      var p = String(Lampa.Storage.field('player_iptv') || 'inner');
      return !!(p && p !== 'inner' && p !== 'lampa');
    } catch (e) { return false; }
  }

  function formatClock(ts) {
    var d = new Date(ts);
    var h = d.getHours();
    var m = d.getMinutes();
    return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
  }

  function loadFavorites() {
    try {
      var raw = Lampa.Storage.get(FAV_KEY, []);
      if (typeof raw === 'string') raw = JSON.parse(raw || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch (e) { return []; }
  }

  function saveFavorites(list) {
    try { Lampa.Storage.set(FAV_KEY, list); } catch (e) {}
  }

  function isFavorite(ch) {
    var key = channelKey(ch);
    var list = loadFavorites();
    var i;
    for (i = 0; i < list.length; i++) if (list[i] === key) return true;
    return false;
  }

  function toggleFavorite(ch) {
    var key = channelKey(ch);
    var list = loadFavorites();
    var next = [];
    var found = false;
    var i;
    for (i = 0; i < list.length; i++) {
      if (list[i] === key) found = true;
      else next.push(list[i]);
    }
    if (!found) next.push(key);
    saveFavorites(next);
    noty(found ? 'UK IPTV: прибрано з обраного' : 'UK IPTV: додано в обране');
    return !found;
  }

  function readCache() {
    try {
      var raw = Lampa.Storage.get(CACHE_KEY, null);
      if (!raw) return null;
      if (typeof raw === 'string') raw = JSON.parse(raw);
      return raw && raw.channels ? raw : null;
    } catch (e) { return null; }
  }

  function writeCache(payload) {
    try { Lampa.Storage.set(CACHE_KEY, payload); } catch (e) {}
  }

  function uniqueGroups(channels) {
    var seen = {};
    var groups = [];
    var i, g;
    for (i = 0; i < channels.length; i++) {
      g = channels[i].group || 'Інше';
      if (!seen[g]) {
        seen[g] = true;
        groups.push(g);
      }
    }
    return groups;
  }

  function applyPlaylist(channels, headerEpg) {
    state.channels = channels || [];
    state.groups = uniqueGroups(state.channels);
    state.loadedAt = Date.now();
    if (headerEpg) state.epgUrl = headerEpg;
    if (!state.epgUrl) state.epgUrl = DEFAULT_EPG;
    seedFavorites();
  }

  function favSeeded() {
    try {
      var v = Lampa.Storage.get(FAV_SEED_KEY, false);
      return v === true || v === 'true' || v === 1 || v === '1';
    } catch (e) { return false; }
  }

  function findSeedChannel(aliases) {
    var i, j, ch, names, alias;
    for (j = 0; j < aliases.length; j++) {
      alias = normalizeName(aliases[j]);
      if (!alias) continue;
      for (i = 0; i < state.channels.length; i++) {
        ch = state.channels[i];
        names = [normalizeName(ch.name), normalizeName(ch.tvgName)];
        if (names[0] === alias || names[1] === alias) return ch;
      }
    }
    return null;
  }

  function seedFavorites() {
    var groups, found, list, key, i, added;
    if (favSeeded() || !state.channels.length) return;
    groups = [
      ['Прямий'],
      ['Суспільне Перший', 'Перший', 'UA: Перший', 'UA Перший'],
      ['5 канал', '5 Kanal', '5 Канал']
    ];
    found = [];
    for (i = 0; i < groups.length; i++) {
      var ch = findSeedChannel(groups[i]);
      if (ch) found.push(ch);
    }
    if (!found.length) return;
    list = loadFavorites().slice();
    added = 0;
    for (i = 0; i < found.length; i++) {
      key = channelKey(found[i]);
      if (!key || list.indexOf(key) >= 0) continue;
      list.push(key);
      added++;
    }
    if (added) saveFavorites(list);
    try { Lampa.Storage.set(FAV_SEED_KEY, true); } catch (e) {}
    log('favorites seeded ' + found.length);
  }

  function loadPlaylists(force, done) {
    var urls = playlistUrls();
    var cache = readCache();
    var cacheOk = cache && cache.urls === urls.join(',') && cache.channels && cache.channels.length && (Date.now() - (cache.ts || 0) < PLAYLIST_TTL);
    if (!force && cacheOk) {
      applyPlaylist(cache.channels, cache.epgUrl || '');
      if (cache.epg) {
        state.epg = cache.epg;
        state.epgNames = cache.epgNames || {};
        state.epgAt = cache.epgAt || 0;
      }
      done(null, true);
      if (Date.now() - (cache.ts || 0) > 30 * 60 * 1000) loadPlaylists(true, function () {});
      return;
    }
    if (!urls.length) return done(new Error('немає адреси плейлиста'));
    var left = urls.length;
    var all = [];
    var headerEpg = '';
    var failed = 0;
    urls.forEach(function (url) {
      xhr(url, false, function (err, text) {
        if (!err && text) {
          if (!headerEpg) headerEpg = parseHeaderEpg(text);
          all = all.concat(parseM3u(text));
          if (debugOn()) log('playlist ' + url + ' -> ' + parseM3u(text).length);
        } else {
          failed++;
          log('playlist fail ' + url + ' ' + (err && err.message));
        }
        if (--left === 0) {
          if (!all.length) {
            if (cache && cache.channels && cache.channels.length) {
              applyPlaylist(cache.channels, cache.epgUrl || '');
              done(null, true);
              return;
            }
            done(new Error(failed ? 'плейлисти не завантажилися' : 'у плейлисті немає каналів'));
            return;
          }
          applyPlaylist(all, headerEpg);
          writeCache({
            urls: urls.join(','),
            ts: Date.now(),
            channels: state.channels,
            epgUrl: state.epgUrl,
            epg: state.epg,
            epgNames: state.epgNames,
            epgAt: state.epgAt
          });
          done(null, false);
        }
      });
    });
  }

  function loadEpg(force, done) {
    var url = String(setting('uk_iptv_epg', '') || state.epgUrl || DEFAULT_EPG);
    if (!force && state.epgAt && Date.now() - state.epgAt < EPG_TTL && state.epg && Object.keys(state.epg).length) {
      return done(null);
    }
    xhr(url, true, function (err, buf) {
      if (err) {
        log('epg fail ' + (err && err.message));
        return done(err);
      }
      decodeMaybeGzip(buf, function (err2, xml) {
        if (err2 || !xml) {
          log('epg decode fail ' + (err2 && err2.message));
          return done(err2 || new Error('epg empty'));
        }
        try {
          var parsed = parseXmltv(xml);
          state.epg = parsed.epg;
          state.epgNames = parsed.names;
          state.epgAt = Date.now();
          var cache = readCache() || {};
          cache.epg = state.epg;
          cache.epgNames = state.epgNames;
          cache.epgAt = state.epgAt;
          cache.epgUrl = url;
          writeCache(cache);
          done(null);
        } catch (e) {
          log('epg parse fail ' + e.message);
          done(e);
        }
      });
    });
  }

  var customPlayer = {
    open: false,
    list: [],
    index: 0,
    hls: null,
    retries: 0,
    watch: 0,
    infoTimer: 0,
    keyHandler: null
  };
  var lampaWatch = { timer: 0, token: 0 };

  function channelIndex(ch, list) {
    var i;
    for (i = 0; i < list.length; i++) {
      if (list[i] === ch || (list[i].url === ch.url && list[i].name === ch.name)) return i;
    }
    return 0;
  }

  function fillProgramBox(container, ch) {
    var nowProg = currentProgram(ch);
    var nextProg = nextProgram(ch);
    var html = '';
    if (!container) return;
    if (nowProg) html += '<div class="player-panel-iptv-item__prog-item watch"><span>' + escapeHtml(formatClock(nowProg.start) + '  ' + nowProg.title) + '</span></div>';
    if (nextProg) html += '<div class="player-panel-iptv-item__prog-item"><span>' + escapeHtml(formatClock(nextProg.start) + '  ' + nextProg.title) + '</span></div>';
    if (!html) html = '<div class="player-panel-iptv-item__prog-load">Немає програми</div>';
    try {
      var el = container && container.jquery ? container[0] : (container && container[0] ? container[0] : container);
      if (el) el.innerHTML = html;
    } catch (e) {}
  }

  function playLampaIptv(ch, list) {
    var index = channelIndex(ch, list);
    var cache = {};
    var data = {
      url: list[index].url,
      title: list[index].name,
      position: index,
      total: list.length,
      iptv: true,
      tv: true,
      need_check_live_stream: true,
      onGetChannel: function (position) {
        var item = list[position] || list[0];
        if (!cache[position]) {
          cache[position] = {
            name: item.name,
            group: item.group || '',
            url: item.url,
            icons: [],
            logo: item.logo || '',
            original: item
          };
        }
        setTimeout(function () {
          try {
            if (Lampa.Player.programReady) {
              Lampa.Player.programReady({ channel: cache[position], position: 0, total: 1 });
            }
          } catch (e) {}
        }, 40);
        return cache[position];
      },
      onGetProgram: function (channel, position, container) {
        var item = (channel && channel.original) || list[0];
        fillProgramBox(container, item);
      },
      onPlay: function () {}
    };
    if (Lampa.Player.runas) {
      try { Lampa.Player.runas(Lampa.Storage.field('player_iptv')); } catch (e0) {}
    }
    if (Lampa.Player.iptv) Lampa.Player.iptv(data);
    else {
      Lampa.Player.play({ title: data.title, url: data.url, tv: true, iptv: true });
      if (Lampa.Player.playlist) {
        Lampa.Player.playlist(list.map(function (item) {
          return { title: item.name, url: item.url, tv: true };
        }));
      }
    }
  }

  function lampaVideo() {
    try {
      if (Lampa.PlayerVideo && Lampa.PlayerVideo.video) return Lampa.PlayerVideo.video();
    } catch (e) {}
    return document.querySelector('.player video, video');
  }

  function stopLampaWatch() {
    lampaWatch.token++;
    if (lampaWatch.timer) {
      clearTimeout(lampaWatch.timer);
      lampaWatch.timer = 0;
    }
  }

  function watchLampaPlayback(ch, list) {
    var token = ++lampaWatch.token;
    var started = Date.now();
    function tick() {
      var video, playing;
      if (token !== lampaWatch.token) return;
      if (!Lampa.Player.opened || !Lampa.Player.opened()) return;
      video = lampaVideo();
      playing = video && !video.paused && video.currentTime > 0.2;
      if (playing) return;
      if (video && video.error) {
        fallbackFromLampa(ch, list);
        return;
      }
      if (Date.now() - started > 9000) {
        fallbackFromLampa(ch, list);
        return;
      }
      lampaWatch.timer = setTimeout(tick, 700);
    }
    lampaWatch.timer = setTimeout(tick, 1200);
  }

  function fallbackFromLampa(ch, list) {
    stopLampaWatch();
    try { if (Lampa.Player.close) Lampa.Player.close(); } catch (e) {}
    log('lampa player fallback');
    setTimeout(function () { playCustom(ch, list); }, 250);
  }

  function loadHlsLib(done) {
    var script;
    if (window.Hls) return done(null);
    script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/hls.js@1.5.17/dist/hls.min.js';
    script.onload = function () { done(window.Hls ? null : new Error('hls missing')); };
    script.onerror = function () { done(new Error('hls load')); };
    document.head.appendChild(script);
  }

  function destroyCustomMedia() {
    var video = document.getElementById('uk-iptv-video');
    if (customPlayer.watch) {
      clearTimeout(customPlayer.watch);
      customPlayer.watch = 0;
    }
    if (customPlayer.hls) {
      try { customPlayer.hls.destroy(); } catch (e) {}
      customPlayer.hls = null;
    }
    if (video) {
      try { video.pause(); } catch (e2) {}
      video.removeAttribute('src');
      try { video.load(); } catch (e3) {}
    }
  }

  function showCustomInfo(sticky) {
    var bar = document.getElementById('uk-iptv-player-info');
    var ch = customPlayer.list[customPlayer.index];
    var nowProg, nextProg, epg;
    if (!bar || !ch) return;
    nowProg = currentProgram(ch);
    nextProg = nextProgram(ch);
    epg = '';
    if (nowProg) epg += 'Зараз: ' + formatClock(nowProg.start) + '  ' + nowProg.title;
    if (nextProg) epg += (epg ? '   Далі: ' : 'Далі: ') + formatClock(nextProg.start) + '  ' + nextProg.title;
    bar.innerHTML = (ch.logo ? '<img src="' + escapeHtml(ch.logo) + '" alt="">' : '') +
      '<div><b>' + escapeHtml(ch.name) + '</b><span>' + escapeHtml(epg || ch.group || '') + '</span></div>';
    bar.className = 'uk-iptv-player__info show';
    if (customPlayer.infoTimer) clearTimeout(customPlayer.infoTimer);
    if (!sticky) {
      customPlayer.infoTimer = setTimeout(function () {
        if (bar) bar.className = 'uk-iptv-player__info';
      }, 4000);
    }
  }

  function attachCustomStream(url) {
    var video = document.getElementById('uk-iptv-video');
    var nativeHls;
    if (!video) return;
    destroyCustomMedia();
    nativeHls = false;
    try { nativeHls = video.canPlayType('application/vnd.apple.mpegurl'); } catch (e) {}
    if (/\.m3u8($|\?)/i.test(url) && !nativeHls) {
      loadHlsLib(function (err) {
        if (!customPlayer.open) return;
        if (err || !window.Hls || !window.Hls.isSupported()) {
          video.src = url;
          try {
            var playNative = video.play();
            if (playNative && playNative['catch']) playNative['catch'](function () {});
          } catch (ePlay) {}
          return;
        }
        customPlayer.hls = new window.Hls({ enableWorker: false });
        customPlayer.hls.loadSource(url);
        customPlayer.hls.attachMedia(video);
        customPlayer.hls.on(window.Hls.Events.MANIFEST_PARSED, function () {
          try {
            var playHls = video.play();
            if (playHls && playHls['catch']) playHls['catch'](function () {});
          } catch (e2) {}
        });
        customPlayer.hls.on(window.Hls.Events.ERROR, function (ev, data) {
          if (data && data.fatal) onCustomError();
        });
      });
    } else {
      video.src = url;
      try {
        var playSrc = video.play();
        if (playSrc && playSrc['catch']) playSrc['catch'](function () {});
      } catch (e3) {}
    }
    customPlayer.watch = setTimeout(function () {
      var v = document.getElementById('uk-iptv-video');
      if (!customPlayer.open || !v) return;
      if (v.currentTime > 0.2 && !v.paused) return;
      onCustomError();
    }, 10000);
  }

  function onCustomError() {
    var ch = customPlayer.list[customPlayer.index];
    if (!customPlayer.open || !ch) return;
    if (customPlayer.retries < 1) {
      customPlayer.retries++;
      log('retry ' + ch.name);
      attachCustomStream(ch.url);
      return;
    }
    noty('UK IPTV: канал не відкрився — ' + ch.name);
    showCustomInfo(true);
  }

  function playCustomIndex(index) {
    var ch;
    if (!customPlayer.list.length) return;
    if (index < 0) index = customPlayer.list.length - 1;
    if (index >= customPlayer.list.length) index = 0;
    customPlayer.index = index;
    customPlayer.retries = 0;
    ch = customPlayer.list[index];
    showCustomInfo(false);
    attachCustomStream(ch.url);
  }

  function closeCustom() {
    var root = document.getElementById('uk-iptv-player');
    customPlayer.open = false;
    destroyCustomMedia();
    if (customPlayer.keyHandler) {
      document.removeEventListener('keydown', customPlayer.keyHandler, true);
      customPlayer.keyHandler = null;
    }
    if (root && root.parentNode) root.parentNode.removeChild(root);
    try { Lampa.Controller.toggle('content'); } catch (e) {}
  }

  function bindCustomKeys() {
    customPlayer.keyHandler = function (e) {
      var code = e.keyCode || e.which;
      if (!customPlayer.open) return;
      if (code === 38 || code === 427 || code === 33) {
        playCustomIndex(customPlayer.index - 1);
        e.preventDefault();
        e.stopPropagation();
      } else if (code === 40 || code === 428 || code === 34) {
        playCustomIndex(customPlayer.index + 1);
        e.preventDefault();
        e.stopPropagation();
      } else if (code === 13) {
        showCustomInfo(false);
        e.preventDefault();
        e.stopPropagation();
      } else if (code === 8 || code === 27 || code === 461 || code === 10009) {
        closeCustom();
        e.preventDefault();
        e.stopPropagation();
      }
    };
    document.addEventListener('keydown', customPlayer.keyHandler, true);
  }

  function playCustom(ch, list) {
    var root, video;
    customPlayer.list = list && list.length ? list : [ch];
    customPlayer.index = channelIndex(ch, customPlayer.list);
    customPlayer.open = true;
    root = document.getElementById('uk-iptv-player');
    if (!root) {
      root = document.createElement('div');
      root.id = 'uk-iptv-player';
      root.className = 'uk-iptv-player';
      root.innerHTML = '<video id="uk-iptv-video" playsinline autoplay></video><div id="uk-iptv-player-info" class="uk-iptv-player__info"></div>';
      document.body.appendChild(root);
      root.onclick = function () { showCustomInfo(false); };
      video = document.getElementById('uk-iptv-video');
      video.onerror = function () { onCustomError(); };
    }
    bindCustomKeys();
    Lampa.Controller.add('uk_iptv_custom', {
      toggle: function () {},
      up: function () { playCustomIndex(customPlayer.index - 1); },
      down: function () { playCustomIndex(customPlayer.index + 1); },
      left: function () { playCustomIndex(customPlayer.index - 1); },
      right: function () { playCustomIndex(customPlayer.index + 1); },
      back: function () { closeCustom(); }
    });
    Lampa.Controller.toggle('uk_iptv_custom');
    playCustomIndex(customPlayer.index);
  }

  function playChannel(ch, list) {
    var mode, channels;
    if (!ch || !ch.url) {
      noty('UK IPTV: немає адреси каналу');
      return;
    }
    channels = list && list.length ? list : [ch];
    mode = playerMode();
    log('play ' + ch.name + ' mode=' + mode);
    try {
      if (mode === 'custom' && !wantsExternalPlayer()) {
        playCustom(ch, channels);
        return;
      }
      playLampaIptv(ch, channels);
      if (mode === 'auto' && !wantsExternalPlayer()) watchLampaPlayback(ch, channels);
    } catch (e) {
      log('play fail ' + e.message);
      if (mode !== 'lampa') playCustom(ch, channels);
      else noty('UK IPTV: не вдалося запустити ' + ch.name);
    }
  }

  function addStyles() {
    if (document.getElementById(STYLE_ID)) return;
    var css = '' +
      '.uk-iptv{position:relative;height:100%;padding:0.8em 1.4em 1.2em;box-sizing:border-box;color:#fff;display:-webkit-box;display:flex;-webkit-box-orient:vertical;-webkit-box-direction:normal;flex-direction:column;}' +
      '.uk-iptv__body{-webkit-box-flex:1;flex:1;min-height:0;position:relative;}' +
      '.uk-iptv__head{display:-webkit-box;display:flex;-webkit-box-align:center;align-items:center;-webkit-box-pack:justify;justify-content:space-between;margin-bottom:0.7em;}' +
      '.uk-iptv__title{font-size:1.45em;font-weight:600;}' +
      '.uk-iptv__title span{font-size:0.7em;font-weight:400;opacity:0.6;margin-left:0.4em;}' +
      '.uk-iptv__reload{padding:0.4em 0.8em;border-radius:0.4em;background:rgba(255,255,255,0.08);}' +
      '.uk-iptv__reload.focus{background:#fff;color:#111;}' +
      '.uk-iptv__tabs{display:-webkit-box;display:flex;overflow-x:auto;overflow-y:hidden;padding:0.15em 0 0.7em;white-space:nowrap;}' +
      '.uk-iptv__tab{display:inline-block;padding:0.45em 0.9em;margin-right:0.45em;border-radius:1.2em;background:rgba(255,255,255,0.08);color:rgba(255,255,255,0.82);}' +
      '.uk-iptv__tab.active{background:rgba(80,190,130,0.22);color:#9af0c0;}' +
      '.uk-iptv__tab.focus{background:#fff;color:#111;}' +
      '.uk-iptv__grid{display:-webkit-box;display:flex;-webkit-flex-wrap:wrap;flex-wrap:wrap;padding-bottom:1.5em;}' +
      '.uk-iptv__card{width:23.5%;margin:0.7%;box-sizing:border-box;background:rgba(22,28,40,0.92);border:1px solid rgba(255,255,255,0.08);border-radius:0.7em;overflow:hidden;}' +
      '.uk-iptv__card.focus{background:#fff;color:#111;border-color:#fff;}' +
      '.uk-iptv__logo{height:6.2em;display:-webkit-box;display:flex;-webkit-box-align:center;align-items:center;-webkit-box-pack:center;justify-content:center;background:rgba(255,255,255,0.05);}' +
      '.uk-iptv__logo img{max-width:78%;max-height:78%;}' +
      '.uk-iptv__logo-fallback{font-size:1.4em;font-weight:700;opacity:0.7;}' +
      '.uk-iptv__name{padding:0.45em 0.6em 0.15em;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
      '.uk-iptv__epg{padding:0 0.6em 0.55em;font-size:0.78em;opacity:0.7;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-height:1.2em;}' +
      '.uk-iptv__fav{position:absolute;}' +
      '.uk-iptv__empty,.uk-iptv__error{padding:2em 1em;opacity:0.8;}' +
      '.uk-iptv__retry{display:inline-block;margin-top:0.8em;padding:0.5em 0.9em;border-radius:0.4em;background:rgba(255,255,255,0.1);}' +
      '.uk-iptv__retry.focus{background:#fff;color:#111;}' +
      '.uk-iptv-player{position:fixed;left:0;top:0;right:0;bottom:0;z-index:9999;background:#000;}' +
      '.uk-iptv-player video{width:100%;height:100%;object-fit:contain;background:#000;}' +
      '.uk-iptv-player__info{position:absolute;left:1.2em;right:1.2em;bottom:1.2em;display:none;align-items:center;padding:0.8em 1em;border-radius:0.6em;background:rgba(0,0,0,0.72);color:#fff;}' +
      '.uk-iptv-player__info.show{display:-webkit-box;display:flex;}' +
      '.uk-iptv-player__info img{height:3.2em;margin-right:0.8em;}' +
      '.uk-iptv-player__info b{display:block;font-size:1.2em;}' +
      '.uk-iptv-player__info span{display:block;margin-top:0.25em;opacity:0.8;}' +
      '.uk-iptv-home__logo{display:-webkit-box;display:flex;-webkit-box-align:center;align-items:center;-webkit-box-pack:center;justify-content:center;background:rgba(255,255,255,0.06);}' +
      '.uk-iptv-home__logo img{max-width:78%;max-height:78%;object-fit:contain;}' +
      '.uk-iptv-home__fallback{font-size:1.4em;font-weight:700;opacity:0.75;}' +
      '@media (max-width:900px){.uk-iptv__card{width:31.5%;}}' +
      '@media (max-width:620px){.uk-iptv__card{width:48%;}}';
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.type = 'text/css';
    style.appendChild(document.createTextNode(css));
    document.head.appendChild(style);
  }

  function Component(object) {
    var self = this;
    this.object = object || {};
    this.category = '';
    this.last = null;
    this.visible = [];
    this.html = $('<div class="uk-iptv"><div class="uk-iptv__head"><div class="uk-iptv__title">UK IPTV <span></span></div><div class="uk-iptv__reload selector">Оновити</div></div><div class="uk-iptv__tabs"></div><div class="uk-iptv__body"></div></div>');
    this.scroll = new Lampa.Scroll({ mask: true, over: true });
    this.body = this.html.find('.uk-iptv__body');
    this.body.append(this.scroll.render());

    this.focused = function (elem) {
      self.last = elem;
      try {
        if (elem && elem.scrollIntoView) elem.scrollIntoView(false);
      } catch (e) {}
      if (self.scroll && self.scroll.update) {
        try { self.scroll.update($(elem)); } catch (e2) {}
      }
    };

    this.tabs = function () {
      var items = [
        { id: 'fav', title: 'Обране' },
        { id: 'all', title: 'Усі' }
      ];
      var i;
      for (i = 0; i < state.groups.length; i++) items.push({ id: 'g:' + state.groups[i], title: state.groups[i] });
      return items;
    };

    this.defaultCategory = function () {
      var saved = '';
      try { saved = Lampa.Storage.get(LAST_CAT_KEY, '') || ''; } catch (e) {}
      var tabs = self.tabs();
      var i;
      if (saved) {
        for (i = 0; i < tabs.length; i++) if (tabs[i].id === saved) return saved;
      }
      if (state.groups.length) return 'g:' + state.groups[0];
      return 'fav';
    };

    this.channelsFor = function (cat) {
      var list = [];
      var i, ch, favs;
      if (cat === 'all') return state.channels.slice();
      if (cat === 'fav') {
        favs = loadFavorites();
        for (i = 0; i < state.channels.length; i++) {
          ch = state.channels[i];
          if (favs.indexOf(channelKey(ch)) >= 0) list.push(ch);
        }
        return list;
      }
      if (String(cat).indexOf('g:') === 0) {
        var group = String(cat).slice(2);
        for (i = 0; i < state.channels.length; i++) {
          if ((state.channels[i].group || 'Інше') === group) list.push(state.channels[i]);
        }
      }
      return list;
    };

    this.renderTabs = function () {
      var wrap = self.html.find('.uk-iptv__tabs').empty();
      var tabs = self.tabs();
      tabs.forEach(function (tab) {
        var el = $('<div class="uk-iptv__tab selector' + (tab.id === self.category ? ' active' : '') + '">' + escapeHtml(tab.title) + '</div>');
        el.on('hover:focus', function () { self.focused(this); });
        el.on('hover:enter', function () { self.selectCategory(tab.id, true); });
        wrap.append(el);
      });
    };

    this.renderChannels = function () {
      var grid = $('<div class="uk-iptv__grid"></div>');
      self.visible = self.channelsFor(self.category);
      var title = self.category === 'fav' ? 'Обране' : self.category === 'all' ? 'Усі' : String(self.category).replace(/^g:/, '');
      self.html.find('.uk-iptv__title span').text(title + ' · ' + self.visible.length);
      if (!self.visible.length) {
        var emptyText = self.category === 'fav' ? 'Обране порожнє. Довге натискання OK на каналі додає його сюди.' : 'У цій категорії немає каналів.';
        grid.append('<div class="uk-iptv__empty">' + escapeHtml(emptyText) + '</div>');
      }
      self.visible.forEach(function (ch) {
        var prog = currentProgram(ch);
        var epgText = prog ? (formatClock(prog.start) + '  ' + prog.title) : (ch.group || '');
        var card = $('<div class="uk-iptv__card selector"></div>');
        var logo = $('<div class="uk-iptv__logo"></div>');
        if (ch.logo) {
          var img = document.createElement('img');
          img.src = ch.logo;
          img.alt = '';
          img.onerror = function () {
            logo.empty().append('<div class="uk-iptv__logo-fallback">' + escapeHtml((ch.name || '?').slice(0, 2)) + '</div>');
          };
          logo.append(img);
        } else {
          logo.append('<div class="uk-iptv__logo-fallback">' + escapeHtml((ch.name || '?').slice(0, 2)) + '</div>');
        }
        card.append(logo);
        card.append('<div class="uk-iptv__name">' + (isFavorite(ch) ? '★ ' : '') + escapeHtml(ch.name) + '</div>');
        card.append('<div class="uk-iptv__epg">' + escapeHtml(epgText) + '</div>');
        card.on('hover:focus', function () { self.focused(this); });
        card.on('hover:enter', function () { playChannel(ch, self.visible); });
        card.on('hover:long', function () {
          toggleFavorite(ch);
          self.build(true);
          self.start();
        });
        grid.append(card);
      });
      self.scroll.clear();
      self.scroll.append(grid);
    };

    this.renderError = function (message) {
      self.html.find('.uk-iptv__tabs').empty();
      self.html.find('.uk-iptv__title span').text('');
      var box = $('<div class="uk-iptv__error">UK IPTV: ' + escapeHtml(message || 'помилка завантаження') + '<br><div class="uk-iptv__retry selector">Спробувати ще</div></div>');
      box.find('.uk-iptv__retry').on('hover:focus', function () { self.focused(this); });
      box.find('.uk-iptv__retry').on('hover:enter', function () { self.reload(true); });
      self.scroll.clear();
      self.scroll.append(box);
    };

    this.selectCategory = function (id, keepTabFocus) {
      self.category = id;
      try { Lampa.Storage.set(LAST_CAT_KEY, id); } catch (e) {}
      self.renderTabs();
      self.renderChannels();
      if (keepTabFocus) {
        self.last = self.html.find('.uk-iptv__tab.active')[0] || self.html.find('.uk-iptv__tab')[0];
      }
      self.start();
    };

    this.build = function (keepFocus) {
      if (!self.category) self.category = self.defaultCategory();
      self.renderTabs();
      self.renderChannels();
      if (!keepFocus) self.last = self.html.find('.uk-iptv__tab.active')[0] || self.html.find('.uk-iptv__tab')[0];
    };

    this.reload = function (force) {
      self.activity.loader(true);
      loadPlaylists(!!force, function (err) {
        if (err) {
          self.activity.loader(false);
          self.renderError(err.message);
          self.activity.toggle();
          noty('UK IPTV: ' + err.message);
          return;
        }
        self.build(false);
        self.activity.loader(false);
        self.activity.toggle();
        loadEpg(!!force, function () {
          try { self.renderChannels(); } catch (e) {}
        });
      });
    };

    this.create = function () {
      addStyles();
      try { self.scroll.minus(); } catch (e) {}
      self.html.find('.uk-iptv__reload').on('hover:focus', function () { self.focused(this); });
      self.html.find('.uk-iptv__reload').on('hover:enter', function () { self.reload(true); });
      self.activity.loader(true);
      loadPlaylists(false, function (err) {
        if (err) {
          self.activity.loader(false);
          self.renderError(err.message);
          self.activity.toggle();
          noty('UK IPTV: ' + err.message);
          return;
        }
        log('channels ' + state.channels.length + ' groups ' + state.groups.length);
        self.build(false);
        self.activity.loader(false);
        self.activity.toggle();
        loadEpg(false, function () {
          try { self.renderChannels(); } catch (e) {}
        });
      });
      return self.render();
    };

    this.start = function () {
      Lampa.Controller.add('content', {
        link: self,
        toggle: function () {
          Lampa.Controller.collectionSet(self.html);
          Lampa.Controller.collectionFocus(self.last || self.html.find('.selector')[0] || false, self.html);
        },
        left: function () {
          if (Navigator.canmove('left')) Navigator.move('left');
          else Lampa.Controller.toggle('menu');
        },
        right: function () {
          if (Navigator.canmove('right')) Navigator.move('right');
        },
        up: function () {
          if (Navigator.canmove('up')) Navigator.move('up');
          else Lampa.Controller.toggle('head');
        },
        down: function () {
          if (Navigator.canmove('down')) Navigator.move('down');
        },
        back: function () {
          Lampa.Activity.backward();
        }
      });
      Lampa.Controller.toggle('content');
    };

    this.pause = function () {};
    this.stop = function () {};
    this.render = function () { return this.html; };
    this.destroy = function () {
      try { this.scroll.destroy(); } catch (e) {}
      this.html.remove();
    };
  }

  function openIptv() {
    log('open');
    try {
      Lampa.Activity.push({
        url: '',
        title: 'UK IPTV',
        component: COMPONENT,
        page: 1
      });
    } catch (e) {
      log('open fail ' + e.message);
      noty('UK IPTV: не вдалося відкрити');
    }
  }

  function homeRowEnabled() {
    var v = setting('uk_iptv_home_row', true);
    return !(v === false || v === 'false' || v === 0 || v === '0');
  }

  function homeRowPos() {
    var n = parseInt(setting('uk_iptv_home_pos', '3'), 10);
    if (!(n >= 1 && n <= 8)) n = 3;
    return n;
  }

  function newsGroupName() {
    var i, g;
    for (i = 0; i < state.groups.length; i++) {
      if (state.groups[i] === 'Новини (без марафону)') return state.groups[i];
    }
    for (i = 0; i < state.groups.length; i++) {
      g = state.groups[i];
      if (g === 'Новини') return g;
    }
    return '';
  }

  function homeChannels() {
    var list = [];
    var seen = {};
    var favs = loadFavorites();
    var news = newsGroupName();
    var i, j, key;
    function add(channel) {
      key = channelKey(channel);
      if (!channel || !channel.url || seen[key] || list.length >= HOME_LIMIT) return;
      seen[key] = true;
      list.push(channel);
    }
    for (i = 0; i < favs.length; i++) {
      for (j = 0; j < state.channels.length; j++) {
        if (channelKey(state.channels[j]) === favs[i]) add(state.channels[j]);
      }
    }
    if (news) {
      for (i = 0; i < state.channels.length; i++) {
        if ((state.channels[i].group || '') === news) add(state.channels[i]);
      }
    }
    return list;
  }

  function HomeCard(data, list) {
    var self = this;
    this.data = data;
    this.create = function () {
      var ch = data.uk_channel;
      var label = data.title || '';
      var logoHtml;
      if (ch && ch.logo) logoHtml = '<img src="' + escapeHtml(ch.logo) + '" alt="">';
      else logoHtml = '<div class="uk-iptv-home__fallback">' + escapeHtml(String(label || '?').slice(0, 2)) + '</div>';
      self.html = $('<div class="card selector uk-iptv-home-card"><div class="card__view uk-iptv-home__logo">' + logoHtml + '</div><div class="card__title">' + escapeHtml(label) + '</div><div class="card__age">' + escapeHtml(data.epg_title || '') + '</div></div>');
      self.html.find('img').on('error', function () {
        self.html.find('.uk-iptv-home__logo').html('<div class="uk-iptv-home__fallback">' + escapeHtml(String(label || '?').slice(0, 2)) + '</div>');
      });
      self.html.on('hover:enter', function () {
        if (data.uk_all) openIptv();
        else if (ch) playChannel(ch, list);
      });
    };
    this.render = function () { return self.html; };
    this.use = function () {};
    this.emit = function () {};
    this.destroy = function () {
      if (self.html) self.html.remove();
    };
  }

  function homeEnter(data, channels) {
    if (data.uk_all) openIptv();
    else if (data.uk_channel) playChannel(data.uk_channel, channels);
  }

  function homeResults() {
    var channels = homeChannels();
    var results = [];
    var i, prog;
    if (!channels.length) return results;
    function bind(item) {
      item.params = {
        emit: {
          onlyEnter: function () { homeEnter(item, channels); },
          onCreate: function () {
            try {
              if (this.html) this.html.addClass('uk-iptv-home-card');
              if (item.epg_title && this.html) this.html.find('.card__age').text(item.epg_title);
            } catch (e) {}
          }
        }
      };
      if (!Lampa.Card) {
        item.params.createInstance = function (data) { return new HomeCard(data, channels); };
      }
      return item;
    }
    for (i = 0; i < channels.length; i++) {
      prog = currentProgram(channels[i]);
      results.push(bind({
        title: channels[i].name,
        poster: channels[i].logo || '',
        img: channels[i].logo || '',
        epg_title: prog ? prog.title : '',
        uk_channel: channels[i]
      }));
    }
    results.push(bind({
      title: 'Усі канали →',
      poster: '',
      uk_all: true
    }));
    return results;
  }

  function refreshHomeEpg() {
    var cards, i, j, title, ch, prog;
    try {
      cards = document.querySelectorAll('.uk-iptv-home-card');
      if (!cards.length || !state.channels.length) return;
      for (i = 0; i < cards.length; i++) {
        title = cards[i].querySelector('.card__title');
        if (!title) continue;
        ch = null;
        for (j = 0; j < state.channels.length; j++) {
          if (state.channels[j].name === title.textContent) { ch = state.channels[j]; break; }
        }
        if (!ch) continue;
        prog = currentProgram(ch);
        if (prog && cards[i].querySelector('.card__age')) cards[i].querySelector('.card__age').textContent = prog.title;
      }
    } catch (e) {}
  }

  function ensureHomeData(done) {
    var cache = readCache();
    var same = cache && cache.urls === playlistUrls().join(',');
    if (state.channels.length && same) {
      seedFavorites();
      done(null);
      if (!state.epgAt) loadEpg(false, function () { refreshHomeEpg(); });
      return;
    }
    loadPlaylists(false, function (err) {
      if (err) return done(err);
      seedFavorites();
      done(null);
      loadEpg(false, function () { refreshHomeEpg(); });
    });
  }

  var homeRowRegistered = false;
  var homeRowObject = null;

  function placeHomeRow() {
    var pos, lines, row, visible, target, i, title;
    if (!homeRowEnabled()) return;
    pos = homeRowPos();
    lines = document.querySelectorAll('.items-line');
    visible = [];
    row = null;
    for (i = 0; i < lines.length; i++) {
      title = lines[i].querySelector('.items-line__title');
      if (!title || !lines[i].offsetParent && lines[i].style.display === 'none') continue;
      visible.push(lines[i]);
      if (String(title.textContent || '').indexOf('UK IPTV') >= 0) row = lines[i];
    }
    if (!row || !row.parentNode || visible.length < 1) return;
    target = visible[pos - 1] || null;
    if (target && target !== row) row.parentNode.insertBefore(row, target);
  }

  function schedulePlaceHomeRow() {
    setTimeout(placeHomeRow, 250);
    setTimeout(placeHomeRow, 1000);
    setTimeout(placeHomeRow, 2200);
  }

  function removeHomeRow() {
    var lines, i, title;
    try {
      if (homeRowObject && Lampa.ContentRows && Lampa.ContentRows.remove) Lampa.ContentRows.remove(homeRowObject);
    } catch (e) {}
    homeRowRegistered = false;
    try {
      lines = document.querySelectorAll('.items-line');
      for (i = 0; i < lines.length; i++) {
        title = lines[i].querySelector('.items-line__title');
        if (title && String(title.textContent || '').indexOf('UK IPTV') >= 0 && lines[i].parentNode) {
          lines[i].parentNode.removeChild(lines[i]);
        }
      }
    } catch (e2) {}
  }

  function injectFallbackRow() {
    var host = document.querySelector('.activity--active .scroll__body') || document.querySelector('.activity--active .scroll__content') || document.querySelector('.activity--active');
    if (!host || host.querySelector('.uk-iptv-home-line')) return;
    ensureHomeData(function (err) {
      var results, line, body, channels, i, card;
      if (err || !homeRowEnabled()) return;
      channels = homeChannels();
      results = homeResults();
      if (!results.length) return;
      line = document.createElement('div');
      line.className = 'items-line uk-iptv-home-line';
      line.innerHTML = '<div class="items-line__head"><div class="items-line__title">📺 UK IPTV</div></div><div class="items-line__body uk-iptv-home__body"></div>';
      body = line.querySelector('.uk-iptv-home__body');
      for (i = 0; i < results.length; i++) {
        card = new HomeCard(results[i], channels);
        card.create();
        body.appendChild(card.render()[0]);
      }
      if (host.children.length >= homeRowPos() - 1) host.insertBefore(line, host.children[homeRowPos() - 1]);
      else host.appendChild(line);
    });
  }

  function focusHomeCard(card) {
    var cards, i;
    if (!card) return;
    cards = document.querySelectorAll('.uk-iptv-home-card');
    for (i = 0; i < cards.length; i++) cards[i].classList.remove('focus');
    card.classList.add('focus');
    try { card.scrollIntoView({ inline: 'center', block: 'nearest' }); } catch (e) {
      try { card.scrollIntoView(false); } catch (e2) {}
    }
  }

  function bindHomeKeys() {
    if (window.uk_iptv_home_keys) return;
    window.uk_iptv_home_keys = true;
    document.addEventListener('keydown', function (e) {
      var code = e.keyCode || e.which;
      var row = document.querySelector('.uk-iptv-home-line');
      if (!row) {
        var lines = document.querySelectorAll('.items-line');
        var li, title;
        for (li = 0; li < lines.length; li++) {
          title = lines[li].querySelector('.items-line__title');
          if (title && String(title.textContent || '').indexOf('UK IPTV') >= 0) { row = lines[li]; break; }
        }
      }
      var focus, cards, idx, line, prev, next, target;
      if (!row || !homeRowEnabled()) return;
      focus = document.querySelector('.focus');
      cards = Array.prototype.slice.call(row.querySelectorAll('.uk-iptv-home-card'));
      if (!cards.length) return;
      idx = cards.indexOf(focus);
      if (idx >= 0 && !row.classList.contains('uk-iptv-home-line') && (code === 37 || code === 39 || code === 13 || code === 38 || code === 40)) return;
      if (idx >= 0) {
        if (code === 39) target = cards[Math.min(cards.length - 1, idx + 1)];
        else if (code === 37) target = cards[Math.max(0, idx - 1)];
        else if (code === 13) {
          focus.dispatchEvent(new Event('hover:enter'));
          e.preventDefault();
          e.stopPropagation();
          return;
        } else if ((code === 38 || code === 40) && row.classList.contains('uk-iptv-home-line')) {
          prev = row.previousElementSibling;
          next = row.nextElementSibling;
          target = null;
          if (code === 38 && prev) target = prev.querySelector('.selector, .card');
          if (code === 40 && next) target = next.querySelector('.selector, .card');
          if (target) {
            cards[idx].classList.remove('focus');
            target.classList.add('focus');
            try { Lampa.Controller.toggle('content'); } catch (e3) {}
          }
          e.preventDefault();
          e.stopPropagation();
          return;
        } else return;
        if (target) focusHomeCard(target);
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if ((code !== 40 && code !== 38) || !row.classList.contains('uk-iptv-home-line')) return;
      line = focus && focus.closest ? focus.closest('.items-line') : null;
      if (!line) return;
      if (code === 40 && line.nextElementSibling === row) target = cards[0];
      if (code === 38 && line.previousElementSibling === row) target = cards[0];
      if (!target) return;
      if (focus) focus.classList.remove('focus');
      focusHomeCard(target);
      e.preventDefault();
      e.stopPropagation();
    }, true);
  }

  var homeFallbackBound = false;
  function bindHomeFallback() {
    if (homeFallbackBound || !Lampa.Listener) return;
    homeFallbackBound = true;
    Lampa.Listener.follow('activity', function (e) {
      try {
        if (!e || e.component !== 'main') return;
        if (e.type !== 'start' && e.type !== 'complite' && e.type !== 'archive') return;
        if (!homeRowEnabled()) {
          removeHomeRow();
          return;
        }
        schedulePlaceHomeRow();
        setTimeout(function () {
          var hasRow = Array.prototype.some.call(document.querySelectorAll('.items-line__title'), function (node) {
            return String(node.textContent || '').indexOf('UK IPTV') >= 0;
          });
          if (!hasRow) injectFallbackRow();
          else placeHomeRow();
        }, 1600);
      } catch (err) { log('home fallback ' + err.message); }
    });
  }

  function registerHomeRow() {
    if (!homeRowEnabled()) {
      removeHomeRow();
      return;
    }
    if (Lampa.ContentRows && Lampa.ContentRows.add) {
      if (!homeRowRegistered) {
        homeRowObject = {
          name: HOME_ROW_NAME,
          title: '📺 UK IPTV',
          index: homeRowPos() - 1,
          screen: ['main'],
          call: function () {
            if (!homeRowEnabled()) return;
            if (homeRowObject) homeRowObject.index = homeRowPos() - 1;
            return function (callback) {
              ensureHomeData(function (err) {
                var results;
                if (err || !homeRowEnabled()) return callback();
                results = homeResults();
                if (!results.length) return callback();
                callback({ title: '📺 UK IPTV', results: results });
                schedulePlaceHomeRow();
              });
            };
          }
        };
        try {
          Lampa.ContentRows.add(homeRowObject);
          homeRowRegistered = true;
        } catch (e) { log('content row fail ' + e.message); }
      } else if (homeRowObject) {
        homeRowObject.index = homeRowPos() - 1;
      }
    }
    bindHomeFallback();
  }

  function addHomeStyles() {
    if (document.getElementById('uk-iptv-home-style')) return;
    var style = document.createElement('style');
    style.id = 'uk-iptv-home-style';
    style.type = 'text/css';
    style.appendChild(document.createTextNode('.uk-iptv-home__body{display:-webkit-box;display:flex;overflow-x:auto;padding:0.4em 0 0.8em;}.uk-iptv-home-line .uk-iptv-home-card{width:9.2em;margin-right:0.7em;flex:0 0 auto;}.uk-iptv-home-line .uk-iptv-home__logo{height:5.4em;border-radius:0.4em;background:rgba(255,255,255,0.08);}.uk-iptv-home-line .card__title{margin-top:0.35em;}'));
    document.head.appendChild(style);
  }

  function addSettings() {
    if (!Lampa.SettingsApi || !Lampa.SettingsApi.addComponent) return;
    Lampa.SettingsApi.addComponent({
      component: COMPONENT,
      name: 'UK IPTV',
      icon: '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="3" y="6" width="18" height="13" rx="2" stroke="currentColor" stroke-width="2"/><path d="M8 2l4 4 4-4" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>'
    });
    Lampa.SettingsApi.addParam({
      component: COMPONENT,
      param: { name: 'uk_iptv_playlists', type: 'input', values: '', placeholder: 'адреси m3u через кому', default: '' },
      field: { name: 'Плейлисти m3u', description: 'Порожньо — український список ua.m3u' }
    });
    Lampa.SettingsApi.addParam({
      component: COMPONENT,
      param: { name: 'uk_iptv_epg', type: 'input', values: '', placeholder: DEFAULT_EPG, default: '' },
      field: { name: 'Телепрограма XMLTV', description: 'Порожньо — url-tvg з плейлиста або epg.xml.gz' }
    });
    Lampa.SettingsApi.addParam({
      component: COMPONENT,
      param: {
        name: 'uk_iptv_player',
        type: 'select',
        values: {
          auto: 'Авто',
          lampa: 'Вбудований Lampa',
          custom: 'Власний (hls.js)'
        },
        default: 'auto'
      },
      field: { name: 'Плеєр', description: 'Авто — плеєр Lampa, якщо потік не пішов — власний hls.js' }
    });
    Lampa.SettingsApi.addParam({
      component: COMPONENT,
      param: { name: 'uk_iptv_home_row', type: 'trigger', default: true },
      field: { name: 'Показувати рядок на головній', description: 'Горизонтальний рядок UK IPTV на головному екрані' }
    });
    Lampa.SettingsApi.addParam({
      component: COMPONENT,
      param: {
        name: 'uk_iptv_home_pos',
        type: 'select',
        values: {
          '1': '1',
          '2': '2',
          '3': '3',
          '4': '4',
          '5': '5',
          '6': '6',
          '7': '7',
          '8': '8'
        },
        default: '3'
      },
      field: { name: 'Позиція рядка на головній', description: '3 — третій рядок, після двох перших' }
    });
    Lampa.SettingsApi.addParam({
      component: COMPONENT,
      param: { name: 'uk_iptv_debug', type: 'trigger', default: false },
      field: { name: 'Debug у UK Diag' }
    });
  }

  function addMenu() {
    try {
      if (Lampa.Menu && Lampa.Menu.addButton) {
        Lampa.Menu.addButton(
          '<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M4 5h16v12H4zM8 21h8" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
          'UK IPTV',
          function () { try { openIptv(); } catch (e) { log('open fail ' + e.message); } }
        );
      }
    } catch (e) { log('menu fail ' + e.message); }
  }

  try {
    var plugins = Lampa.Storage.get('plugins', '[]');
    if (typeof plugins === 'string') plugins = JSON.parse(plugins);
    var before = plugins.length;
    plugins = plugins.filter(function (pl) {
      var u = String((pl && (pl.url || pl.link)) || '');
      var n = String((pl && pl.name) || '');
      return !(/iptv/i.test(u) && /cub/i.test(u)) && !(/^iptv$/i.test(n) && /cub/i.test(u));
    });
    if (plugins.length !== before) {
      Lampa.Storage.set('plugins', JSON.stringify(plugins));
      log('removed cub iptv plugins: ' + (before - plugins.length));
    }
  } catch (e) {}

  function start() {
    try { Lampa.Component.add(COMPONENT, Component); } catch (e2) { log('component fail ' + e2.message); }
    addSettings();
    migratePlaylists();
    try {
      var mode = Lampa.Storage.get('uk_iptv_player', 'auto');
      if (['auto', 'lampa', 'custom'].indexOf(String(mode)) < 0) Lampa.Storage.set('uk_iptv_player', 'auto');
    } catch (e) {}
    try {
      var pos = String(Lampa.Storage.get('uk_iptv_home_pos', '3'));
      if (['1', '2', '3', '4', '5', '6', '7', '8'].indexOf(pos) < 0) Lampa.Storage.set('uk_iptv_home_pos', '3');
    } catch (ePos) {}
    addHomeStyles();
    bindHomeKeys();
    registerHomeRow();
    loadPlaylists(false, function () {});
    [800, 1800, 3200, 5000, 7500].forEach(function (delay) {
      setTimeout(function () {
        try {
          var active = Lampa.Activity.active();
          var hasRow = Array.prototype.some.call(document.querySelectorAll('.items-line__title'), function (node) {
            return String(node.textContent || '').indexOf('UK IPTV') >= 0;
          });
          if (!homeRowEnabled()) return;
          if (active && active.component === 'main' && !hasRow) injectFallbackRow();
          else if (hasRow) placeHomeRow();
        } catch (eInject) {}
      }, delay);
    });
    try {
      if (Lampa.Settings && Lampa.Settings.listener) {
        Lampa.Settings.listener.follow('close', function () {
          try {
            if (!homeRowEnabled()) removeHomeRow();
            else {
              registerHomeRow();
              setTimeout(function () {
                var hasRow = Array.prototype.some.call(document.querySelectorAll('.items-line__title'), function (node) {
                  return String(node.textContent || '').indexOf('UK IPTV') >= 0;
                });
                if (homeRowEnabled() && !hasRow) injectFallbackRow();
                else placeHomeRow();
              }, 500);
            }
          } catch (eClose) {}
        });
      }
    } catch (eSet) {}
    addMenu();
    log('started ' + VERSION);
  }

  if (window.appready) start();
  else if (Lampa.Listener) Lampa.Listener.follow('app', function (e) { if (e.type === 'ready') start(); });
  else start();

  window.UkIptv = {
    version: VERSION,
    open: openIptv,
    parse: parseM3u,
    state: state
  };
})();
}
