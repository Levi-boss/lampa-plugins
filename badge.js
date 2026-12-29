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
      var cacheKey = method + ':' + id;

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
