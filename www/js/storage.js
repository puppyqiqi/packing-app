/* Saves trips on the device (localStorage). No account, no server. */
window.PackPal = window.PackPal || {};
(function () {
  var KEY = 'packpal.v1.trips';
  PackPal.storage = {
    loadTrips: function () {
      try {
        var raw = localStorage.getItem(KEY);
        var list = raw ? JSON.parse(raw) : [];
        return Array.isArray(list) ? list : [];
      } catch (e) { return []; }
    },
    saveTrips: function (trips) {
      try { localStorage.setItem(KEY, JSON.stringify(trips)); return true; } catch (e) { return false; }
    }
  };
})();
