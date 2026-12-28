/*
 * PackPal app controller: state, navigation and events.
 * Screens: home -> step1 -> step2 -> trip   (back goes the other way)
 */
(function () {
  var V = PackPal.views, T = PackPal.trips, W = PackPal.weather;
  var root = document.getElementById('root');

  function blankDraft() {
    return { international: true, mode: 'plane', query: '', place: null, date: '', errors: {}, busy: false };
  }

  var S = {
    screen: 'home',
    tripId: null,
    trips: PackPal.storage.loadTrips(),
    open: {},          // tripId -> { categoryId: true } (which accordions are open)
    draft: blankDraft(),
    suggest: [],
    dialog: false,
    gen: 0,            // bumps whenever a trip generation should be cancelled
    refreshing: {}
  };

  function save() { PackPal.storage.saveTrips(S.trips); }
  function currentTrip() { return S.trips.find(function (t) { return t.id === S.tripId; }); }
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }

  /* ---------- Rendering & navigation ---------- */
  function render(keepScroll) {
    var y = window.scrollY;
    root.innerHTML = V[S.screen](S) + (S.dialog ? V.dialog() : '');
    window.scrollTo(0, keepScroll ? y : 0);
    if (S.screen === 'trip') refreshWeatherIfNeeded();
  }

  function navigate(screen) {
    S.screen = screen;
    S.dialog = false;
    S.suggest = [];
    S.gen++;                       // cancels any in-flight generation
    S.draft.busy = false;
    render(false);
  }

  function goBack() {
    if (S.screen === 'step2') navigate('step1');
    else if (S.screen === 'step1' || S.screen === 'trip') navigate('home');
  }

  /* ---------- Packing list helpers ---------- */
  function updateStats(trip) {
    var st = T.stats(trip);
    var bar = $('#bar-fill'); if (bar) bar.style.width = st.pct + '%';
    var p = $('#packed-text'); if (p) p.textContent = st.packed + ' of ' + st.total + ' packed';
    var c = $('#pct-text'); if (c) c.textContent = st.pct + '%';
  }

  function findCat(trip, id) { return trip.categories.find(function (c) { return c.id === id; }); }

  function refreshWeatherIfNeeded() {
    var t = currentTrip();
    if (!t || t.weather || t.place.lat == null || S.refreshing[t.id]) return;
    S.refreshing[t.id] = true;
    W.getClimate(t.place.lat, t.place.lon, t.date).then(function (w) {
      t.weather = w; save();
      var card = $('#summary');
      if (S.screen === 'trip' && S.tripId === t.id && card) card.outerHTML = V.summary(t);
    }).catch(function () { /* stay quiet; we'll retry next time the trip is opened */ })
      .then(function () { delete S.refreshing[t.id]; });
  }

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
    var err = $('.field-error', $('#dest').closest('.q')); if (err) err.remove();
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

  /* ---------- Events ---------- */
  root.addEventListener('click', function (e) {
    if (!e.target.closest('.field')) renderSuggestions('hide');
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
    }
    else if (a === 'dismiss-banner') {
      var tb = currentTrip(); if (!tb) return;
      tb.dismissed.push(el.dataset.id); save();
      el.closest('.banner').remove();
    }
    else if (a === 'remove-item') {
      var tr = currentTrip(); if (!tr) return;
      var cat = findCat(tr, el.dataset.cat); if (!cat) return;
      cat.items = cat.items.filter(function (i) { return i.id !== el.dataset.item; });
      save();
      $('.items', el.closest('.acc')).innerHTML = V.itemList(cat);
      updateStats(tr);
    }
    else if (a === 'delete-trip') { S.dialog = true; render(true); }
    else if (a === 'close-dialog') { S.dialog = false; render(true); }
    else if (a === 'confirm-delete') {
      S.trips = S.trips.filter(function (t) { return t.id !== S.tripId; });
      save(); S.tripId = null; navigate('home');
    }
  });

  root.addEventListener('change', function (e) {
    var t = e.target;
    if (t.name === 'scope') S.draft.international = t.value === 'international';
    else if (t.name === 'mode') S.draft.mode = t.value;
    else if (t.id === 'date') {
      S.draft.date = t.value;
      S.draft.errors.date = null;
      var box = $('.date-field .input');
      box.classList.toggle('empty-val', !t.value);
      $('span', box).textContent = t.value ? T.fmtDate(t.value) : PACKPAL_CONTENT.copy.datePlaceholder;
      var err = $('.field-error', t.closest('.q')); if (err) err.remove();
    }
    else if (t.matches('.item input[type="checkbox"]')) {
      var trip = currentTrip(); if (!trip) return;
      var cat = findCat(trip, t.dataset.cat);
      var item = cat && cat.items.find(function (i) { return i.id === t.dataset.item; });
      if (!item) return;
      item.packed = t.checked; save(); updateStats(trip);
    }
  });

  root.addEventListener('input', function (e) {
    if (e.target.id === 'dest') onDestInput(e.target.value);
  });

  root.addEventListener('submit', function (e) {
    var form = e.target.closest('.add-item');
    if (!form) return;
    e.preventDefault();
    var input = $('input', form), name = input.value.trim();
    var trip = currentTrip(); if (!trip || !name) return;
    var cat = findCat(trip, form.dataset.cat); if (!cat) return;
    cat.items.push({ id: 'c_' + T.uid(), name: name, packed: false, custom: true });
    save();
    input.value = '';
    $('.items', form.closest('.acc')).innerHTML = V.itemList(cat);
    updateStats(trip);
  });

  window.addEventListener('online', function () { if (S.screen === 'trip') refreshWeatherIfNeeded(); });

  /* ---------- Android back button (Capacitor) ---------- */
  var CapApp = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.App;
  if (CapApp && CapApp.addListener) {
    CapApp.addListener('backButton', function () {
      if (S.dialog) { S.dialog = false; render(true); }
      else if (S.screen === 'home') CapApp.exitApp();
      else goBack();
    });
  }

  PackPal.applyTheme(PackPal.getTheme(), false);   // also sets Android status-bar icon colour
  render(false);

  // Handy for debugging in a desktop browser console
  PackPal._state = S;
})();
