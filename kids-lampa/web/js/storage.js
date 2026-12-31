/* Kids Storage — localStorage wrapper, same idea as Lampa.Storage without CUB sync. */
(function (w) {
  'use strict';

  var PREFIX = 'kids_';

  function get(key, fallback) {
    try {
      var raw = w.localStorage.getItem(PREFIX + key);
      if (raw === null || raw === undefined) return fallback;
      try { return JSON.parse(raw); } catch (e) { return raw; }
    } catch (e) {
      return fallback;
    }
  }

  function set(key, value) {
    try {
      w.localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch (e) { /* quota: ignore */ }
  }

  function uid(len) {
    var s = '';
    var chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    for (var i = 0; i < (len || 8); i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
    return s;
  }

  w.KidsStorage = { get: get, set: set, uid: uid };
})(window);
