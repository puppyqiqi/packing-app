/* Saves trips on the device (localStorage). No account, no server. */
window.PackPal = window.PackPal || {};
(function () {
  var KEY = 'packpal.v1.trips';
  var HINT = 'packpal.v1.swipeHintSeen';

  /* Older saved trips have no `hidden` or `order` on their items. Fill them in. */
  function normalize(trips) {
    trips.forEach(function (t) {
      t.dismissed = t.dismissed || [];
      (t.categories || []).forEach(function (c) {
        c.items.forEach(function (i, idx) {
          if (typeof i.order !== 'number') i.order = idx;
          if (typeof i.hidden !== 'boolean') i.hidden = false;
        });
      });
    });
    return trips;
  }

  PackPal.storage = {
    loadTrips: function () {
      try {
        var raw = localStorage.getItem(KEY);
        var list = raw ? JSON.parse(raw) : [];
        return Array.isArray(list) ? normalize(list) : [];
      } catch (e) { return []; }
    },
    saveTrips: function (trips) {
      try { localStorage.setItem(KEY, JSON.stringify(trips)); return true; } catch (e) { return false; }
    },
    hintSeen: function () { try { return localStorage.getItem(HINT) === '1'; } catch (e) { return true; } },
    setHintSeen: function () { try { localStorage.setItem(HINT, '1'); } catch (e) {} }
  };
})();
