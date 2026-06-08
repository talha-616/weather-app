/*
  Weather App
  - Fetches current weather from OpenWeatherMap
  - City search + optional geolocation
  - Dynamic theming: condition + day/night

  Notes:
  - This is a static app meant for Netlify/Vercel.
  - API key is stored in localStorage (client-side). If you need to keep your key private,
    use a serverless function/proxy instead.
*/

'use strict';

const API_BASE = 'https://api.openweathermap.org/data/2.5/weather';
const ICON_BASE = 'https://openweathermap.org/img/wn/';

const el = {
  searchForm: document.getElementById('searchForm'),
  cityInput: document.getElementById('cityInput'),
  useLocationBtn: document.getElementById('useLocationBtn'),
  status: document.getElementById('status'),

  weatherCard: document.getElementById('weatherCard'),
  locationName: document.getElementById('locationName'),
  conditionText: document.getElementById('conditionText'),
  temp: document.getElementById('temp'),
  humidity: document.getElementById('humidity'),
  wind: document.getElementById('wind'),
  feelsLike: document.getElementById('feelsLike'),
  visibility: document.getElementById('visibility'),
  metaLine: document.getElementById('metaLine'),
  weatherIcon: document.getElementById('weatherIcon'),
};

let inflight = null;

function getApiKeyInfo() {
  const runtimeKey = (globalThis?.__OWM_API_KEY || '').trim();
  return { key: runtimeKey, source: 'config.js' };
}

function setStatus(message, kind = 'info') {
  el.status.textContent = message;
  el.status.classList.toggle('error', kind === 'error');
}

function setLoading(isLoading) {
  el.searchForm.querySelector('button[type="submit"]').disabled = isLoading;
  el.useLocationBtn.disabled = isLoading;
  if (isLoading) setStatus('Loading…');
}

function toTitleCase(value) {
  return String(value)
    .split(' ')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function formatTempC(value) {
  const rounded = Math.round(value);
  return `${rounded}°C`;
}

function formatWindKmh(speedMps) {
  const kmh = speedMps * 3.6;
  return `${Math.round(kmh)} km/h`;
}

function formatVisibility(meters) {
  if (typeof meters !== 'number') return '—';
  if (meters >= 1000) return `${(meters / 1000).toFixed(1)} km`;
  return `${meters} m`;
}

function computeIsDay(data) {
  // OpenWeatherMap returns times in UTC seconds, but sunrise/sunset are also UTC seconds.
  // Comparing with dt is safe without timezone conversion.
  const now = data?.dt;
  const sunrise = data?.sys?.sunrise;
  const sunset = data?.sys?.sunset;
  if (!now || !sunrise || !sunset) return true;
  return now >= sunrise && now < sunset;
}

// Theme is intentionally fixed (sky-blue) in CSS.

function setIcon(iconCode, altText) {
  el.weatherIcon.classList.remove('loaded');
  el.weatherIcon.alt = altText || '';

  if (!iconCode) {
    el.weatherIcon.removeAttribute('src');
    return;
  }

  const url = `${ICON_BASE}${iconCode}@2x.png`;
  el.weatherIcon.src = url;
  el.weatherIcon.onload = () => el.weatherIcon.classList.add('loaded');
  el.weatherIcon.onerror = () => {
    // If icon fails, don't block the rest of the UI.
    el.weatherIcon.classList.remove('loaded');
  };
}

function buildUrl(params, apiKey) {
  const url = new URL(API_BASE);
  url.searchParams.set('appid', apiKey);
  url.searchParams.set('units', 'metric');

  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && String(v).trim() !== '') {
      url.searchParams.set(k, String(v));
    }
  });

  return url.toString();
}

async function fetchWeather(params) {
  const { key: apiKey, source } = getApiKeyInfo();
  if (!apiKey) {
    throw new Error('Missing API key. Set window.__OWM_API_KEY in config.js.');
  }

  if (inflight) {
    inflight.abort();
  }
  inflight = new AbortController();

  const url = buildUrl(params, apiKey);

  const res = await fetch(url, { signal: inflight.signal });

  // OpenWeatherMap returns JSON even for errors.
  const data = await res.json().catch(() => null);

  if (!res.ok) {
    const code = data?.cod;
    const message = data?.message;
    const pretty = message ? toTitleCase(message) : 'API request failed';

    if (code === '404') {
      throw new Error('City not found. Check the spelling and try again.');
    }

    if (res.status === 401) {
      const raw = String(message || '').toLowerCase();
      if (raw.includes('not activated')) {
        throw new Error(
          'API key not activated yet. OpenWeatherMap keys can take a little time to activate—wait a bit and try again.'
        );
      }

      // Show the provider's message when available.
      if (message) {
        throw new Error(`API auth error (${source}): ${message}`);
      }
      throw new Error(`Invalid API key (${source}). Open settings and update your key.`);
    }

    throw new Error(pretty);
  }

  return data;
}

function renderWeather(data) {
  const weather = data?.weather?.[0] || {};
  const main = data?.main || {};
  const wind = data?.wind || {};

  const name = data?.name || '—';
  const country = data?.sys?.country ? `, ${data.sys.country}` : '';
  const description = weather?.description ? toTitleCase(weather.description) : '—';
  const weatherMain = weather?.main || '—';

  el.locationName.textContent = `${name}${country}`;
  el.conditionText.textContent = description;
  el.temp.textContent = typeof main.temp === 'number' ? formatTempC(main.temp) : '—';

  el.humidity.textContent = typeof main.humidity === 'number' ? `${main.humidity}%` : '—';
  el.wind.textContent = typeof wind.speed === 'number' ? formatWindKmh(wind.speed) : '—';
  el.feelsLike.textContent = typeof main.feels_like === 'number' ? formatTempC(main.feels_like) : '—';
  el.visibility.textContent = formatVisibility(data?.visibility);

  setIcon(weather?.icon, `${description} icon`);

  const updated = new Date((data.dt || Date.now() / 1000) * 1000);
  const updatedText = updated.toLocaleString(undefined, {
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

  el.metaLine.textContent = `${weatherMain} • Updated ${updatedText}`;

  el.weatherCard.hidden = false;
  setStatus('');
}

async function runCitySearch(city) {
  setLoading(true);
  try {
    const data = await fetchWeather({ q: city });
    renderWeather(data);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Something went wrong.';
    setStatus(msg, 'error');
  } finally {
    setLoading(false);
  }
}

async function runGeoSearch() {
  const apiKey = getApiKeyInfo().key;
  if (!apiKey) {
    setStatus('Missing API key. Set window.__OWM_API_KEY in config.js.', 'error');
    return;
  }

  // Geolocation requires a secure context in modern browsers (HTTPS or localhost).
  if (!window.isSecureContext) {
    setStatus('Use location works only on HTTPS (or localhost).', 'error');
    return;
  }

  if (!('geolocation' in navigator)) {
    setStatus('Geolocation is not supported by this browser.', 'error');
    return;
  }

  setLoading(true);
  setStatus('Requesting location permission…');

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      try {
        const { latitude, longitude } = pos.coords;
        setStatus('Fetching weather for your location…');
        const data = await fetchWeather({ lat: latitude, lon: longitude });
        renderWeather(data);

        // Mirror detected city in the search box (nice UX).
        if (data?.name) {
          el.cityInput.value = data.name;
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to fetch weather.';
        setStatus(msg, 'error');
      } finally {
        setLoading(false);
      }
    },
    (err) => {
      setLoading(false);
      if (err?.code === 1) {
        setStatus('Location permission denied. You can still search by city.', 'error');
        return;
      }
      setStatus('Unable to get your location. Try city search instead.', 'error');
    },
    { enableHighAccuracy: false, timeout: 10000, maximumAge: 60_000 }
  );
}

// Events
el.searchForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const city = el.cityInput.value.trim();
  if (!city) return;

  await runCitySearch(city);
});

el.useLocationBtn.addEventListener('click', () => {
  runGeoSearch();
});

// Initial UI state
(function init() {
  if (!getApiKeyInfo().key) {
    setStatus('Missing API key. Set window.__OWM_API_KEY in config.js.', 'error');
  } else {
    setStatus('Search for a city or use your location.');
  }

  // Optional: support demo links like /?city=London
  try {
    const params = new URLSearchParams(window.location.search);
    const city = (params.get('city') || '').trim();
    if (city) {
      el.cityInput.value = city;
      runCitySearch(city).catch((err) => {
        const msg = err instanceof Error ? err.message : 'Something went wrong.';
        setStatus(msg, 'error');
      });
    }
  } catch {
    // Ignore malformed URLs.
  }
})();
