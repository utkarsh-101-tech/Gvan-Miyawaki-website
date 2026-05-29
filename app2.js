/**
 * Gvan | Precision Ecology Dashboard — app.js
 * Handles: Dark mode, Geolocation + Reverse Geocoding, Weather/Climate API,
 *          Soil detection, Ecology Health Index animation, Pie chart animation,
 *          Editable parameter cards, Progress bar, Mobile nav, Notifications.
 */

/* ============================================================
   CONFIG — swap in your real API keys
   ============================================================ */
const CONFIG = {
  // OpenWeatherMap (https://openweathermap.org/api) — free tier works
  OPENWEATHER_KEY: 'c97357f4b982d16cace546a347bdea72',
  // OpenTopoData (free, no key needed) for soil/elevation
  TOPO_API: 'https://api.opentopodata.org/v1/aster30m',
  // Reverse geocoding via Nominatim (free, no key needed)
  GEOCODE_API: 'https://nominatim.openstreetmap.org/reverse',
};

/* ============================================================
   STATE
   ============================================================ */
const state = {
  lat: null,
  lon: null,
  locationName: '',
  soilType: 'Clay-Loam',
  rainfall: '900mm',
  climateZone: 'Tropical Wet & Dry',
  ecologyIndex: 84,
  isDark: false,
};

/* ============================================================
   UTILITIES
   ============================================================ */
function showToast(message, type = 'info') {
  const existing = document.getElementById('gvan-toast');
  if (existing) existing.remove();

  const colors = {
    info: 'bg-primary text-on-primary',
    success: 'bg-secondary text-on-secondary',
    error: 'bg-error text-on-error',
    warning: 'bg-tertiary text-on-tertiary',
  };

  const toast = document.createElement('div');
  toast.id = 'gvan-toast';
  toast.className = `fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] px-6 py-3 rounded-xl shadow-xl
    font-label-md text-label-md flex items-center gap-2 transition-all duration-300 opacity-0 translate-y-4
    ${colors[type] || colors.info}`;
  toast.innerHTML = `<span class="material-symbols-outlined text-base">${type === 'error' ? 'error' : type === 'success' ? 'check_circle' : 'info'}</span>${message}`;
  document.body.appendChild(toast);

  requestAnimationFrame(() => {
    toast.classList.remove('opacity-0', 'translate-y-4');
  });

  setTimeout(() => {
    toast.classList.add('opacity-0', 'translate-y-4');
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

function setLoading(buttonEl, loading, originalText) {
  if (loading) {
    buttonEl.disabled = true;
    buttonEl.innerHTML = `<span class="material-symbols-outlined animate-spin">progress_activity</span> Detecting...`;
  } else {
    buttonEl.disabled = false;
    buttonEl.innerHTML = originalText;
  }
}

/* ============================================================
   DARK MODE TOGGLE
   ============================================================ */
function initDarkMode() {
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const saved = localStorage.getItem('gvan-theme');
  state.isDark = saved ? saved === 'dark' : prefersDark;
  applyTheme();

  // Insert toggle button into header
  const headerActions = document.querySelector('header .flex.items-center.gap-4');
  if (headerActions) {
    const toggleBtn = document.createElement('button');
    toggleBtn.id = 'darkToggle';
    toggleBtn.className = 'material-symbols-outlined text-on-surface-variant hover:text-primary transition-colors';
    toggleBtn.textContent = state.isDark ? 'light_mode' : 'dark_mode';
    toggleBtn.title = 'Toggle dark mode';
    toggleBtn.addEventListener('click', toggleDarkMode);
    headerActions.prepend(toggleBtn);
  }
}

function applyTheme() {
  document.documentElement.classList.toggle('dark', state.isDark);
  const btn = document.getElementById('darkToggle');
  if (btn) btn.textContent = state.isDark ? 'light_mode' : 'dark_mode';
}

function toggleDarkMode() {
  state.isDark = !state.isDark;
  localStorage.setItem('gvan-theme', state.isDark ? 'dark' : 'light');
  applyTheme();
}

/* ============================================================
   MOBILE NAV
   ============================================================ */
function initMobileNav() {
  const header = document.querySelector('header');
  const nav = header.querySelector('nav');
  if (!nav) return;

  // Insert hamburger for mobile
  const menuBtn = document.createElement('button');
  menuBtn.id = 'mobileMenuBtn';
  menuBtn.className = 'material-symbols-outlined text-on-surface-variant hover:text-primary transition-colors md:hidden';
  menuBtn.textContent = 'menu';
  const headerActions = header.querySelector('.flex.items-center.gap-4');
  if (headerActions) headerActions.appendChild(menuBtn);

  // Mobile drawer
  const drawer = document.createElement('div');
  drawer.id = 'mobileDrawer';
  drawer.className = `fixed inset-0 z-40 bg-surface/95 backdrop-blur-sm flex flex-col items-center justify-center gap-lg
    transition-all duration-300 opacity-0 pointer-events-none md:hidden`;
  drawer.innerHTML = `
    <button id="closeDrawer" class="absolute top-6 right-6 material-symbols-outlined text-on-surface-variant text-3xl">close</button>
    ${[...nav.querySelectorAll('a')].map(a =>
      `<a href="${a.href}" class="font-headline-md text-headline-md text-on-surface hover:text-primary transition-colors">${a.textContent}</a>`
    ).join('')}
  `;
  document.body.appendChild(drawer);

  menuBtn.addEventListener('click', () => {
    drawer.classList.remove('opacity-0', 'pointer-events-none');
  });
  drawer.querySelector('#closeDrawer').addEventListener('click', () => {
    drawer.classList.add('opacity-0', 'pointer-events-none');
  });
}

/* ============================================================
   GEOLOCATION + REVERSE GEOCODING
   ============================================================ */
async function reverseGeocode(lat, lon) {
  try {
    const res = await fetch(
      `${CONFIG.GEOCODE_API}?lat=${lat}&lon=${lon}&format=json`,
      { headers: { 'Accept-Language': 'en' } }
    );
    const data = await res.json();
    return data.display_name?.split(',').slice(0, 3).join(', ') || `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
  } catch {
    return `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
  }
}

async function fetchWeatherData(lat, lon) {
  if (CONFIG.OPENWEATHER_KEY === 'c97357f4b982d16cace546a347bdea72') {
    // Demo mode — return simulated data if no key set
    return simulateWeatherData(lat, lon);
  }
  try {
    const res = await fetch(
      `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${CONFIG.OPENWEATHER_KEY}&units=metric`
    );
    const d = await res.json();
    const rainfall = d.rain ? `${Math.round(d.rain['1h'] * 365 * 10)}mm` : deriveRainfallFromCoords(lat, lon);
    const climateZone = deriveClimateZone(lat, d.main?.temp ?? 25);
    return { rainfall, climateZone, temp: d.main?.temp, humidity: d.main?.humidity };
  } catch {
    return simulateWeatherData(lat, lon);
  }
}

function deriveRainfallFromCoords(lat, lon) {
  // Very rough heuristic based on latitude belt
  const absLat = Math.abs(lat);
  if (absLat < 10) return '2200mm';
  if (absLat < 23) return '1400mm';
  if (absLat < 35) return '900mm';
  if (absLat < 50) return '650mm';
  return '400mm';
}

function deriveClimateZone(lat, temp) {
  const absLat = Math.abs(lat);
  if (absLat < 10) return 'Tropical Rainforest';
  if (absLat < 23) return temp > 22 ? 'Tropical Wet & Dry' : 'Semi-Arid';
  if (absLat < 35) return 'Mediterranean / Subtropical';
  if (absLat < 55) return 'Temperate Oceanic';
  return 'Continental / Boreal';
}

function simulateWeatherData(lat, lon) {
  return {
    rainfall: deriveRainfallFromCoords(lat, lon),
    climateZone: deriveClimateZone(lat, 22),
    temp: null,
    humidity: null,
  };
}

async function fetchSoilType(lat, lon) {
  // Use a static heuristic; a real integration would call SoilGrids REST API
  // SoilGrids: https://rest.soilgrids.org/soilgrids/v2.0/properties/query
  const soilOptions = [
    'Clay-Loam', 'Sandy Loam', 'Silty Clay', 'Loamy Sand',
    'Black Cotton', 'Red Laterite', 'Alluvial', 'Peat',
  ];
  // Deterministic pseudo-selection from coordinates
  const idx = Math.abs(Math.round((lat * 7 + lon * 3))) % soilOptions.length;
  return soilOptions[idx];
}

function calculateEcologyIndex(rainfall, climateZone, soilType) {
  let score = 60;
  // Rainfall scoring
  const mm = parseInt(rainfall);
  if (mm > 1800) score += 20;
  else if (mm > 1000) score += 15;
  else if (mm > 600) score += 8;
  else score += 2;

  // Climate bonus
  if (climateZone.includes('Tropical')) score += 10;
  else if (climateZone.includes('Temperate')) score += 6;
  else score += 3;

  // Soil bonus
  if (['Clay-Loam', 'Alluvial', 'Black Cotton'].includes(soilType)) score += 8;
  else if (['Silty Clay', 'Loamy Sand'].includes(soilType)) score += 4;

  return Math.min(score, 99);
}

/* ============================================================
   UPDATE DASHBOARD UI
   ============================================================ */
function updateParamCard(labelText, value) {
  const cards = document.querySelectorAll('.glass-card');
  for (const card of cards) {
    const label = card.querySelector('p');
    const heading = card.querySelector('h3');
    if (label && heading && label.textContent.trim() === labelText) {
      heading.textContent = value;
      heading.classList.add('animate-pulse');
      setTimeout(() => heading.classList.remove('animate-pulse'), 1200);
      return;
    }
  }
}

function updateEcologyIndex(index) {
  state.ecologyIndex = index;
  const indexEl = document.querySelector('.bg-primary .font-headline-lg');
  const barEl = document.querySelector('.bg-primary .bg-primary-fixed');
  if (indexEl) {
    animateCounter(indexEl, parseInt(indexEl.textContent) || 0, index, 1200);
  }
  if (barEl) {
    barEl.style.transition = 'width 1.5s cubic-bezier(0.4,0,0.2,1)';
    barEl.style.width = `${index}%`;
  }
}

function animateCounter(el, from, to, duration) {
  const start = performance.now();
  function step(now) {
    const progress = Math.min((now - start) / duration, 1);
    const ease = 1 - Math.pow(1 - progress, 3);
    el.textContent = `${Math.round(from + (to - from) * ease)}%`;
    if (progress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

/* ============================================================
   LEAFLET MAP
   ============================================================ */
let gvanMap = null;
let gvanMarker = null;
let gvanCircle = null;

function initMap(lat = 20.5937, lon = 78.9629, zoom = 5) {
  if (gvanMap) return; // already initialised

  // Custom green tile layer (CartoDB Positron — clean, neutral)
  gvanMap = L.map('gvan-map', {
    center: [lat, lon],
    zoom,
    zoomControl: true,
    scrollWheelZoom: true,
  });

  // Tile layer — light, nature-friendly style
  L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; <a href="https://carto.com/">CARTO</a>',
    subdomains: 'abcd',
    maxZoom: 19,
  }).addTo(gvanMap);

  // Custom SVG marker
  const svgIcon = L.divIcon({
    className: 'gvan-pin',
    html: `<span class="material-symbols-outlined" style="font-size:40px;color:#56642b;font-variation-settings:'FILL' 1;filter:drop-shadow(0 2px 6px rgba(45,59,45,0.35));">location_on</span>`,
    iconAnchor: [20, 40],
    popupAnchor: [0, -42],
  });

  gvanMarker = L.marker([lat, lon], { icon: svgIcon }).addTo(gvanMap);
  gvanCircle = L.circle([lat, lon], {
    radius: 8000,
    color: '#56642b',
    fillColor: '#8a9a5b',
    fillOpacity: 0.12,
    weight: 1.5,
  }).addTo(gvanMap);

  // Click on map to set location
  gvanMap.on('click', async (e) => {
    const { lat, lng } = e.latlng;
    state.lat = lat;
    state.lon = lng;
    moveMapPin(lat, lng);
    showToast('Fetching data for selected location…', 'info');
    const [name, weather, soil] = await Promise.all([
      reverseGeocode(lat, lng),
      fetchWeatherData(lat, lng),
      fetchSoilType(lat, lng),
    ]);
    state.soilType = soil;
    state.rainfall = weather.rainfall;
    state.climateZone = weather.climateZone;
    const idx = calculateEcologyIndex(state.rainfall, state.climateZone, state.soilType);
    updateParamCard('Soil Type', soil);
    updateParamCard('Annual Rainfall', weather.rainfall);
    updateParamCard('Climate Zone', weather.climateZone);
    updateEcologyIndex(idx);
    animatePieChart(idx);
    updateLocationBadge(name);
    updateOptimizationProgress(100);
    showToast(`Location: ${name}`, 'success');
  });
}

function moveMapPin(lat, lon) {
  if (!gvanMap) return;
  gvanMap.flyTo([lat, lon], 12, { duration: 1.4 });
  gvanMarker.setLatLng([lat, lon]);
  gvanCircle.setLatLng([lat, lon]);
}

function updateLocationPin(name) {
  state.locationName = name;
  updateLocationBadge(name);
  if (state.lat && state.lon) moveMapPin(state.lat, state.lon);
}

function updateLocationBadge(name) {
  state.locationName = name;
  const mapWrapper = document.querySelector('.col-span-12.lg\\:col-span-8');
  if (!mapWrapper) return;
  let badge = document.getElementById('locationBadge');
  if (!badge) {
    badge = document.createElement('div');
    badge.id = 'locationBadge';
    badge.className = 'absolute bottom-4 right-4 z-[500] bg-white/90 backdrop-blur px-4 py-2 rounded-xl organic-shadow border border-outline-variant/20 max-w-xs pointer-events-none';
    mapWrapper.appendChild(badge);
  }
  badge.innerHTML = `
    <span class="font-label-md text-label-md text-on-surface flex items-center gap-2">
      <span class="material-symbols-outlined text-primary" style="font-size:16px;font-variation-settings:'FILL' 1;">place</span>
      ${name}
    </span>
  `;
}

function updateOptimizationProgress(value) {
  const bar = document.getElementById('progressFill');
  if (bar) {
    bar.style.transition = 'width 2s cubic-bezier(0.4,0,0.2,1)';
    bar.style.width = `${value}%`;
  }
  const label = document.querySelector('.font-label-md.text-on-surface-variant');
  if (label && label.textContent.includes('Optimization')) {
    label.textContent = value >= 100 ? 'Optimization complete ✓' : `Optimization in progress... ${value}%`;
  }
}

/* ============================================================
   MAIN LOCATION DETECT FLOW
   ============================================================ */
async function handleDetectLocation() {
  const btn = document.querySelector('button:has(.material-symbols-outlined)') ||
    [...document.querySelectorAll('button')].find(b => b.textContent.includes('Detect Current Location'));
  if (!btn) return;

  const originalHTML = btn.innerHTML;
  setLoading(btn, true, originalHTML);
  showToast('Requesting GPS signal…', 'info');

  if (!navigator.geolocation) {
    showToast('Geolocation not supported by your browser.', 'error');
    setLoading(btn, false, originalHTML);
    return;
  }

  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      state.lat = pos.coords.latitude;
      state.lon = pos.coords.longitude;

      showToast('Location acquired — fetching environmental data…', 'info');
      updateOptimizationProgress(30);

      // Run all API calls in parallel
      const [locationName, weatherData, soilType] = await Promise.all([
        reverseGeocode(state.lat, state.lon),
        fetchWeatherData(state.lat, state.lon),
        fetchSoilType(state.lat, state.lon),
      ]);

      // Update state
      state.soilType = soilType;
      state.rainfall = weatherData.rainfall;
      state.climateZone = weatherData.climateZone;
      const ecology = calculateEcologyIndex(state.rainfall, state.climateZone, state.soilType);

      // Update UI
      updateLocationPin(locationName);
      updateParamCard('Soil Type', soilType);
      updateParamCard('Annual Rainfall', weatherData.rainfall);
      updateParamCard('Climate Zone', weatherData.climateZone);
      updateEcologyIndex(ecology);
      updateOptimizationProgress(100);
      animatePieChart(ecology);

      setLoading(btn, false, originalHTML);
      showToast(`Location set: ${locationName}`, 'success');
    },
    (err) => {
      const messages = {
        1: 'Location permission denied. Please allow access in browser settings.',
        2: 'GPS signal unavailable. Try again outdoors.',
        3: 'Location request timed out.',
      };
      showToast(messages[err.code] || 'Could not retrieve location.', 'error');
      setLoading(btn, false, originalHTML);
      updateOptimizationProgress(65);
    },
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
  );
}

/* ============================================================
   PIE / DONUT CHART ANIMATION
   ============================================================ */
function animatePieChart(ecologyScore) {
  const circles = document.querySelectorAll('svg circle');
  if (!circles.length) return;

  // Recalculate layer percentages based on ecology score
  const CIRCUMFERENCE = 251.2;
  const layers = [
    { el: circles[0], pct: 0.40 + (ecologyScore - 50) * 0.002 },  // Canopy
    { el: circles[1], pct: 0.28 },                                  // Tree
    { el: circles[2], pct: 0.20 },                                  // Sub-canopy
    { el: circles[3], pct: 0.12 },                                  // Shrub
  ];

  let cumulative = 0;
  layers.forEach(({ el, pct }, i) => {
    const arcLen = CIRCUMFERENCE * Math.min(pct, 1 - cumulative);
    const offset = CIRCUMFERENCE - cumulative * CIRCUMFERENCE;
    el.style.transition = `stroke-dasharray 1.2s ease ${i * 0.15}s, stroke-dashoffset 1.2s ease ${i * 0.15}s`;
    el.setAttribute('stroke-dasharray', `${arcLen} ${CIRCUMFERENCE - arcLen}`);
    el.setAttribute('stroke-dashoffset', offset);
    cumulative += pct;
  });

  // Update center label
  const centerLabel = document.querySelector('svg + div .font-headline-md');
  if (centerLabel) {
    centerLabel.textContent = layers.filter(l => l.pct > 0).length;
  }
}

/* ============================================================
   EDITABLE PARAMETER CARDS
   ============================================================ */
function initEditableCards() {
  const editableMap = {
    'Soil Type': ['Clay-Loam', 'Sandy Loam', 'Silty Clay', 'Loamy Sand', 'Black Cotton', 'Red Laterite', 'Alluvial', 'Peat'],
    'Annual Rainfall': ['200mm', '400mm', '600mm', '900mm', '1200mm', '1600mm', '2000mm+'],
    'Climate Zone': ['Tropical Rainforest', 'Tropical Wet & Dry', 'Semi-Arid', 'Arid/Desert', 'Mediterranean / Subtropical', 'Temperate Oceanic', 'Continental / Boreal'],
  };

  document.querySelectorAll('.glass-card').forEach(card => {
    const editIcon = card.querySelector('.material-symbols-outlined');
    const labelEl = card.querySelector('p');
    const valueEl = card.querySelector('h3');
    if (!editIcon || !labelEl || !valueEl) return;

    const fieldName = labelEl.textContent.trim();
    const options = editableMap[fieldName];
    if (!options) return;

    card.style.cursor = 'pointer';
    card.addEventListener('click', () => openEditDropdown(card, fieldName, valueEl, options));
  });
}

function openEditDropdown(card, fieldName, valueEl, options) {
  // Remove existing dropdowns
  document.querySelectorAll('.gvan-dropdown').forEach(d => d.remove());

  const dropdown = document.createElement('div');
  dropdown.className = 'gvan-dropdown absolute z-50 bg-surface-container-lowest border border-outline-variant/20 rounded-xl shadow-xl overflow-hidden min-w-[200px]';
  dropdown.style.top = `${card.getBoundingClientRect().bottom + window.scrollY + 4}px`;
  dropdown.style.left = `${card.getBoundingClientRect().left + window.scrollX}px`;

  options.forEach(opt => {
    const item = document.createElement('button');
    item.className = `w-full text-left px-md py-sm font-body-sm text-body-sm text-on-surface hover:bg-primary-container/20 transition-colors flex items-center gap-2 ${opt === valueEl.textContent ? 'bg-primary-container/30 font-label-md text-label-md' : ''}`;
    item.innerHTML = `${opt === valueEl.textContent ? '<span class="material-symbols-outlined text-primary text-sm">check</span>' : '<span class="w-4 inline-block"></span>'} ${opt}`;
    item.addEventListener('click', (e) => {
      e.stopPropagation();
      valueEl.textContent = opt;
      state[fieldName === 'Soil Type' ? 'soilType' : fieldName === 'Annual Rainfall' ? 'rainfall' : 'climateZone'] = opt;
      const newIndex = calculateEcologyIndex(state.rainfall, state.climateZone, state.soilType);
      updateEcologyIndex(newIndex);
      animatePieChart(newIndex);
      updateOptimizationProgress(Math.round(60 + newIndex * 0.4));
      dropdown.remove();
      showToast(`${fieldName} updated to ${opt}`, 'success');
    });
    dropdown.appendChild(item);
  });

  document.body.appendChild(dropdown);

  // Close on outside click
  setTimeout(() => {
    document.addEventListener('click', () => dropdown.remove(), { once: true });
  }, 0);
}

/* ============================================================
   PROGRESS BAR — initial animation
   ============================================================ */
function initProgressBar() {
  window.addEventListener('load', () => {
    const bar = document.getElementById('progressFill');
    if (bar) {
      bar.style.width = '0%';
      setTimeout(() => {
        bar.style.transition = 'width 1.8s cubic-bezier(0.4,0,0.2,1)';
        bar.style.width = '65%';
      }, 400);
    }
  });
}

/* ============================================================
   BUTTON MICRO-INTERACTIONS
   ============================================================ */
function initButtonEffects() {
  document.querySelectorAll('button').forEach(btn => {
    btn.addEventListener('mousedown', () => btn.classList.add('scale-95'));
    btn.addEventListener('mouseup', () => btn.classList.remove('scale-95'));
    btn.addEventListener('mouseleave', () => btn.classList.remove('scale-95'));
  });
}

/* ============================================================
   SCROLL REVEAL — fade-in cards on scroll
   ============================================================ */
function initScrollReveal() {
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('opacity-100', 'translate-y-0');
          entry.target.classList.remove('opacity-0', 'translate-y-4');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1 }
  );

  document.querySelectorAll('.glass-card, .col-span-12').forEach((el, i) => {
    el.style.transitionDelay = `${i * 60}ms`;
    el.classList.add('opacity-0', 'translate-y-4', 'transition-all', 'duration-500');
    observer.observe(el);
  });
}

/* ============================================================
   DETECT LOCATION BUTTON — wire up
   ============================================================ */
function initDetectButton() {
  const btn = [...document.querySelectorAll('button')].find(b =>
    b.textContent.includes('Detect Current Location')
  );
  if (btn) {
    btn.addEventListener('click', handleDetectLocation);
  }
}

/* ============================================================
   NAV ACTIVE STATE
   ============================================================ */
function initNavHighlight() {
  const links = document.querySelectorAll('header nav a');
  links.forEach(link => {
    link.addEventListener('click', function (e) {
      links.forEach(l => {
        l.classList.remove('text-primary', 'border-b-2', 'border-primary', 'opacity-80');
        l.classList.add('text-on-surface-variant');
      });
      this.classList.add('text-primary', 'border-b-2', 'border-primary', 'opacity-80');
      this.classList.remove('text-on-surface-variant');
    });
  });
}

/* ============================================================
   SPECIES CARDS — hover detail popup
   ============================================================ */
const SPECIES_DETAILS = {
  'Neem': { latin: 'Azadirachta indica', benefit: 'Air purification, pest deterrent', water: 'Low', growth: 'Fast' },
  'Wild Guava': { latin: 'Psidium guajava', benefit: 'Wildlife food source, erosion control', water: 'Medium', growth: 'Moderate' },
  'Ficus': { latin: 'Ficus benghalensis', benefit: 'Carbon sequestration, biodiversity', water: 'Medium', growth: 'Moderate' },
  'Bamboo': { latin: 'Bambusa vulgaris', benefit: 'Soil stabilization, biomass', water: 'High', growth: 'Very Fast' },
};

function initSpeciesCards() {
  document.querySelectorAll('.grid.grid-cols-2 > div').forEach(card => {
    const name = card.querySelector('h5')?.textContent.trim();
    const info = SPECIES_DETAILS[name];
    if (!info) return;

    card.setAttribute('title', `${info.latin} — ${info.benefit}`);
    card.classList.add('cursor-pointer', 'relative', 'overflow-visible');

    card.addEventListener('mouseenter', () => showSpeciesPopup(card, name, info));
    card.addEventListener('mouseleave', () => document.querySelectorAll('.species-popup').forEach(p => p.remove()));
  });
}

function showSpeciesPopup(card, name, info) {
  const popup = document.createElement('div');
  popup.className = 'species-popup absolute z-50 bg-surface-container-lowest border border-outline-variant/20 rounded-xl shadow-xl p-md min-w-[220px] text-left';
  popup.style.top = '-4px';
  popup.style.left = 'calc(100% + 8px)';
  popup.innerHTML = `
    <p class="font-label-md text-label-md text-on-surface mb-xs">${name}</p>
    <p class="font-body-sm text-body-sm text-on-surface-variant italic mb-sm">${info.latin}</p>
    <div class="flex flex-col gap-xs">
      <span class="font-body-sm text-body-sm text-on-surface">🌱 ${info.benefit}</span>
      <span class="font-body-sm text-body-sm text-on-surface">💧 Water: ${info.water}</span>
      <span class="font-body-sm text-body-sm text-on-surface">⚡ Growth: ${info.growth}</span>
    </div>
  `;
  card.appendChild(popup);
}

/* ============================================================
   INIT
   ============================================================ */
document.addEventListener('DOMContentLoaded', () => {
  initDarkMode();
  initMobileNav();
  initProgressBar();
  initButtonEffects();
  initDetectButton();
  initEditableCards();
  initNavHighlight();
  initSpeciesCards();
  initScrollReveal();
  animatePieChart(state.ecologyIndex);
  // Init map after a short tick so the container has rendered dimensions
  setTimeout(() => initMap(), 100);
});
