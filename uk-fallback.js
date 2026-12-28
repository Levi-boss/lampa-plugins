(function () {
  'use strict';

  if (window.plugin_uk_fallback_overview_ready) return;
  window.plugin_uk_fallback_overview_ready = true;

  var CACHE = {};

  function cleanText(val) {
    if (!val) return '';
    return String(val).replace(/^\s+|\s+$/g, '');
  }

  function isUkSelected() {
    var tmdbLang = String(Lampa.Storage.field('tmdb_lang') || Lampa.Storage.get('tmdb_lang', '') || '').toLowerCase();
    var uiLang = String(Lampa.Storage.field('language') || Lampa.Storage.get('language', '') || '').toLowerCase();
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
    var path = method + '/' + id + '/translations';
    var url = Lampa.TMDB.api(path);
    var key = (typeof Lampa.TMDB.key === 'function') ? Lampa.TMDB.key() : '';
    if (key && url.indexOf('api_key=') === -1) {
      url += (url.indexOf('?') === -1 ? '?' : '&') + 'api_key=' + encodeURIComponent(key);
    }
    return url;
  }

  function getCountryCodes(movie) {
    var codes = [];
    var i;
    if (movie.origin_country && movie.origin_country.length) {
      for (i = 0; i < movie.origin_country.length; i++) {
        codes.push(String(movie.origin_country[i]).toUpperCase());
      }
    }
    if (movie.production_countries && movie.production_countries.length) {
      for (i = 0; i < movie.production_countries.length; i++) {
        if (movie.production_countries[i] && movie.production_countries[i].iso_3166_1) {
          codes.push(String(movie.production_countries[i].iso_3166_1).toUpperCase());
        }
      }
    }
    return codes;
  }

  function findOverview(list, lang, preferredCountries) {
    if (!list || !list.length || !lang) return '';
    lang = String(lang).toLowerCase();

    var fallback = '';
    var i, item, code, country, ov;

    for (i = 0; i < list.length; i++) {
      item = list[i];
      if (!item || !item.data) continue;

      code = String(item.iso_639_1 || '').toLowerCase();
      if (code !== lang) continue;

      ov = cleanText(item.data.overview);
      if (!ov) continue;

      country = String(item.iso_3166_1 || '').toUpperCase();
      if (preferredCountries && preferredCountries.indexOf(country) !== -1) {
        return ov;
      }
      if (!fallback) fallback = ov;
    }

    return fallback;
  }

  function pickBestOverview(translations, movie) {
    var countries = getCountryCodes(movie);
    var origLang = String(movie.original_language || '').toLowerCase();

    // 1. Українська
    var text = findOverview(translations, 'uk', ['UA']);
    if (text) return { text: text, lang: 'uk' };

    // 2. Мова оригіналу (якщо не uk і не en)
    if (origLang && origLang !== 'uk' && origLang !== 'en') {
      text = findOverview(translations, origLang, countries);
      if (text) return { text: text, lang: origLang };
    }

    // 3. Англійська
    text = findOverview(translations, 'en', ['US', 'GB']);
    if (text) return { text: text, lang: 'en' };

    return null;
  }

  function applyOverview(render, movie, text) {
    movie.overview = text;
    if (!render || !render.find) return;

    var selectors = [
      '.full-descr__text',
      '.full-start-new__descr',
      '.full-start__descr'
    ];
    var i, el;
    for (i = 0; i < selectors.length; i++) {
      el = render.find(selectors[i]);
      if (el && el.length) el.text(text);
    }
  }

  function handleFullCard(e) {
    try {
      if (!e || e.type !== 'complite') return;
      if (!isUkSelected()) return;

      var movie = e.data && e.data.movie;
      if (!movie) return;

      var id = getTmdbId(e, movie);
      if (!id) return;

      var method = getMethod(e, movie);
      var render = e.object && e.object.activity ? e.object.activity.render() : null;
      var cacheKey = method + ':' + id;

      if (CACHE[cacheKey]) {
        applyOverview(render, movie, CACHE[cacheKey].text);
        return;
      }

      var network = new Lampa.Reguest();
      network.timeout(10000);
      network.silent(
        buildTranslationsUrl(method, id),
        function (res) {
          try {
            if (typeof res === 'string') {
              res = JSON.parse(res);
            }
            if (!res || !res.translations || !res.translations.length) return;

            var picked = pickBestOverview(res.translations, movie);
            if (!picked || !picked.text) return;

            CACHE[cacheKey] = picked;
            applyOverview(render, movie, picked.text);
          } catch (err) {
          }
        },
        function () {
        }
      );
    } catch (err) {
    }
  }

  function start() {
    if (!window.Lampa || !Lampa.Listener || !Lampa.TMDB || !Lampa.Reguest) return;
    Lampa.Listener.follow('full', handleFullCard);
  }

  if (window.appready) {
    start();
  } else {
    Lampa.Listener.follow('app', function (e) {
      if (e && e.type === 'ready') start();
    });
  }
})();
