/* TMDB catalog for kids: Animation (16), family, anime. Adult titles filtered out. */
(function (w) {
  'use strict';

  var CACHE_KEY = 'tmdb_cache_v1';
  var TTL = 6 * 60 * 60 * 1000;

  function cacheLoad() {
    return w.KidsStorage.get(CACHE_KEY, {}) || {};
  }

  function cacheSave(cache) {
    var keys = Object.keys(cache);
    if (keys.length > 80) {
      keys.sort(function (a, b) { return (cache[a].ts || 0) - (cache[b].ts || 0); });
      for (var i = 0; i < keys.length - 80; i++) delete cache[keys[i]];
    }
    w.KidsStorage.set(CACHE_KEY, cache);
  }

  function key() {
    var k = String(w.KidsConfig.get('uk_tmdb_key') || '').trim();
    // Same public client key Lampa ships in src/core/tmdb/tmdb.js — owner can override.
    if (!k) k = '4ef0d7355d9ffb5151e987764708ce96';
    return k;
  }

  function lang() {
    return String(w.KidsConfig.get('uk_tmdb_lang') || 'uk-UA');
  }

  function apiBase() {
    var proxy = String(w.KidsConfig.get('uk_tmdb_proxy') || '').replace(/\/$/, '');
    if (proxy) return proxy + '/3';
    return 'https://api.themoviedb.org/3';
  }

  function imgBase() {
    var proxy = String(w.KidsConfig.get('uk_tmdb_proxy') || '').replace(/\/$/, '');
    var size = String(w.KidsConfig.get('uk_poster_size') || 'w185');
    if (proxy) return proxy + '/t/p/' + size;
    return 'https://image.tmdb.org/t/p/' + size;
  }

  function posterUrl(path) {
    if (!path) return '';
    return imgBase() + path;
  }

  function getJson(url, done) {
    var cache = cacheLoad();
    var hit = cache[url];
    if (hit && Date.now() - hit.ts < TTL) { done(null, hit.data); return; }
    var xhr = new XMLHttpRequest();
    xhr.open('GET', url, true);
    xhr.timeout = 12000;
    xhr.onload = function () {
      if (xhr.status < 200 || xhr.status >= 300) { done(new Error('tmdb ' + xhr.status)); return; }
      try {
        var data = JSON.parse(xhr.responseText);
        cache[url] = { ts: Date.now(), data: data };
        cacheSave(cache);
        done(null, data);
      } catch (e) { done(e); }
    };
    xhr.onerror = function () { done(new Error('tmdb network')); };
    xhr.ontimeout = function () { done(new Error('tmdb timeout')); };
    xhr.send();
  }

  function safeItem(item, media) {
    if (!item || item.adult) return null;
    var title = item.title || item.name || '';
    if (!title) return null;
    return {
      id: item.id,
      media: media,
      title: title,
      original_title: item.original_title || item.original_name || title,
      original_language: item.original_language || '',
      year: String(item.release_date || item.first_air_date || '').slice(0, 4),
      poster: posterUrl(item.poster_path),
      genre_ids: item.genre_ids || [],
      vote: item.vote_average || 0
    };
  }

  function discover(path, extra, media, done) {
    var q = [
      'api_key=' + encodeURIComponent(key()),
      'language=' + encodeURIComponent(lang()),
      'include_adult=false',
      'sort_by=popularity.desc',
      'page=1'
    ];
    Object.keys(extra || {}).forEach(function (k) {
      q.push(encodeURIComponent(k) + '=' + encodeURIComponent(extra[k]));
    });
    getJson(apiBase() + path + '?' + q.join('&'), function (err, data) {
      if (err) { done(err, []); return; }
      var out = [];
      (data.results || []).forEach(function (item) {
        var s = safeItem(item, media);
        if (s) out.push(s);
      });
      done(null, out);
    });
  }

  function details(item, done) {
    var path = (item.media === 'tv' ? '/tv/' : '/movie/') + item.id;
    var url = apiBase() + path + '?api_key=' + encodeURIComponent(key()) +
      '&language=' + encodeURIComponent(lang()) + '&append_to_response=external_ids,keywords';
    getJson(url, function (err, data) {
      if (err) { done(err, item); return; }
      var ext = data.external_ids || {};
      item.imdb_id = data.imdb_id || ext.imdb_id || '';
      item.tmdb_id = item.id;
      item.kinopoisk_id = '';
      item.overview = data.overview || '';
      item.runtime = data.runtime || 0;
      item.seasons = data.number_of_seasons || 0;
      item.episodes = data.number_of_episodes || 0;
      var kws = (data.keywords && (data.keywords.keywords || data.keywords.results)) || [];
      item.anime = item.original_language === 'ja' || kws.some(function (k) {
        return String(k.name || '').toLowerCase() === 'anime';
      });
      if (data.adult) { done(new Error('adult'), item); return; }
      done(null, item);
    });
  }

  function loadHome(done) {
    var max = Number(w.KidsConfig.get('uk_max_rows') || 24);
    var rows = { cartoons: [], family: [], anime: [] };
    var left = 3;
    function finish() {
      left--;
      if (left > 0) return;
      rows.cartoons = rows.cartoons.slice(0, max);
      rows.family = rows.family.slice(0, max);
      rows.anime = rows.anime.slice(0, max);
      done(rows);
    }
    discover('/discover/movie', { with_genres: '16', certification_country: 'US', 'certification.lte': 'PG-13' }, 'movie', function (e, list) {
      rows.cartoons = list || [];
      finish();
    });
    discover('/discover/movie', { with_genres: '10751', certification_country: 'US', 'certification.lte': 'PG' }, 'movie', function (e, list) {
      rows.family = list || [];
      finish();
    });
    discover('/discover/tv', { with_genres: '16', with_original_language: 'ja' }, 'tv', function (e, list) {
      rows.anime = list || [];
      finish();
    });
  }

  w.KidsTmdb = { loadHome: loadHome, details: details, posterUrl: posterUrl };
})(window);
