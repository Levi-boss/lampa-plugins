/**
 * Lampac auto source selection.
 *
 * Ported from lampac-nextgen/lampac Online/plugin.js (served as /online.js),
 * commit fcdc5a7094b4b249be8ca796e764a99d2dbc9b54, AGPL-3.0.
 *
 * UNVERIFIED against the owner's live Lampac server. Request format follows
 * plugin.js requestParams() + account() and docs.lampac.dev/api/online.
 * A bare /lite/{provider} call without uid/token often returns "disable".
 */
(function (w) {
  'use strict';

  var UK_FIRST = ['kinoukr', 'collaps', 'collaps-dash'];
  var ANIME_FIRST = ['aniliberty', 'ailiberty', 'anilibria', 'animego', 'animevost', 'animebesst', 'animedia', 'anidub', 'kodik', 'animelib'];
  var REST = ['filmix', 'filmixtv', 'fxapi', 'kinopub', 'alloha', 'rezka', 'remux', 'lift', 'kinobase', 'aladin', 'hdvb', 'rutubemovie', 'rudub', 'pizdatoehd', 'kinoteatrkg', 'lordfilm', 'vkmovie', 'kinotochka', 'veoveo', 'ninepeso', 'pidtor'];

  function baseUrl() {
    return String(w.KidsConfig.get('uk_lampac_url') || '').replace(/\s+/g, '').replace(/\/$/, '');
  }

  function unicId() {
    var id = w.KidsStorage.get('lampac_unic_id', '');
    if (!id) {
      id = w.KidsStorage.uid(8);
      w.KidsStorage.set('lampac_unic_id', id);
    }
    return id;
  }

  function addParam(url, pair) {
    return url + (url.indexOf('?') >= 0 ? '&' : '?') + pair;
  }

  /* Mirrors online.js account(): account_email, uid, token, nws_id */
  function account(url) {
    url = String(url || '');
    var email = String(w.KidsConfig.get('uk_account_email') || '');
    if (email && url.indexOf('account_email=') === -1) {
      url = addParam(url, 'account_email=' + encodeURIComponent(email));
    }
    if (url.indexOf('uid=') === -1) {
      url = addParam(url, 'uid=' + encodeURIComponent(unicId()));
    }
    var token = String(w.KidsConfig.get('uk_lampac_token') || '');
    if (token && url.indexOf('token=') === -1) {
      url = addParam(url, 'token=' + encodeURIComponent(token));
    }
    return url;
  }

  /* Mirrors online.js requestParams() */
  function requestParams(url, movie, extra) {
    extra = extra || {};
    var q = [];
    q.push('id=' + encodeURIComponent(movie.id));
    if (movie.imdb_id) q.push('imdb_id=' + encodeURIComponent(movie.imdb_id));
    if (movie.kinopoisk_id) q.push('kinopoisk_id=' + encodeURIComponent(movie.kinopoisk_id));
    q.push('tmdb_id=' + encodeURIComponent(movie.tmdb_id || movie.id));
    if (movie.anime) q.push('anime=1');
    q.push('title=' + encodeURIComponent(movie.title || ''));
    q.push('original_title=' + encodeURIComponent(movie.original_title || movie.title || ''));
    q.push('serial=' + (movie.media === 'tv' ? 1 : 0));
    q.push('original_language=' + encodeURIComponent(movie.original_language || ''));
    q.push('year=' + encodeURIComponent(movie.year || '0000'));
    q.push('source=tmdb');
    q.push('clarification=0');
    q.push('similar=false');
    q.push('rchtype=');
    if (extra.s) q.push('s=' + encodeURIComponent(extra.s));
    if (extra.e) q.push('e=' + encodeURIComponent(extra.e));
    return url + (url.indexOf('?') >= 0 ? '&' : '?') + q.join('&');
  }

  function xhr(url, timeout, asText, done) {
    var req = new XMLHttpRequest();
    req.open('GET', account(url), true);
    req.timeout = timeout || 15000;
    req.onload = function () { done(null, req.status, asText ? req.responseText : req.responseText); };
    req.onerror = function () { done(new Error('network')); };
    req.ontimeout = function () { done(new Error('timeout')); };
    req.send();
  }

  function parseJsonSafe(text) {
    try { return JSON.parse(text); } catch (e) { return null; }
  }

  function isDisable(text) {
    var t = String(text || '').trim().toLowerCase();
    return !t || t === 'disable' || t.indexOf('disable') === 0;
  }

  function parseLiteHtml(html) {
    var doc = new DOMParser().parseFromString(html, 'text/html');
    var items = [];
    var nodes = doc.querySelectorAll('.videos__item');
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      var raw = node.getAttribute('data-json');
      if (!raw) continue;
      try {
        var data = JSON.parse(raw);
        var season = node.getAttribute('s');
        var episode = node.getAttribute('e');
        if (episode) data.episode = parseInt(episode, 10);
        if (season) data.season = parseInt(season, 10);
        data.text = node.textContent;
        data.active = node.classList.contains('active');
        items.push(data);
      } catch (e) {}
    }
    var buttons = [];
    var bnodes = doc.querySelectorAll('.videos__button');
    for (var j = 0; j < bnodes.length; j++) {
      var b = bnodes[j];
      var braw = b.getAttribute('data-json');
      var bd = {};
      if (braw) { try { bd = JSON.parse(braw); } catch (e2) {} }
      bd.text = b.textContent;
      bd.active = b.classList.contains('active');
      buttons.push(bd);
    }
    return { items: items, buttons: buttons };
  }

  function ukVoice(buttons) {
    var i, t;
    for (i = 0; i < buttons.length; i++) {
      t = String(buttons[i].text || '').toLowerCase();
      if (t.indexOf('укр') !== -1 || t.indexOf('ukr') !== -1) return buttons[i];
    }
    for (i = 0; i < buttons.length; i++) {
      if (buttons[i].active) return buttons[i];
    }
    return buttons[0] || null;
  }

  function pickQuality(data) {
    if (!data) return '';
    var url = data.url || '';
    if (data.quality && typeof data.quality === 'object') {
      var prefer = ['720p', '720', '480p', '480', '1080p', '1080', '360p', '360'];
      var keys = Object.keys(data.quality);
      var k, p;
      for (p = 0; p < prefer.length; p++) {
        for (k = 0; k < keys.length; k++) {
          if (String(keys[k]).indexOf(prefer[p].replace('p', '')) !== -1) {
            url = data.quality[keys[k]];
            break;
          }
        }
        if (url && url !== data.url) break;
      }
      if ((!url || url === data.url) && keys.length) url = data.quality[keys[0]];
    }
    if (typeof url === 'string' && url.indexOf(' or ') !== -1) url = url.split(' or ')[0];
    return url;
  }

  function probeStream(url, done) {
    if (!url) { done(false); return; }
    var finished = false;
    function end(ok) {
      if (finished) return;
      finished = true;
      done(ok);
    }
    try {
      var xhrp = new XMLHttpRequest();
      xhrp.open('GET', url, true);
      xhrp.timeout = 8000;
      try { xhrp.setRequestHeader('Range', 'bytes=0-2047'); } catch (e) {}
      xhrp.onload = function () {
        var ok = xhrp.status >= 200 && xhrp.status < 400;
        var body = String(xhrp.responseText || '');
        if (url.indexOf('.m3u8') !== -1 || body.indexOf('#EXTM3U') !== -1) ok = ok && (body.indexOf('#EXT') !== -1 || xhrp.status === 200);
        end(ok);
      };
      xhrp.onerror = function () {
        // CORS may block XHR even when <video> can play. Treat as unknown-ok and let player fail over.
        end(true);
      };
      xhrp.ontimeout = function () { end(false); };
      xhrp.send();
    } catch (e) {
      end(true);
    }
  }

  function resolvePlayable(file, movie, hops, done) {
    hops = hops || 0;
    if (!file || hops > 6) { done(null); return; }
    if (file.method === 'play' && file.url) {
      var direct = pickQuality(file);
      probeStream(direct, function (ok) { done(ok ? { url: direct, file: file } : null); });
      return;
    }
    if (!file.url) { done(null); return; }
    xhr(file.url, 20000, true, function (err, status, text) {
      if (err || isDisable(text)) { done(null); return; }
      var json = parseJsonSafe(text);
      if (json && json.url) {
        var u = pickQuality(json);
        probeStream(u, function (ok) { done(ok ? { url: u, file: json } : null); });
        return;
      }
      var parsed = parseLiteHtml(text);
      var playable = parsed.items.filter(function (v) { return v.method === 'play' || v.method === 'call'; });
      if (playable.length) {
        resolvePlayable(playable[0], movie, hops + 1, done);
        return;
      }
      if (parsed.items.length) {
        resolvePlayable(parsed.items[0], movie, hops + 1, done);
        return;
      }
      done(null);
    });
  }

  function followToEpisode(parsed, movie, progress, done) {
    var items = parsed.items || [];
    var buttons = parsed.buttons || [];
    if (buttons.length) {
      var voice = ukVoice(buttons);
      if (voice && voice.url && !voice.active) {
        xhr(voice.url, 20000, true, function (err, st, text) {
          if (err || isDisable(text)) { done(null); return; }
          followToEpisode(parseLiteHtml(text), movie, progress, done);
        });
        return;
      }
    }
    var playable = items.filter(function (v) { return v.method === 'play' || v.method === 'call'; });
    if (playable.length) {
      var wantS = (progress && progress.season) || 1;
      var wantE = (progress && progress.episode) || 1;
      var chosen = playable[0];
      var i;
      if (movie.media === 'tv') {
        for (i = 0; i < playable.length; i++) {
          if (Number(playable[i].season) === Number(wantS) && Number(playable[i].episode) === Number(wantE)) {
            chosen = playable[i];
            break;
          }
        }
      }
      resolvePlayable(chosen, movie, 0, function (res) {
        if (!res) { done(null); return; }
        res.season = chosen.season || wantS;
        res.episode = chosen.episode || wantE;
        res.playlist = playable;
        done(res);
      });
      return;
    }
    if (items.length) {
      var seasonIdx = 0;
      if (progress && progress.season) {
        for (var s = 0; s < items.length; s++) {
          if (Number(items[s].season) === Number(progress.season) || String(items[s].text).indexOf(String(progress.season)) !== -1) {
            seasonIdx = s;
            break;
          }
        }
      }
      var next = items[seasonIdx];
      if (next && next.url) {
        xhr(next.url, 20000, true, function (err, st, text) {
          if (err || isDisable(text)) { done(null); return; }
          followToEpisode(parseLiteHtml(text), movie, progress, done);
        });
        return;
      }
    }
    done(null);
  }

  function tryProvider(name, movie, progress, done) {
    var url = requestParams(baseUrl() + '/lite/' + encodeURIComponent(name), movie, progress && movie.media === 'tv' ? { s: progress.season, e: progress.episode } : {});
    xhr(url, 20000, true, function (err, status, text) {
      if (err || isDisable(text)) {
        w.KidsDiag.log('lampac', name + ' empty');
        done(null);
        return;
      }
      var json = parseJsonSafe(text);
      if (json && json.rch) { done(null); return; }
      if (json && json.url) {
        var u = pickQuality(json);
        probeStream(u, function (ok) {
          done(ok ? { url: u, provider: name, file: json } : null);
        });
        return;
      }
      followToEpisode(parseLiteHtml(text), movie, progress, function (res) {
        if (res) res.provider = name;
        done(res);
      });
    });
  }

  function orderProviders(available, movie) {
    var set = {};
    (available || []).forEach(function (n) { set[String(n).toLowerCase()] = true; });
    var pref = [];
    function pushList(list) {
      list.forEach(function (n) {
        if ((!available || !available.length || set[n]) && pref.indexOf(n) === -1) pref.push(n);
      });
    }
    pushList(UK_FIRST);
    if (movie.anime || movie.original_language === 'ja') pushList(ANIME_FIRST);
    pushList(REST);
    (available || []).forEach(function (n) {
      n = String(n).toLowerCase();
      if (pref.indexOf(n) === -1) pref.push(n);
    });
    var last = w.KidsStorage.get('last_balanser_' + movie.id, '');
    if (last && pref.indexOf(last) > 0) {
      pref.splice(pref.indexOf(last), 1);
      pref.unshift(last);
    }
    return pref;
  }

  function fetchWithSearch(done) {
    var url = baseUrl() + '/lite/withsearch';
    xhr(url, 10000, true, function (err, status, text) {
      if (err) { done([]); return; }
      var json = parseJsonSafe(text);
      done(Array.isArray(json) ? json : []);
    });
  }

  /**
   * Sequential autoPick for kids: last successful balancer, then UA, then anime, then rest.
   * Differs from adult online.js habitPick — kids have no balancer UI.
   */
  function resolve(movie, progress, done) {
    if (!baseUrl()) { done(new Error('no lampac url')); return; }
    fetchWithSearch(function (list) {
      var order = orderProviders(list, movie);
      var i = 0;
      function next() {
        if (i >= order.length) { done(new Error('no source')); return; }
        var name = order[i++];
        tryProvider(name, movie, progress, function (res) {
          if (res && res.url) {
            w.KidsStorage.set('last_balanser_' + movie.id, name);
            w.KidsDiag.log('lampac', 'play ' + name);
            done(null, res);
          } else next();
        });
      }
      next();
    });
  }

  w.KidsLampac = {
    resolve: resolve,
    requestParams: requestParams,
    account: account,
    orderProviders: orderProviders,
    parseLiteHtml: parseLiteHtml
  };
})(window);
