/* Kids UI: poster rows, two-tap card, PIN pad. No search, no menus. */
(function (w) {
  'use strict';

  var homeEl, cardEl, statusEl;
  var currentItem = null;
  var pinBuf = '';
  var longTimer = null;

  function $(id) { return document.getElementById(id); }

  function setStatus(text) {
    if (statusEl) statusEl.textContent = text || '';
  }

  function posterButton(item, onTap) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'poster';
    var img = document.createElement('img');
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    img.src = item.poster || '';
    var cap = document.createElement('span');
    cap.textContent = item.title || '';
    btn.appendChild(img);
    btn.appendChild(cap);
    btn.addEventListener('click', function () { onTap(item); });
    return btn;
  }

  function renderRow(title, items, onTap) {
    if (!items || !items.length) return null;
    var row = document.createElement('section');
    row.className = 'row';
    var h = document.createElement('h2');
    h.className = 'row-title';
    h.textContent = title;
    var grid = document.createElement('div');
    grid.className = 'grid';
    items.forEach(function (item) { grid.appendChild(posterButton(item, onTap)); });
    row.appendChild(h);
    row.appendChild(grid);
    return row;
  }

  function renderHome(rows, onTap) {
    homeEl.innerHTML = '';
    var recent = w.KidsPlayer.historyList();
    var r1 = renderRow('Дивився недавно', recent, onTap);
    if (r1) homeEl.appendChild(r1);
    var r2 = renderRow('Мультфільми', rows.cartoons, onTap);
    if (r2) homeEl.appendChild(r2);
    var r3 = renderRow('Сімейні', rows.family, onTap);
    if (r3) homeEl.appendChild(r3);
    var r4 = renderRow('Аніме', rows.anime, onTap);
    if (r4) homeEl.appendChild(r4);
    if (!homeEl.childNodes.length) {
      var empty = document.createElement('div');
      empty.className = 'empty';
      empty.textContent = 'Поки немає мультиків. Перевір інтернет.';
      homeEl.appendChild(empty);
    }
  }

  function showCard(item) {
    currentItem = item;
    $('card-poster').src = item.poster || '';
    $('card-title').textContent = item.title || '';
    cardEl.classList.remove('hidden');
    cardEl.setAttribute('aria-hidden', 'false');
  }

  function hideCard() {
    currentItem = null;
    cardEl.classList.add('hidden');
    cardEl.setAttribute('aria-hidden', 'true');
  }

  function showPlayer() {
    $('player').classList.remove('hidden');
    $('player').setAttribute('aria-hidden', 'false');
  }

  function hidePlayer() {
    $('player').classList.add('hidden');
    $('player').setAttribute('aria-hidden', 'true');
  }

  function showWait(on) {
    $('player-wait').classList.toggle('hidden', !on);
  }

  function renderPinDots() {
    var s = '';
    for (var i = 0; i < pinBuf.length; i++) s += '•';
    $('pin-dots').textContent = s;
  }

  function showPin() {
    pinBuf = '';
    renderPinDots();
    $('pin').classList.remove('hidden');
  }

  function hidePin() {
    $('pin').classList.add('hidden');
  }

  function showAdult() {
    $('adult').classList.remove('hidden');
  }

  function hideAdult() {
    $('adult').classList.add('hidden');
  }

  function buildPad(onDigit, onOk) {
    var pad = $('pin-pad');
    pad.innerHTML = '';
    var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '←', '0', 'OK'];
    keys.forEach(function (k) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = k;
      b.addEventListener('click', function () {
        if (k === '←') onDigit('back');
        else if (k === 'OK') onOk();
        else onDigit(k);
      });
      pad.appendChild(b);
    });
  }

  function bindLongPress(onLong) {
    var spot = $('exit-hotspot');
    function start() {
      clearTimeout(longTimer);
      longTimer = setTimeout(onLong, 1600);
    }
    function cancel() { clearTimeout(longTimer); }
    spot.addEventListener('touchstart', start, { passive: true });
    spot.addEventListener('touchend', cancel);
    spot.addEventListener('touchcancel', cancel);
    spot.addEventListener('mousedown', start);
    spot.addEventListener('mouseup', cancel);
    spot.addEventListener('mouseleave', cancel);
  }

  function init() {
    homeEl = $('home');
    cardEl = $('card');
    statusEl = $('status');
  }

  w.KidsUi = {
    init: init,
    setStatus: setStatus,
    renderHome: renderHome,
    showCard: showCard,
    hideCard: hideCard,
    currentItem: function () { return currentItem; },
    showPlayer: showPlayer,
    hidePlayer: hidePlayer,
    showWait: showWait,
    showPin: showPin,
    hidePin: hidePin,
    showAdult: showAdult,
    hideAdult: hideAdult,
    buildPad: buildPad,
    bindLongPress: bindLongPress,
    pinBuf: function () { return pinBuf; },
    setPinBuf: function (v) { pinBuf = v; renderPinDots(); }
  };
})(window);
