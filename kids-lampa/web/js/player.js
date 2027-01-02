/* Kids player: inner HTML5, optional Android bridge to Just Player / MPV. Resume + next episode. */
(function (w) {
  'use strict';

  var video = null;
  var current = null;
  var saveTimer = null;

  function progressKey(movie, season, episode) {
    return 'progress_' + movie.media + '_' + movie.id + '_' + (season || 0) + '_' + (episode || 0);
  }

  function historyList() {
    var list = w.KidsStorage.get('history', []);
    return Array.isArray(list) ? list : [];
  }

  function pushHistory(movie) {
    var list = historyList().filter(function (x) { return !(x.id === movie.id && x.media === movie.media); });
    list.unshift({
      id: movie.id,
      media: movie.media,
      title: movie.title,
      poster: movie.poster,
      original_title: movie.original_title,
      original_language: movie.original_language,
      year: movie.year,
      anime: !!movie.anime,
      ts: Date.now()
    });
    w.KidsStorage.set('history', list.slice(0, 24));
  }

  function saveProgress() {
    if (!current || !video) return;
    var t = video.currentTime || 0;
    var d = video.duration || 0;
    w.KidsStorage.set(progressKey(current.movie, current.season, current.episode), {
      time: t,
      duration: d,
      season: current.season,
      episode: current.episode,
      ts: Date.now()
    });
    w.KidsStorage.set('resume_' + current.movie.media + '_' + current.movie.id, {
      season: current.season,
      episode: current.episode,
      time: t
    });
  }

  function loadProgress(movie, season, episode) {
    return w.KidsStorage.get(progressKey(movie, season, episode), null);
  }

  function resumeInfo(movie) {
    return w.KidsStorage.get('resume_' + movie.media + '_' + movie.id, null);
  }

  function stop() {
    if (saveTimer) { clearInterval(saveTimer); saveTimer = null; }
    saveProgress();
    if (video) {
      try { video.pause(); } catch (e) {}
      video.removeAttribute('src');
      try { video.load(); } catch (e2) {}
    }
    current = null;
  }

  function playInner(url, startAt) {
    video.src = url;
    video.onloadedmetadata = function () {
      if (startAt && startAt > 5 && startAt < (video.duration || 1e9) - 8) {
        try { video.currentTime = startAt; } catch (e) {}
      }
      var p = video.play();
      if (p && p.catch) p.catch(function () {});
    };
    video.onerror = function () {
      w.KidsDiag.log('player', 'inner error');
      if (current && current.onFail) current.onFail();
    };
    video.onended = function () {
      saveProgress();
      if (current && current.onEnded) current.onEnded();
    };
  }

  function play(opts) {
    current = opts;
    pushHistory(opts.movie);
    var mode = String(w.KidsConfig.get('uk_player') || 'inner');
    var startAt = opts.startAt || 0;
    if ((mode === 'external' || mode === 'auto') && w.KidsBridge && w.KidsBridge.play) {
      try {
        w.KidsBridge.play(opts.url, opts.movie.title || '', Math.floor(startAt * 1000));
        return;
      } catch (e) {
        w.KidsDiag.log('player', 'bridge failed');
      }
    }
    playInner(opts.url, startAt);
    if (saveTimer) clearInterval(saveTimer);
    saveTimer = setInterval(saveProgress, 5000);
  }

  function bind(el) {
    video = el;
  }

  w.KidsPlayer = {
    bind: bind,
    play: play,
    stop: stop,
    historyList: historyList,
    resumeInfo: resumeInfo,
    loadProgress: loadProgress,
    saveProgress: saveProgress
  };
})(window);
