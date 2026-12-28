/* Screens. Each function returns an HTML string. Behaviour lives in app.js. */
window.PackPal = window.PackPal || {};
(function () {
  var I = function (n, s) { return PackPal.icon(n, s); };
  var T = function () { return PackPal.trips; };
  var copy = function () { return PACKPAL_CONTENT.copy; };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function topbar() {
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    return '<header class="topbar">' +
      '<div class="logo" aria-label="' + esc(copy().appName) + '">Pack<span>Pal</span></div>' +
      '<button class="theme-toggle" data-action="toggle-theme" role="switch" aria-checked="' + dark + '" aria-label="Dark mode">' +
        '<span class="opt' + (dark ? '' : ' on') + '">' + I('sun', 18) + '</span>' +
        '<span class="opt' + (dark ? ' on' : '') + '">' + I('moon', 18) + '</span>' +
      '</button></header>';
  }

  function ring(pct) {
    var r = 28, c = 2 * Math.PI * r;
    return '<span class="ring"><svg width="64" height="64" viewBox="0 0 64 64" fill="none" stroke-width="6" stroke-linecap="round">' +
      '<circle class="track" cx="32" cy="32" r="' + r + '"/>' +
      (pct > 0 ? '<circle class="fill" cx="32" cy="32" r="' + r + '" stroke-dasharray="' + (c * pct / 100).toFixed(1) + ' ' + c.toFixed(1) + '"/>' : '') +
      '</svg><span class="pct">' + pct + '%</span></span>';
  }

  /* ---------- Home ---------- */
  function home(S) {
    var c = copy();
    var trips = S.trips.slice().sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
    var cards = trips.map(function (t) {
      var st = T().stats(t);
      return '<button class="trip-card" data-action="open-trip" data-id="' + esc(t.id) + '">' +
        '<span class="info">' +
          '<span class="row">' + I(T().iconName(t), 22) + '<span>' + esc(t.place.label) + '</span></span>' +
          '<span class="kind">' + T().kindText(t) + '</span>' +
          '<span class="date">' + I('calendar', 22) + '<span>' + T().fmtDate(t.date) + '</span></span>' +
        '</span>' +
        ring(st.pct) +
        '<span class="go">' + I('right', 22) + '</span>' +
      '</button>';
    }).join('');
    return '<div class="app">' + topbar() +
      '<main class="screen">' +
        '<h1 class="h1">' + esc(c.homeTitle) + '</h1>' +
        '<section class="hero">' +
          '<h2 class="hero-title">' + I('briefcase', 20) + esc(c.heroTitle) + '</h2>' +
          '<p class="hero-body">' + esc(c.heroBody) + '</p>' +
          '<button class="btn" data-action="new-trip">' + esc(c.newTripButton) + '</button>' +
        '</section>' +
        '<div class="section-head"><h2 class="h1">' + esc(c.myTrips) + '</h2>' +
          '<span class="badge">' + trips.length + (trips.length === 1 ? ' trip' : ' trips') + '</span></div>' +
        (cards || '<div class="empty">' + esc(c.emptyTrips) + '</div>') +
      '</main></div>';
  }

  /* ---------- New trip, shared header ---------- */
  function stepShell(n, body) {
    var c = copy();
    return '<div class="app">' +
      '<div class="step-head">' + topbar() +
        '<button class="back" data-action="back">' + I('left', 20) + esc(c.newTripBack) + '</button>' +
        '<h1 class="step-title">' + esc(c.stepTitle) + '</h1>' +
        '<p class="step-sub">' + esc(c.stepSubtitle) + '</p>' +
      '</div>' +
      '<section class="step-panel">' +
        '<p class="step-count">Step ' + n + ' of 2</p>' +
        '<div class="steps-bar"><i style="width:' + (n * 50) + '%"></i></div>' +
        body +
      '</section></div>';
  }

  function radio(name, value, label, checked) {
    return '<label class="radio"><input type="radio" name="' + name + '" value="' + value + '"' + (checked ? ' checked' : '') + '>' +
      '<span class="dot"></span><span>' + label + '</span></label>';
  }

  function step1(S) {
    var d = S.draft, c = copy();
    return stepShell(1,
      '<fieldset class="q"><legend>' + esc(c.qScope) + '</legend><div class="radios">' +
        radio('scope', 'international', 'International', d.international) +
        radio('scope', 'domestic', 'Domestic', !d.international) +
      '</div></fieldset>' +
      '<fieldset class="q"><legend>' + esc(c.qMode) + '</legend><div class="radios">' +
        radio('mode', 'plane', 'By plane', d.mode === 'plane') +
        radio('mode', 'car', 'By car', d.mode === 'car') +
        radio('mode', 'other', 'Other', d.mode === 'other') +
      '</div></fieldset>' +
      '<div class="btn-row"><button class="btn btn--wide" data-action="step1-next">' + esc(c.continueButton) + '</button></div>'
    );
  }

  function step2(S) {
    var d = S.draft, c = copy();
    return stepShell(2,
      '<div class="q"><label class="q-label" for="dest">' + esc(c.destinationQuestion) + '</label>' +
        '<div class="field">' +
          '<input class="input" id="dest" type="text" autocomplete="off" autocapitalize="words" placeholder="' + esc(c.destinationPlaceholder) + '" value="' + esc(d.query) + '">' +
          '<ul class="suggestions" id="suggestions" hidden></ul>' +
        '</div>' +
        (d.errors.dest ? '<p class="field-error">' + esc(d.errors.dest) + '</p>' : '') +
      '</div>' +
      '<div class="q"><label class="q-label" for="date">' + esc(c.dateQuestion) + '</label>' +
        '<div class="date-field">' +
          '<div class="input' + (d.date ? '' : ' empty-val') + '"><span>' + (d.date ? T().fmtDate(d.date) : esc(c.datePlaceholder)) + '</span>' + I('calendar', 22) + '</div>' +
          '<input id="date" type="date" min="' + T().todayStr() + '" value="' + esc(d.date) + '" aria-label="' + esc(c.dateQuestion) + '">' +
        '</div>' +
        (d.errors.date ? '<p class="field-error">' + esc(d.errors.date) + '</p>' : '') +
      '</div>' +
      '<div class="btn-row"><button class="btn btn--wide" data-action="generate"' + (d.busy ? ' disabled' : '') + '>' +
        esc(d.busy ? c.generatingButton : c.generateButton) + '</button></div>'
    );
  }

  /* ---------- Packing list ---------- */
  function summary(trip) {
    var c = copy(), st = T().stats(trip), w = trip.weather, wx = '', tip = '';
    if (w) {
      wx = '<p class="wx wx-first">Average temperature: ' + esc(w.tempText) + '</p><p class="wx">' + esc(w.summary) + '</p>';
      tip = '<p class="tip"><strong>Packing tip:</strong> ' + esc(w.tip) + '<em>' + esc(c.weatherNote) + '</em></p>';
    } else if (trip.place.lat != null) {
      wx = '<p class="wx wx-first wx-off">' + esc(c.weatherOffline) + '</p>';
    }
    return '<section class="summary" id="summary">' +
      '<div class="dest">' + I(T().iconName(trip), 22) + '<span>' + esc(trip.place.label) + '</span></div>' +
      '<p class="when">' + T().fmtDate(trip.date) + '</p>' + wx +
      '<div class="progress"><div class="bar"><i id="bar-fill" style="width:' + st.pct + '%"></i></div>' +
        '<div class="progress-meta"><span id="packed-text">' + st.packed + ' of ' + st.total + ' packed</span><span class="pct" id="pct-text">' + st.pct + '%</span></div></div>' +
      tip + '</section>';
  }

  function itemRow(catId, it) {
    return '<li class="item-row"><label class="item">' +
      '<input type="checkbox" data-cat="' + esc(catId) + '" data-item="' + esc(it.id) + '"' + (it.packed ? ' checked' : '') + '>' +
      '<span class="box">' + I('check', 16) + '</span><span class="name">' + esc(it.name) + '</span></label>' +
      (it.custom ? '<button class="item-remove" data-action="remove-item" data-cat="' + esc(catId) + '" data-item="' + esc(it.id) + '" aria-label="Remove ' + esc(it.name) + '">' + I('close', 18) + '</button>' : '') +
    '</li>';
  }

  function itemList(cat) { return cat.items.map(function (it) { return itemRow(cat.id, it); }).join(''); }

  function trip(S) {
    var c = copy(), t = S.trips.find(function (x) { return x.id === S.tripId; });
    if (!t) return home(S);
    var open = S.open[t.id] || {};
    var banners = PACKPAL_CONTENT.banners.filter(function (b) {
      return T().matches(b.when, t) && t.dismissed.indexOf(b.id) < 0;
    }).map(function (b) {
      return '<div class="banner" data-banner="' + esc(b.id) + '">' +
        '<span class="b-icon">' + I('info', 22) + '</span>' +
        '<div class="b-main"><p class="b-title">' + esc(b.title) + '</p><p class="b-body">' + esc(b.body) + '</p></div>' +
        '<button class="b-close" data-action="dismiss-banner" data-id="' + esc(b.id) + '" aria-label="Dismiss">' + I('close', 20) + '</button></div>';
    }).join('');
    var accs = t.categories.map(function (cat) {
      var isOpen = !!open[cat.id];
      return '<section class="acc' + (isOpen ? ' open' : '') + '" data-cat="' + esc(cat.id) + '">' +
        '<button class="acc-header" data-action="toggle-cat" data-cat="' + esc(cat.id) + '" aria-expanded="' + isOpen + '">' +
          '<span>' + esc(cat.name) + '</span><span class="chev">' + I('down', 22) + '</span></button>' +
        '<div class="acc-panel"' + (isOpen ? '' : ' hidden') + '>' +
          '<ul class="items">' + itemList(cat) + '</ul>' +
          '<form class="add-item" data-cat="' + esc(cat.id) + '" autocomplete="off">' +
            '<input type="text" placeholder="' + esc(c.addItemPlaceholder) + '" aria-label="' + esc(c.addItemPlaceholder) + ' to ' + esc(cat.name) + '" enterkeyhint="done">' +
            '<button type="submit" aria-label="Add">' + I('plus', 22) + '</button></form>' +
        '</div></section>';
    }).join('');
    return '<div class="app">' + topbar() +
      '<main class="screen">' +
        '<button class="back" data-action="back">' + I('left', 20) + esc(c.tripBack) + '</button>' +
        summary(t) + banners +
        '<div class="accs">' + accs + '</div>' +
        '<div class="trip-footer"><button class="btn-quiet" data-action="delete-trip">' + esc(c.deleteTrip) + '</button></div>' +
      '</main></div>';
  }

  function dialog() {
    var c = copy();
    return '<div class="overlay" id="overlay" data-action="close-dialog"><div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-title">' +
      '<h2 id="dlg-title">' + esc(c.deleteTitle) + '</h2><p>' + esc(c.deleteBody) + '</p>' +
      '<div class="actions"><button class="btn btn-secondary" data-action="close-dialog">Cancel</button>' +
      '<button class="btn btn-danger" data-action="confirm-delete">Delete</button></div></div></div>';
  }

  PackPal.views = { home: home, step1: step1, step2: step2, trip: trip, summary: summary, itemList: itemList, dialog: dialog, esc: esc };
})();
