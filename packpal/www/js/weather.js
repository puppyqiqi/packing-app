/*
 * Destination search + historical weather averages.
 * Uses Open-Meteo (free, no API key). Needs internet; everything else in the app works offline.
 * Wording and thresholds live in data/content.js (content.weather).
 */
window.PackPal = window.PackPal || {};
(function () {

  function fetchJson(url, timeoutMs) {
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, timeoutMs || 8000);
    return fetch(url, { signal: ctrl.signal })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .finally(function () { clearTimeout(timer); });
  }

  function pad(n) { return String(n).padStart(2, '0'); }
  function mean(a) { return a.reduce(function (s, x) { return s + x; }, 0) / a.length; }
  function cToF(c) { return Math.round(c * 9 / 5 + 32); }
  function range(a, b) { return (a < 0 || b < 0) ? a + ' to ' + b : a + '\u2013' + b; }

  /** Search places by name. Returns [{label, name, region, country, lat, lon}] */
  function searchPlaces(query) {
    var q = (query || '').trim();
    if (q.length < 2) return Promise.resolve([]);
    var url = 'https://geocoding-api.open-meteo.com/v1/search?count=6&language=en&format=json&name=' + encodeURIComponent(q);
    return fetchJson(url).then(function (j) {
      return (j.results || []).map(function (r) {
        return {
          label: r.country ? r.name + ', ' + r.country : r.name,
          name: r.name,
          region: r.admin1 || '',
          country: r.country || '',
          lat: r.latitude,
          lon: r.longitude
        };
      });
    });
  }

  /**
   * Average weather for the month of `dateStr` (YYYY-MM-DD) at lat/lon,
   * using the same month in each of the last 3 full years.
   * Resolves {minC, maxC, minF, maxF, summary, tip}.
   */
  function getClimate(lat, lon, dateStr) {
    var cfg = PACKPAL_CONTENT.weather;
    var month = Number(dateStr.split('-')[1]);
    var thisYear = new Date().getFullYear();
    var years = [thisYear - 1, thisYear - 2, thisYear - 3];

    var requests = years.map(function (y) {
      var lastDay = new Date(y, month, 0).getDate();
      var url = 'https://archive-api.open-meteo.com/v1/archive' +
        '?latitude=' + Number(lat).toFixed(3) + '&longitude=' + Number(lon).toFixed(3) +
        '&start_date=' + y + '-' + pad(month) + '-01&end_date=' + y + '-' + pad(month) + '-' + pad(lastDay) +
        '&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max&timezone=auto';
      return fetchJson(url, 10000).then(function (j) { return j.daily; }).catch(function () { return null; });
    });

    return Promise.all(requests).then(function (all) {
      var maxT = [], minT = [], rain = [], wind = [];
      all.filter(Boolean).forEach(function (d) {
        (d.time || []).forEach(function (_, i) {
          if (d.temperature_2m_max[i] != null) maxT.push(d.temperature_2m_max[i]);
          if (d.temperature_2m_min[i] != null) minT.push(d.temperature_2m_min[i]);
          if (d.precipitation_sum[i] != null) rain.push(d.precipitation_sum[i]);
          if (d.wind_speed_10m_max[i] != null) wind.push(d.wind_speed_10m_max[i]);
        });
      });
      if (!maxT.length || !minT.length) throw new Error('No climate data');

      var avgMax = mean(maxT), avgMin = mean(minT);
      var wetShare = rain.length ? rain.filter(function (r) { return r >= 1; }).length / rain.length : 0;
      var avgWind = wind.length ? mean(wind) : 0;

      var band = cfg.bands.find(function (b) { return avgMax < b.upTo; }) || cfg.bands[cfg.bands.length - 1];
      var often = wetShare >= cfg.oftenRainyShare;
      var descriptors = [];
      if (often) descriptors.push('often rainy');
      else if (wetShare >= cfg.sometimesRainyShare) descriptors.push('sometimes rainy');
      if (avgWind >= cfg.windyKmh) descriptors.push('windy');

      var minC = Math.round(avgMin), maxC = Math.round(avgMax);
      return {
        minC: minC, maxC: maxC,
        minF: cToF(avgMin), maxF: cToF(avgMax),
        tempText: range(minC, maxC) + '\u00B0C (' + range(cToF(avgMin), cToF(avgMax)) + '\u00B0F)',
        summary: band.label + (descriptors.length ? ', ' + descriptors.join(' and ') : ''),
        tip: cfg.tips[band.tip][often ? 'wet' : 'dry']
      };
    });
  }

  PackPal.weather = { searchPlaces: searchPlaces, getClimate: getClimate };
})();
