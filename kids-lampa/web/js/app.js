/* Kids Lampa bootstrap: remote settings, catalog, two-tap play, silent fallback. */
(function (w) {
  'use strict';

  var catalog = { cartoons: [], family: [], anime: [] };

  function pinOk(entered) {
    var pin = String(w.KidsConfig.get('uk_kids_pin') || '0000');
    return String(entered) === pin;
  }

  function startPlay(item) {
    w.KidsUi.showPlayer();
    w.KidsUi.showWait(true);
    w.KidsTmdb.details(item, function (err, movie) {
      if (err && err.message === 'adult') {
        w.KidsUi.showWait(false);
        w.KidsUi.hidePlayer();
        return;
      }
      movie = movie || item;
      var resume = w.KidsPlayer.resumeInfo(movie) || {};
      var progress = movie.media === 'tv' ? { season: resume.season || 1, episode: resume.episode || 1 } : null;
      tryResolve(movie, progress, resume.time || 0, 0);
    });
  }

  function tryResolve(movie, progress, startAt, attempt) {
    w.KidsLampac.resolve(movie, progress, function (err, res) {
      if (err || !res || !res.url) {
        w.KidsDiag.log('play', 'no source for ' + movie.id);
        w.KidsDiag.send();
        w.KidsUi.showWait(false);
        w.KidsUi.hidePlayer();
        w.KidsUi.showCard(movie);
        return;
      }
      var saved = w.KidsPlayer.loadProgress(movie, res.season, res.episode);
      var t = startAt;
      if (saved && saved.time) t = saved.time;
      w.KidsUi.showWait(false);
      w.KidsPlayer.play({
        movie: movie,
        url: res.url,
        season: res.season,
        episode: res.episode,
        startAt: t,
        onFail: function () {
          if (attempt < 4) {
            w.KidsStorage.set('last_balanser_' + movie.id, '');
            tryResolve(movie, progress, t, attempt + 1);
          } else {
            w.KidsUi.hidePlayer();
            w.KidsUi.showCard(movie);
          }
        },
        onEnded: function () {
          if (movie.media === 'tv' && res.playlist && res.playlist.length) {
            var nextEp = (res.episode || 1) + 1;
            var nextSeason = res.season || 1;
            var found = res.playlist.some(function (p) {
              return Number(p.season) === Number(nextSeason) && Number(p.episode) === Number(nextEp);
            });
            if (!found) {
              nextSeason += 1;
              nextEp = 1;
            }
            w.KidsStorage.set('resume_' + movie.media + '_' + movie.id, { season: nextSeason, episode: nextEp, time: 0 });
            tryResolve(movie, { season: nextSeason, episode: nextEp }, 0, 0);
          } else {
            w.KidsPlayer.stop();
            w.KidsUi.hidePlayer();
            refreshHome();
          }
        }
      });
    });
  }

  function onPoster(item) {
    var open = w.KidsUi.currentItem();
    if (open && open.id === item.id && open.media === item.media) {
      startPlay(item);
      return;
    }
    w.KidsUi.showCard(item);
  }

  function refreshHome() {
    w.KidsUi.renderHome(catalog, onPoster);
  }

  function bindUi() {
    document.getElementById('card-back').addEventListener('click', function () {
      w.KidsUi.hideCard();
    });
    document.getElementById('card-poster').addEventListener('click', function () {
      var item = w.KidsUi.currentItem();
      if (item) startPlay(item);
    });
    document.getElementById('player-back').addEventListener('click', function () {
      w.KidsPlayer.stop();
      w.KidsUi.hidePlayer();
      refreshHome();
    });
    document.getElementById('pin-cancel').addEventListener('click', function () {
      w.KidsUi.hidePin();
    });
    document.getElementById('adult-close').addEventListener('click', function () {
      w.KidsUi.hideAdult();
    });
    document.getElementById('adult-reload').addEventListener('click', function () {
      w.KidsConfig.loadRemote(function () {
        w.KidsTmdb.loadHome(function (rows) {
          catalog = rows;
          refreshHome();
        });
      });
    });
    document.getElementById('adult-log').addEventListener('click', function () {
      w.KidsDiag.send();
    });
    document.getElementById('adult-unlock').addEventListener('click', function () {
      if (w.KidsBridge && w.KidsBridge.unlock) {
        try { w.KidsBridge.unlock(); } catch (e) {}
      }
      w.KidsUi.hideAdult();
    });
    w.KidsUi.buildPad(function (d) {
      var buf = w.KidsUi.pinBuf();
      if (d === 'back') buf = buf.slice(0, -1);
      else if (buf.length < 8) buf += d;
      w.KidsUi.setPinBuf(buf);
    }, function () {
      if (pinOk(w.KidsUi.pinBuf())) {
        w.KidsUi.hidePin();
        w.KidsUi.showAdult();
      } else {
        w.KidsUi.setPinBuf('');
      }
    });
    w.KidsUi.bindLongPress(function () { w.KidsUi.showPin(); });
  }

  function boot() {
    w.KidsUi.init();
    w.KidsPlayer.bind(document.getElementById('video'));
    bindUi();
    w.KidsConfig.loadLocal();
    w.KidsUi.setStatus('Завантаження…');
    w.KidsConfig.loadFile(function () {
      w.KidsConfig.loadRemote(function (n) {
        w.KidsDiag.log('boot', 'remote settings ' + n);
        w.KidsTmdb.loadHome(function (rows) {
          catalog = rows;
          refreshHome();
          w.KidsUi.setStatus('');
        });
      });
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(window);
