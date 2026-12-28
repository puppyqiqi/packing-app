/* Loaded in <head> so the saved theme is applied before first paint. */
window.PackPal = window.PackPal || {};
(function () {
  var KEY = 'packpal.v1.theme';
  function saved() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  PackPal.getTheme = function () {
    var s = saved();
    if (s === 'light' || s === 'dark') return s;
    return (window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches) ? 'dark' : 'light';
  };
  PackPal.applyTheme = function (theme, persist) {
    document.documentElement.setAttribute('data-theme', theme);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#121316' : '#f5f5f5');
    if (persist) { try { localStorage.setItem(KEY, theme); } catch (e) {} }
    // Match Android status-bar icon colour to the in-app theme (no-op in a browser).
    try {
      var bars = window.Capacitor && Capacitor.Plugins && Capacitor.Plugins.SystemBars;
      if (bars && bars.setStyle) bars.setStyle({ style: theme === 'dark' ? 'DARK' : 'LIGHT' });
    } catch (e) {}
  };
  PackPal.applyTheme(PackPal.getTheme(), false);
})();
