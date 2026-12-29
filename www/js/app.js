/*
 * PackPal app controller: state, navigation and events.
 * Screens: home -> step1 -> step2 -> trip   (back goes the other way)
 *
 * Packing list behaviours:
 *  - Checking an item moves it under "Packed" after a short pause.
 *  - Swipe an item left (or long-press, or press the left arrow key) to reveal Hide.
 *  - Hidden items leave the progress count, can be undone, and live in "Hidden items".
 */
(function () {
  var V = PackPal.views, T = PackPal.trips, W = PackPal.weather, ST = PackPal.storage;
  var root = document.getElementById('root');
  var snackEl = document.getElementById('snack');
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var REVEAL = 88;          // px, width of the revealed Hide button
  var LONG_PRESS_MS = 480;
  var REORDER_DELAY_MS = 380;
  var SNACK_MS = 5000;

  function blankDraft() {
    return { international: true, mode: 'plane', query: '', place: null, date: '', errors: {}, busy: false };
  }

  var S = {
    screen: 'home',
    tripId: null,
    trips: ST.loadTrips(),
    open: {},          // tripId -> { categoryId: true }   open accordions
    hiddenOpen: {},    // tripId -> { categoryId: true }   open "Hidden items" lists
    draft: blankDraft(),
    suggest: [],
    dialog: false,
    gen: 0,
    refreshing: {},
    openRow: null,     // the row whose Hide button is showing
    peekRow: null,
    last: null         // last hidden { item, cat } for Undo
  };
  var nodes = {};      // "catId:itemId" -> <li>, rebuilt whenever the trip screen renders
  var dividers = {};   // catId -> Packed divider <li>
  var timers = {};     // catId -> reorder timer
  var drag = null, suppressClick = false, snackTimer = null;

  function save() { ST.saveTrips(S.trips); }
  function currentTrip() { return S.trips.find(function (t) { return t.id === S.tripId; }); }
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function copy() { return PACKPAL_CONTENT.copy; }
  function buzz() { try { if (navigator.vibrate) navigator.vibrate(8); } catch (e) {} }

  /* ---------- Rendering & navigation ---------- */
  function render(keepScroll) {
    var y = window.scrollY;
    S.openRow = null; S.peekRow = null;
    root.innerHTML = V[S.screen](S) + (S.dialog ? V.dialog() : '');
    window.scrollTo(0, keepScroll ? y : 0);
    if (S.screen === 'trip') { buildLists(); refreshWeatherIfNeeded(); }
  }

  function navigate(screen) {
    S.screen = screen;
    S.dialog = false;
    S.suggest = [];
    S.gen++;
    S.draft.busy = false;
    hideSnack();
    render(false);
  }

  function goBack() {
    if (S.screen === 'step2') navigate('step1');
    else if (S.screen === 'step1' || S.screen === 'trip') navigate('home');
  }

  function handleBack() {
    if (S.dialog) { S.dialog = false; render(true); return true; }
    if (S.openRow) { closeRow(S.openRow); return true; }
    if (S.screen === 'home') return false;
    goBack(); return true;
  }

  /* ---------- Packing list: finding things ---------- */
  function findCat(trip, id) { return trip.categories.find(function (c) { return c.id === id; }); }
  function catParts(cat) {
    var sec = $('.acc[data-cat="' + cat.id + '"]');
    if (!sec) return null;
    return { sec: sec, ul: $('.items', sec), hg: $('.hidden-group', sec), toggle: $('.hidden-toggle', sec), list: $('.hidden-list', sec) };
  }
  function byOrder(a, b) { return a.order - b.order; }

  function updateStats(trip) {
    var st = T.stats(trip);
    var bar = $('#bar-fill'); if (bar) bar.style.width = st.pct + '%';
    var p = $('#packed-text'); if (p) p.textContent = st.packed + ' of ' + st.total + ' packed';
    var c = $('#pct-text'); if (c) c.textContent = st.pct + '%';
  }

  /* ---------- Rows ---------- */
  function rowNode(cat, item) {
    var key = cat.id + ':' + item.id;
    var li = nodes[key];
    if (!li) {
      var name = V.esc(item.name);
      li = document.createElement('li');
      li.className = 'swipe';
      li._item = item; li._cat = cat; li._reveal = 0;
      li.innerHTML =
        '<button type="button" class="swipe-action" tabindex="-1" aria-hidden="true" aria-label="' + V.esc(copy().hideLabel) + ' ' + name + '">' +
          '<span class="swipe-label">' + PackPal.icon('eyeoff', 20) + '<span>' + V.esc(copy().hideLabel) + '</span></span></button>' +
        '<label class="swipe-content"><input type="checkbox"><span class="box">' + PackPal.icon('check', 16) + '</span><span class="name">' + name + '</span></label>';
      nodes[key] = li;
    }
    if (!li._busy) {
      li.style.height = ''; li.style.opacity = ''; li.style.transition = ''; li.style.transform = '';
      if (li._reveal) setReveal(li, 0);
    }
    li.classList.toggle('packed', !!item.packed);
    li.querySelector('input').checked = !!item.packed;
    return li;
  }

  function dividerNode(cat, n) {
    var d = dividers[cat.id];
    if (!d) { d = dividers[cat.id] = document.createElement('li'); d.className = 'packed-divider'; }
    d.textContent = copy().packedLabel + ' \u00B7 ' + n;
    return d;
  }

  /** Draw a category's list: unpacked first, then the Packed divider and packed items. */
  function renderList(cat, opts) {
    opts = opts || {};
    var parts = catParts(cat); if (!parts) return;
    var ul = parts.ul;
    var visible = cat.items.filter(function (i) { return !i.hidden; });
    var unp = visible.filter(function (i) { return !i.packed; }).sort(byOrder);
    var pk = visible.filter(function (i) { return i.packed; }).sort(byOrder);

    var first = new Map();
    var doFlip = opts.flip && !reduce;
    if (doFlip) Array.prototype.forEach.call(ul.children, function (n) { first.set(n, n.getBoundingClientRect().top); });
    var dividerWasThere = dividers[cat.id] && dividers[cat.id].parentNode === ul;

    var frag = document.createDocumentFragment(), rows = [];
    unp.forEach(function (i) { var n = rowNode(cat, i); rows.push(n); frag.appendChild(n); });
    if (pk.length) {
      var d = dividerNode(cat, pk.length);
      d.style.animation = dividerWasThere ? 'none' : '';
      frag.appendChild(d);
    }
    pk.forEach(function (i) { var n = rowNode(cat, i); rows.push(n); frag.appendChild(n); });
    ul.replaceChildren(frag);

    if (opts.enter && !reduce) {
      opts.enter.forEach(function (id) { var n = nodes[cat.id + ':' + id]; if (n) enterAnim(n); });
    } else if (doFlip) {
      rows.forEach(function (n) {
        if (n._busy || !first.has(n)) return;
        var dy = first.get(n) - n.getBoundingClientRect().top;
        if (!dy) return;
        n.classList.add('moving');
        n.style.transition = 'none';
        n.style.transform = 'translateY(' + dy + 'px)';
      });
      void ul.offsetHeight;
      rows.forEach(function (n) {
        if (n._busy || !n.classList.contains('moving')) return;
        n.style.transition = 'transform .32s cubic-bezier(.2,.8,.2,1)';
        n.style.transform = '';
        setTimeout(function () { n.classList.remove('moving'); n.style.transition = ''; }, 360);
      });
    }
  }

  function enterAnim(li) {
    li._busy = true;
    li.style.transition = 'none'; li.style.height = '0px'; li.style.opacity = '0';
    void li.offsetHeight;
    li.style.transition = 'height .26s ease, opacity .26s ease .06s';
    li.style.height = li.scrollHeight + 'px'; li.style.opacity = '1';
    setTimeout(function () { li.style.height = ''; li.style.opacity = ''; li.style.transition = ''; li._busy = false; }, 340);
  }

  function renderHidden(cat) {
    var trip = currentTrip(), parts = catParts(cat); if (!trip || !parts) return;
    var hid = cat.items.filter(function (i) { return i.hidden; }).sort(byOrder);
    var isOpen = !!(S.hiddenOpen[trip.id] && S.hiddenOpen[trip.id][cat.id]);
    var c = copy();
    parts.hg.hidden = hid.length === 0;
    $('.hlabel', parts.hg).textContent = c.hiddenItems + ' (' + hid.length + ')';
    parts.hg.classList.toggle('open', isOpen);
    parts.toggle.setAttribute('aria-expanded', String(isOpen));
    parts.list.innerHTML = hid.map(function (i) {
      return '<li><span class="hname">' + V.esc(i.name) + '</span>' +
        '<button type="button" class="link" data-action="restore" data-cat="' + V.esc(cat.id) + '" data-item="' + V.esc(i.id) + '" aria-label="' + V.esc(c.restore) + ' ' + V.esc(i.name) + '">' + V.esc(c.restore) + '</button>' +
        (i.custom ? '<button type="button" class="link danger" data-action="delete-item" data-cat="' + V.esc(cat.id) + '" data-item="' + V.esc(i.id) + '" aria-label="' + V.esc(c.deleteItem) + ' ' + V.esc(i.name) + '">' + V.esc(c.deleteItem) + '</button>' : '') +
        '</li>';
    }).join('');
  }

  function buildLists() {
    var t = currentTrip(); if (!t) return;
    nodes = {}; dividers = {};
    t.categories.forEach(function (cat) { renderList(cat); renderHidden(cat); });
  }

  /* ---------- Reveal (swipe) mechanics ---------- */
  function applyReveal(li, r) {
    li._reveal = r;
    $('.swipe-content', li).style.marginRight = r + 'px';
    $('.swipe-action', li).style.width = r + 'px';
  }
  function setReveal(li, r) {
    applyReveal(li, r);
    var open = r > 0;
    li.classList.toggle('open', open);
    var a = $('.swipe-action', li);
    a.tabIndex = open ? 0 : -1;
    a.setAttribute('aria-hidden', open ? 'false' : 'true');
    if (open) S.openRow = li; else if (S.openRow === li) S.openRow = null;
  }
  function closeRow(li) { if (li) { li.classList.remove('armed'); setReveal(li, 0); } }

  /* ---------- Hide, restore, undo ---------- */
  function commitHide(li, via) {
    if (li._busy) return;
    var item = li._item, cat = li._cat;
    li._busy = true;
    function collapse() {
      var h = li.offsetHeight;
      li.style.height = h + 'px';
      void li.offsetHeight;
      li.style.transition = 'height .22s ease, opacity .2s ease';
      li.style.height = '0px'; li.style.opacity = '0';
      setTimeout(finish, reduce ? 0 : 235);
    }
    function finish() {
      item.hidden = true; save();
      li._busy = false;
      li.classList.remove('armed', 'dragging');
      setReveal(li, 0);
      var trip = currentTrip();
      if (!trip || S.screen !== 'trip') return;
      renderList(cat); renderHidden(cat); updateStats(trip);
      showSnack(item, cat);
      var parts = catParts(cat);
      if (parts) { parts.toggle.classList.remove('pulse'); void parts.toggle.offsetWidth; parts.toggle.classList.add('pulse'); }
    }
    if (via === 'full') {
      li.classList.remove('dragging');
      applyReveal(li, li.offsetWidth);
      setTimeout(collapse, reduce ? 0 : 150);
    } else collapse();
  }

  function restore(cat, item) {
    item.hidden = false; save();
    var trip = currentTrip(); if (!trip) return;
    renderList(cat, { enter: [item.id] });
    renderHidden(cat); updateStats(trip);
    if (S.last && S.last.item === item) hideSnack();
  }

  function showSnack(item, cat) {
    S.last = { item: item, cat: cat };
    $('.t', snackEl).textContent = '\u201C' + item.name + '\u201D ' + copy().hiddenSnack;
    $('#snack-undo').textContent = copy().undo;
    snackEl.classList.add('show');
    clearTimeout(snackTimer);
    snackTimer = setTimeout(hideSnack, SNACK_MS);
  }
  function hideSnack() { snackEl.classList.remove('show'); clearTimeout(snackTimer); }
  $('#snack-undo').addEventListener('click', function () { if (S.last) restore(S.last.cat, S.last.item); });

  /* ---------- One-time swipe hint ---------- */
  function peek(cat) {
    if (reduce || ST.hintSeen()) return;
    var parts = catParts(cat); if (!parts) return;
    var li = $('.swipe', parts.ul);
    if (!li || li._busy) return;
    ST.setHintSeen();
    S.peekRow = li;
    setReveal(li, 64);
    setTimeout(function () {
      if (S.peekRow === li) { S.peekRow = null; if (!drag && li._reveal === 64) setReveal(li, 0); }
    }, 1000);
  }

  /* ---------- Pointer gestures ---------- */
  function cancelLongPress() { if (drag && drag.lp) { clearTimeout(drag.lp); drag.lp = null; } }

  root.addEventListener('pointerdown', function (e) {
    var c = e.target.closest('.swipe-content');
    if (!c) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    var li = c.parentNode;
    if (S.openRow && S.openRow !== li) closeRow(S.openRow);
    var from = li._reveal === 64 ? 0 : (li._reveal || 0);   // a hint peek doesn't count as "open"
    drag = { li: li, id: e.pointerId, x: e.clientX, y: e.clientY, start: from, reveal: from, mode: null, lastX: e.clientX, lastT: e.timeStamp, v: 0, w: li.offsetWidth, armed: false, lp: null };
    if (!from) {
      drag.lp = setTimeout(function () {
        if (!drag || drag.li !== li || drag.mode) return;
        drag.mode = 'lp'; suppressClick = true;
        buzz(); setReveal(li, REVEAL);
      }, LONG_PRESS_MS);
    }
  });

  root.addEventListener('pointermove', function (e) {
    if (!drag || e.pointerId !== drag.id) return;
    var dx = drag.x - e.clientX, dy = e.clientY - drag.y;
    if (!drag.mode) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      cancelLongPress();
      if (Math.abs(dx) > Math.abs(dy)) {
        drag.mode = 'h'; drag.li.classList.add('dragging');
        try { $('.swipe-content', drag.li).setPointerCapture(e.pointerId); } catch (err) {}
      } else { drag.mode = 'v'; return; }
    }
    if (drag.mode !== 'h') return;
    var dt = e.timeStamp - drag.lastT;
    if (dt > 0) drag.v = (drag.lastX - e.clientX) / dt;
    drag.lastX = e.clientX; drag.lastT = e.timeStamp;
    var r = Math.max(0, Math.min(drag.start + dx, drag.w - 16));
    drag.reveal = r;
    applyReveal(drag.li, r);
    var armed = r > drag.w * 0.55;      // past this, letting go hides the item
    if (armed !== drag.armed) { drag.armed = armed; drag.li.classList.toggle('armed', armed); buzz(); }
  });

  function endDrag(e, cancelled) {
    if (!drag || e.pointerId !== drag.id) return;
    cancelLongPress();
    var d = drag; drag = null;
    d.li.classList.remove('dragging');
    if (d.mode === 'lp') { setTimeout(function () { suppressClick = false; }, 80); return; }
    if (d.mode !== 'h') return;
    suppressClick = true; setTimeout(function () { suppressClick = false; }, 80);
    if (d.armed && !cancelled) { commitHide(d.li, 'full'); return; }
    d.li.classList.remove('armed');
    var open = d.reveal >= REVEAL * 0.5 || (d.v > 0.5 && d.reveal > 16);
    if (d.start > 0 && d.v < -0.5) open = false;
    setReveal(d.li, open ? REVEAL : 0);
    if (open) ST.setHintSeen();
  }
  root.addEventListener('pointerup', function (e) { endDrag(e, false); });
  root.addEventListener('pointercancel', function (e) { endDrag(e, true); });
  root.addEventListener('contextmenu', function (e) { if (e.target.closest('.swipe-content')) e.preventDefault(); });

  // Tapping elsewhere (or scrolling) closes an open row; any touch ends the hint.
  document.addEventListener('pointerdown', function (e) {
    if (S.peekRow) { var pr = S.peekRow; S.peekRow = null; if (pr._reveal === 64) setReveal(pr, 0); }
    if (S.openRow && !S.openRow.contains(e.target)) closeRow(S.openRow);
  }, true);
  window.addEventListener('scroll', function () { if (S.openRow && !drag) closeRow(S.openRow); }, { passive: true });

  /* ---------- Destination search ---------- */
  var searchTimer = null, searchSeq = 0;

  function renderSuggestions(state) {
    var ul = $('#suggestions'); if (!ul) return;
    var q = S.draft.query.trim();
    if (state === 'hide' || q.length < 2) { ul.hidden = true; ul.innerHTML = ''; return; }
    var html;
    if (state === 'offline') {
      html = '<li class="none">Can\u2019t search places right now. You can still continue with \u201C' + V.esc(q) + '\u201D.</li>';
    } else if (!S.suggest.length) {
      html = '<li class="none">No matches. You can still continue with \u201C' + V.esc(q) + '\u201D.</li>';
    } else {
      html = S.suggest.map(function (p, i) {
        var sub = [p.region, p.country].filter(Boolean).join(', ');
        return '<li><button type="button" data-action="pick-place" data-i="' + i + '">' + V.esc(p.name) +
          (sub ? '<span class="sub">' + V.esc(sub) + '</span>' : '') + '</button></li>';
      }).join('');
    }
    ul.innerHTML = html; ul.hidden = false;
  }

  function onDestInput(value) {
    S.draft.query = value;
    S.draft.place = null;
    S.draft.errors.dest = null;
    var inp = $('#dest'); if (inp) inp.classList.remove('has-error');
    var err = $('.field-error', inp.closest('.q')); if (err) err.remove();
    clearTimeout(searchTimer);
    if (value.trim().length < 2) { searchSeq++; renderSuggestions('hide'); return; }
    searchTimer = setTimeout(function () {
      var seq = ++searchSeq;
      W.searchPlaces(value).then(function (res) {
        if (seq !== searchSeq || S.screen !== 'step2') return;
        S.suggest = res; renderSuggestions();
      }).catch(function () {
        if (seq !== searchSeq || S.screen !== 'step2') return;
        S.suggest = []; renderSuggestions('offline');
      });
    }, 300);
  }

  /* ---------- Weather refresh (if it was unavailable at creation) ---------- */
  function refreshWeatherIfNeeded() {
    var t = currentTrip();
    if (!t || t.weather || t.place.lat == null || S.refreshing[t.id]) return;
    S.refreshing[t.id] = true;
    W.getClimate(t.place.lat, t.place.lon, t.date).then(function (w) {
      t.weather = w; save();
      var card = $('#summary');
      if (S.screen === 'trip' && S.tripId === t.id && card) card.outerHTML = V.summary(t);
    }).catch(function () { /* retry next time the trip is opened */ })
      .then(function () { delete S.refreshing[t.id]; });
  }

  /* ---------- Generate the list ---------- */
  function generate() {
    var d = S.draft;
    if (d.busy) return;
    var q = d.query.trim();
    d.errors = {};
    if (!q) d.errors.dest = 'Enter a destination.';
    if (!d.date) d.errors.date = 'Pick your leaving date.';
    if (d.errors.dest || d.errors.date) { render(true); return; }

    d.busy = true; render(true);
    var token = ++S.gen;
    var cancelled = function () { return token !== S.gen; };

    var placeP = d.place
      ? Promise.resolve({ label: d.place.label, lat: d.place.lat, lon: d.place.lon })
      : W.searchPlaces(q).then(function (r) {
          return r.length ? { label: r[0].label, lat: r[0].lat, lon: r[0].lon } : null;
        }).catch(function () { return null; });

    placeP.then(function (place) {
      if (cancelled()) return;
      place = place || { label: q, lat: null, lon: null };
      var wxP = place.lat != null
        ? W.getClimate(place.lat, place.lon, d.date).catch(function () { return null; })
        : Promise.resolve(null);
      return wxP.then(function (weather) {
        if (cancelled()) return;
        var trip = T.create(d, place, weather);
        S.trips.push(trip); save();
        S.tripId = trip.id;
        S.draft = blankDraft();
        S.screen = 'trip'; S.gen++;
        render(false);
      });
    });
  }

  /* ---------- Clicks ---------- */
  root.addEventListener('click', function (e) {
    if (suppressClick && e.target.closest('.swipe-content')) { e.preventDefault(); e.stopPropagation(); return; }
    if (!e.target.closest('.field')) renderSuggestions('hide');

    var c = e.target.closest('.swipe-content');
    if (c && c.parentNode._reveal > 0) { e.preventDefault(); closeRow(c.parentNode); return; }
    var act = e.target.closest('.swipe-action');
    if (act) { commitHide(act.parentNode, 'tap'); return; }

    var el = e.target.closest('[data-action]');
    if (!el) return;
    var a = el.dataset.action;
    if (a === 'close-dialog' && el.id === 'overlay' && e.target !== el) return;

    if (a === 'toggle-theme') {
      var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      PackPal.applyTheme(next, true);
      render(true);
    }
    else if (a === 'new-trip') { S.draft = blankDraft(); navigate('step1'); }
    else if (a === 'open-trip') { S.tripId = el.dataset.id; navigate('trip'); }
    else if (a === 'back') goBack();
    else if (a === 'step1-next') navigate('step2');
    else if (a === 'generate') generate();
    else if (a === 'pick-place') {
      var p = S.suggest[Number(el.dataset.i)];
      if (p) { S.draft.place = p; S.draft.query = p.label; $('#dest').value = p.label; }
      renderSuggestions('hide');
    }
    else if (a === 'toggle-cat') {
      var t = currentTrip(); if (!t) return;
      var id = el.dataset.cat, o = (S.open[t.id] = S.open[t.id] || {});
      o[id] = !o[id];
      var acc = el.closest('.acc');
      acc.classList.toggle('open', !!o[id]);
      $('.acc-panel', acc).hidden = !o[id];
      el.setAttribute('aria-expanded', String(!!o[id]));
      if (o[id]) setTimeout(function () { peek(findCat(t, id)); }, 450);
    }
    else if (a === 'hidden-toggle') {
      var th = currentTrip(); if (!th) return;
      var ho = (S.hiddenOpen[th.id] = S.hiddenOpen[th.id] || {});
      ho[el.dataset.cat] = !ho[el.dataset.cat];
      renderHidden(findCat(th, el.dataset.cat));
    }
    else if (a === 'restore' || a === 'delete-item') {
      var tr = currentTrip(); if (!tr) return;
      var cat = findCat(tr, el.dataset.cat); if (!cat) return;
      var item = cat.items.filter(function (i) { return i.id === el.dataset.item; })[0]; if (!item) return;
      if (a === 'restore') restore(cat, item);
      else { cat.items = cat.items.filter(function (i) { return i !== item; }); save(); renderHidden(cat); }
    }
    else if (a === 'dismiss-banner') {
      var tb = currentTrip(); if (!tb) return;
      tb.dismissed.push(el.dataset.id); save();
      el.closest('.banner').remove();
    }
    else if (a === 'delete-trip') { S.dialog = true; render(true); }
    else if (a === 'close-dialog') { S.dialog = false; render(true); }
    else if (a === 'confirm-delete') {
      S.trips = S.trips.filter(function (t2) { return t2.id !== S.tripId; });
      save(); S.tripId = null; navigate('home');
    }
  });

  /* ---------- Form changes ---------- */
  root.addEventListener('change', function (e) {
    var t = e.target;
    if (t.name === 'scope') S.draft.international = t.value === 'international';
    else if (t.name === 'mode') S.draft.mode = t.value;
    else if (t.id === 'date') {
      S.draft.date = t.value;
      S.draft.errors.date = null;
      var box = $('.date-field .input');
      box.classList.toggle('empty-val', !t.value);
      box.classList.remove('has-error');
      $('span', box).textContent = t.value ? T.fmtDate(t.value) : copy().datePlaceholder;
      var err = $('.field-error', t.closest('.q')); if (err) err.remove();
    }
    else if (t.matches('.swipe-content input[type="checkbox"]')) {
      var li = t.closest('.swipe'), item = li._item, cat = li._cat, trip = currentTrip();
      if (!trip) return;
      item.packed = t.checked; save();
      li.classList.toggle('packed', t.checked);
      updateStats(trip);
      // Pause briefly so quick, successive taps don't land on rows that are moving.
      clearTimeout(timers[cat.id]);
      timers[cat.id] = setTimeout(function () { renderList(cat, { flip: true }); }, reduce ? 0 : REORDER_DELAY_MS);
    }
  });

  root.addEventListener('input', function (e) {
    if (e.target.id === 'dest') onDestInput(e.target.value);
  });

  root.addEventListener('keydown', function (e) {
    var inp = e.target;
    if (!inp.matches || !inp.matches('.swipe-content input')) return;
    var li = inp.closest('.swipe');
    if (e.key === 'ArrowLeft') { e.preventDefault(); if (S.openRow && S.openRow !== li) closeRow(S.openRow); setReveal(li, REVEAL); }
    else if (e.key === 'ArrowRight' || e.key === 'Escape') { if (li._reveal) { e.preventDefault(); closeRow(li); } }
  });

  root.addEventListener('submit', function (e) {
    var form = e.target.closest('.add-item');
    if (!form) return;
    e.preventDefault();
    var input = $('input', form), name = input.value.trim();
    var trip = currentTrip(); if (!trip || !name) return;
    var cat = findCat(trip, form.dataset.cat); if (!cat) return;
    var maxOrder = cat.items.reduce(function (m, i) { return Math.max(m, i.order); }, -1);
    var item = { id: 'c_' + T.uid(), name: name, packed: false, hidden: false, order: maxOrder + 1, custom: true };
    cat.items.push(item); save();
    input.value = '';
    renderList(cat, { enter: [item.id] });
    updateStats(trip);
  });

  window.addEventListener('online', function () { if (S.screen === 'trip') refreshWeatherIfNeeded(); });

  /* ---------- Android back button (Capacitor) ---------- */
  var CapApp = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.App;
  if (CapApp && CapApp.addListener) {
    CapApp.addListener('backButton', function () { if (!handleBack()) CapApp.exitApp(); });
  }

  PackPal.applyTheme(PackPal.getTheme(), false);   // also sets Android status-bar icon colour
  render(false);

  PackPal._state = S;   // handy for debugging in a desktop browser console
})();
