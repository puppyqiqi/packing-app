/* Trip helpers: creating a trip from the content file, progress maths, formatting. */
window.PackPal = window.PackPal || {};
(function () {
  var C = function () { return PACKPAL_CONTENT; };

  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  /** Does a `when` rule from content.js apply to this trip? */
  function matches(when, trip) {
    if (!when) return true;
    if ('international' in when && when.international !== trip.international) return false;
    if (when.mode && [].concat(when.mode).indexOf(trip.mode) < 0) return false;
    return true;
  }

  function create(draft, place, weather) {
    var trip = {
      id: uid(),
      createdAt: Date.now(),
      international: draft.international,
      mode: draft.mode,
      place: place,           // { label, lat, lon }  (lat/lon are null if typed by hand)
      date: draft.date,       // YYYY-MM-DD
      weather: weather || null,
      dismissed: [],
      categories: []
    };
    C().categories.forEach(function (cat) {
      if (!matches(cat.when, trip)) return;
      var items = cat.items.filter(function (it) { return matches(it.when, trip); })
        .map(function (it, idx) { return { id: it.id, name: it.name, packed: false, hidden: false, order: idx }; });
      if (items.length) trip.categories.push({ id: cat.id, name: cat.name, items: items });
    });
    return trip;
  }

  function stats(trip) {
    var total = 0, packed = 0;
    trip.categories.forEach(function (c) {
      c.items.forEach(function (i) { if (i.hidden) return; total++; if (i.packed) packed++; });
    });
    return { total: total, packed: packed, pct: total ? Math.round(packed / total * 100) : 0 };
  }

  function fmtDate(str) {
    var p = String(str).split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function iconName(trip) { return trip.mode === 'plane' ? 'plane' : trip.mode === 'car' ? 'car' : 'pin'; }
  function kindText(trip) { return trip.international ? 'International trip' : 'Domestic trip'; }

  PackPal.trips = { uid: uid, matches: matches, create: create, stats: stats, fmtDate: fmtDate, todayStr: todayStr, iconName: iconName, kindText: kindText };
})();
