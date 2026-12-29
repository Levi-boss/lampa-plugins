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
