import { AIRPORTS, BLOG_ARTICLES, DESTINATIONS, EVISA_COUNTRIES, I18N, LEGAL_DOCS } from './data.js';

const STORAGE_KEY = 'wijhati_agency_settings_v2';

const state = {
  mode: 'flights', // 'flights' | 'hotels'
  tripType: 'roundtrip', // 'oneway' | 'roundtrip'
  sort: 'cheapest', // 'cheapest' | 'fastest' | 'best'
  directOnly: false,
  airlineFilter: 'all',
  timeFilter: 'all',
  travelers: {
    adults: 2,
    children: 0,
    rooms: 1,
  },
  results: [],
  lastQuery: null,
  settings: {
    whatsappNumber: '212600000000',
    currency: 'EUR',
    markupPercent: 0,
  },
};

const el = {
  tabFlights: document.getElementById('tab-flights'),
  tabHotels: document.getElementById('tab-hotels'),
  tripTypeSwitcher: document.getElementById('trip-type-switcher'),
  tabOneWay: document.getElementById('tab-oneway'),
  tabRoundTrip: document.getElementById('tab-roundtrip'),
  searchForm: document.getElementById('travel-search-form'),
  fieldOrigin: document.getElementById('field-origin'),
  swapAirportsBtn: document.getElementById('swap-airports-btn'),
  inputOrigin: document.getElementById('input-origin'),
  originSuggestions: document.getElementById('origin-suggestions'),
  inputDestination: document.getElementById('input-destination'),
  destSuggestions: document.getElementById('destination-suggestions'),
  labelCheckin: document.getElementById('label-checkin'),
  inputCheckin: document.getElementById('input-checkin'),
  fieldCheckout: document.getElementById('field-checkout'),
  dividerCheckout: document.getElementById('divider-checkout'),
  labelCheckout: document.getElementById('label-checkout'),
  inputCheckout: document.getElementById('input-checkout'),
  inputTravelers: document.getElementById('input-travelers'),
  travelersTrigger: document.getElementById('travelers-trigger'),
  travelersSummaryText: document.getElementById('travelers-summary-text'),
  travelersPopover: document.getElementById('travelers-popover'),
  stepperRoomsRow: document.getElementById('stepper-rooms-row'),
  stepperAdultsVal: document.getElementById('stepper-adults-val'),
  stepperChildrenVal: document.getElementById('stepper-children-val'),
  stepperRoomsVal: document.getElementById('stepper-rooms-val'),
  travelersDoneBtn: document.getElementById('travelers-done-btn'),
  searchSubmitLabel: document.getElementById('search-submit-label'),

  stickySearchSummary: document.getElementById('sticky-search-summary'),
  stickySummaryRoute: document.getElementById('sticky-summary-route'),
  stickySummaryMeta: document.getElementById('sticky-summary-meta'),
  stickyModifyBtn: document.getElementById('sticky-modify-btn'),

  resultsSection: document.getElementById('results-section'),
  resultsTitle: document.getElementById('results-title'),
  resultsSubtitle: document.getElementById('results-subtitle'),
  resultsSourceBadge: document.getElementById('results-source-badge'),
  resultsGrid: document.getElementById('results-grid'),
  sortCheapest: document.getElementById('sort-cheapest'),
  sortFastest: document.getElementById('sort-fastest'),
  sortBest: document.getElementById('sort-best'),
  filterDirect: document.getElementById('filter-direct'),
  filterAirline: document.getElementById('filter-airline'),
  filterTime: document.getElementById('filter-time'),
  closeResultsBtn: document.getElementById('close-results-btn'),

  heroCtaBtn: document.getElementById('hero-cta-btn'),
  headerSearchBtn: document.getElementById('header-search-btn'),
  offerBookBtn: document.getElementById('offer-book-btn'),
  viewAllDestBtn: document.getElementById('view-all-dest-btn'),
  viewAllArticlesBtn: document.getElementById('view-all-articles-btn'),
  footerWhatsappBtn: document.getElementById('footer-whatsapp-btn'),
  footerSettingsLockBtn: document.getElementById('footer-settings-lock-btn'),

  menuDrawerBtn: document.getElementById('menu-drawer-btn'),
  closeDrawerBtn: document.getElementById('close-drawer-btn'),
  drawerBackdrop: document.getElementById('drawer-backdrop'),
  settingsDrawer: document.getElementById('settings-drawer'),
  drawerNavPanel: document.getElementById('drawer-nav-panel'),
  drawerSettingsPanel: document.getElementById('drawer-settings-panel'),
  drawerSettingsDivider: document.getElementById('drawer-settings-divider'),
  settingWhatsapp: document.getElementById('setting-whatsapp'),
  settingCurrency: document.getElementById('setting-currency'),
  settingMarkup: document.getElementById('setting-markup'),
  saveSettingsBtn: document.getElementById('save-settings-btn'),

  modalBackdrop: document.getElementById('modal-backdrop'),
  modalTitle: document.getElementById('modal-title'),
  modalBody: document.getElementById('modal-body'),
  closeModalBtn: document.getElementById('close-modal-btn'),
};

function formatDateOffset(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatPrice(baseAmount, currency) {
  const markup = Number(state.settings.markupPercent) || 0;
  const finalAmount = Math.round(Number(baseAmount || 0) * (1 + markup / 100));
  const symbols = { EUR: '€', USD: '$', MAD: 'MAD ' };
  const symbol = symbols[currency] || `${currency} `;
  return {
    finalAmount,
    formatted: currency === 'MAD' ? `${finalAmount} MAD` : `${symbol}${finalAmount}`,
  };
}

function formatMadEquiv(finalAmount, currency) {
  if (currency === 'MAD') return '';
  const rates = { EUR: 10.85, USD: 9.95 };
  const rate = rates[currency];
  if (!rate) return '';
  const mad = Math.round(finalAmount * rate);
  return `≈ ${mad.toLocaleString('en-US')} MAD`;
}

function formatDuration(minutes) {
  const m = Number(minutes) || 0;
  const hrs = Math.floor(m / 60);
  const rem = m % 60;
  return `${hrs}h ${rem}m`;
}

function buildWhatsappUrl(message) {
  const num = (state.settings.whatsappNumber || '212600000000').replace(/\D/g, '');
  return `https://wa.me/${num}?text=${encodeURIComponent(message)}`;
}

function applyLanguage() {
  document.documentElement.lang = 'en';
  document.documentElement.dir = 'ltr';

  const dict = I18N.en;
  document.querySelectorAll('[data-i18n]').forEach((node) => {
    const key = node.getAttribute('data-i18n');
    if (dict[key]) {
      if (key === 'heroTitle' || key === 'popDestTitle') {
        node.innerHTML = dict[key];
      } else {
        node.textContent = dict[key];
      }
    }
  });

  el.searchSubmitLabel.textContent =
    state.mode === 'flights' ? dict.searchFlights : dict.searchHotels;
}

function syncFooterWhatsapp() {
  const msg = 'Hello Wijhati concierge, I would like assistance planning a trip.';
  el.footerWhatsappBtn.href = buildWhatsappUrl(msg);
}

async function initSettings() {
  try {
    const res = await fetch('/api/config');
    if (res.ok) {
      const cfg = await res.json();
      state.settings.whatsappNumber = cfg.whatsappNumber || state.settings.whatsappNumber;
      state.settings.currency = cfg.defaultCurrency || state.settings.currency;
      state.settings.markupPercent = cfg.defaultMarkup ?? state.settings.markupPercent;
    }
  } catch {
    // Keep defaults if offline
  }

  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      state.settings = { ...state.settings, ...parsed };
    }
  } catch {
    // Ignore invalid storage
  }

  el.settingWhatsapp.value = state.settings.whatsappNumber;
  el.settingCurrency.value = state.settings.currency;
  el.settingMarkup.value = state.settings.markupPercent;

  applyLanguage();
  syncFooterWhatsapp();
}

function syncDateVisibility() {
  const isFlights = state.mode === 'flights';
  const showSecondDate = !isFlights || state.tripType === 'roundtrip';

  el.fieldCheckout.classList.toggle('hidden', !showSecondDate);
  el.dividerCheckout.classList.toggle('hidden', !showSecondDate);

  if (el.labelCheckin) {
    el.labelCheckin.textContent = isFlights ? 'Departure' : 'Check In';
  }
  if (el.labelCheckout) {
    el.labelCheckout.textContent = isFlights ? 'Return' : 'Check Out';
  }
}

function updateTravelersDisplay() {
  const { adults, children, rooms } = state.travelers;
  const parts = [`${adults} Adult${adults > 1 ? 's' : ''}`];
  if (children > 0) parts.push(`${children} Child${children > 1 ? 'ren' : ''}`);
  if (state.mode === 'hotels') parts.push(`${rooms} Room${rooms > 1 ? 's' : ''}`);
  const label = parts.join(', ');
  if (el.travelersSummaryText) el.travelersSummaryText.textContent = label;
  if (el.inputTravelers) el.inputTravelers.value = label;
  if (el.stepperAdultsVal) el.stepperAdultsVal.textContent = String(adults);
  if (el.stepperChildrenVal) el.stepperChildrenVal.textContent = String(children);
  if (el.stepperRoomsVal) el.stepperRoomsVal.textContent = String(rooms);
}

function setMode(mode) {
  state.mode = mode;
  const isFlights = mode === 'flights';

  el.tabFlights.classList.toggle('active', isFlights);
  el.tabFlights.setAttribute('aria-selected', String(isFlights));
  el.tabHotels.classList.toggle('active', !isFlights);
  el.tabHotels.setAttribute('aria-selected', String(!isFlights));

  el.tripTypeSwitcher?.classList.toggle('hidden', !isFlights);
  el.fieldOrigin.classList.toggle('hidden', !isFlights);
  el.swapAirportsBtn?.classList.toggle('hidden', !isFlights);
  el.sortFastest?.classList.toggle('hidden', !isFlights);
  el.filterDirect?.classList.toggle('hidden', !isFlights);
  el.filterAirline?.classList.toggle('hidden', !isFlights);
  el.filterTime?.classList.toggle('hidden', !isFlights);
  el.stepperRoomsRow?.classList.toggle('hidden', isFlights);

  updateTravelersDisplay();
  syncDateVisibility();

  const dict = I18N.en;
  el.searchSubmitLabel.textContent = isFlights ? dict.searchFlights : dict.searchHotels;
}

function setTripType(tripType) {
  state.tripType = tripType;
  const isRound = tripType === 'roundtrip';
  el.tabOneWay?.classList.toggle('active', !isRound);
  el.tabOneWay?.setAttribute('aria-pressed', String(!isRound));
  el.tabRoundTrip?.classList.toggle('active', isRound);
  el.tabRoundTrip?.setAttribute('aria-pressed', String(isRound));
  syncDateVisibility();
}

function stripAccents(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

const CITY_ALIASES = {
  tetouan: 'TTU',
  tanger: 'TNG',
  casa: 'CMN',
  fez: 'FEZ',
  marrakesh: 'RAK',
};

function resolveAirportQuery(rawInput, fallback = { city: 'Tangier', iata: 'TNG', country: 'Morocco' }) {
  const value = (rawInput || '').trim();
  if (!value) return fallback;

  const parenMatch = value.match(/\(([A-Za-z]{3})\)/);
  if (parenMatch) {
    const code = parenMatch[1].toUpperCase();
    const byCode = AIRPORTS.find((a) => a.iata === code);
    if (byCode) return byCode;
    return { city: value.replace(/\s*\([A-Za-z]{3}\)\s*/, '').trim() || code, iata: code, country: '' };
  }

  const lower = stripAccents(value);
  if (CITY_ALIASES[lower]) {
    const aliased = AIRPORTS.find((a) => a.iata === CITY_ALIASES[lower]);
    if (aliased) return aliased;
  }

  const match = AIRPORTS.find(
    (a) =>
      a.iata.toLowerCase() === lower ||
      stripAccents(a.city) === lower ||
      stripAccents(a.airport) === lower
  );
  if (match) return match;

  if (/^[A-Za-z]{3}$/.test(value)) {
    return { city: value.toUpperCase(), iata: value.toUpperCase(), country: '' };
  }

  const partial = AIRPORTS.find(
    (a) => stripAccents(a.city).includes(lower) || stripAccents(a.airport).includes(lower)
  );
  if (partial) return partial;

  return { city: value, iata: fallback.iata, country: '' };
}

const placeSearchTimers = new WeakMap();
const placeSearchTokens = new WeakMap();

function renderPlacesList(inputEl, dropdownEl, items, hintText = '') {
  if (items.length === 0 && !hintText) {
    dropdownEl.classList.add('hidden');
    inputEl.setAttribute('aria-expanded', 'false');
    return;
  }

  const hintHtml = hintText
    ? `<div class="ac-country" style="padding: 8px 12px;">${escapeHtml(hintText)}</div>`
    : '';

  dropdownEl.innerHTML =
    items
      .map(
        (a) => `
      <button type="button" class="autocomplete-item" role="option" data-city="${escapeHtml(a.city)}" data-iata="${escapeHtml(a.iata)}">
        <div>
          <div class="ac-city">${escapeHtml(a.city)}${a.country ? ` — ${escapeHtml(a.country)}` : ''}</div>
          <div class="ac-country">${escapeHtml(a.airport)}</div>
        </div>
        <span class="ac-code">${escapeHtml(a.iata)}</span>
      </button>
    `
      )
      .join('') + hintHtml;

  dropdownEl.classList.remove('hidden');
  inputEl.setAttribute('aria-expanded', 'true');
}

function renderAirportDropdown(inputEl, dropdownEl, filterText = '') {
  const q = stripAccents(filterText);
  // Avoid filtering out everything if input already has "City (IATA)" format
  const effectiveQ = /\([A-Za-z]{3}\)$/.test(filterText.trim()) ? '' : q;
  const localMatches = AIRPORTS.filter(
    (a) =>
      !effectiveQ ||
      stripAccents(a.city).includes(effectiveQ) ||
      stripAccents(a.country).includes(effectiveQ) ||
      stripAccents(a.airport).includes(effectiveQ) ||
      a.iata.toLowerCase().includes(effectiveQ)
  );

  renderPlacesList(
    inputEl,
    dropdownEl,
    localMatches,
    effectiveQ.length >= 2 ? 'Searching global airports...' : 'Type any city or airport worldwide...'
  );

  const prevTimer = placeSearchTimers.get(inputEl);
  if (prevTimer) clearTimeout(prevTimer);

  if (effectiveQ.length < 2) return;

  const reqToken = (placeSearchTokens.get(inputEl) || 0) + 1;
  placeSearchTokens.set(inputEl, reqToken);

  const timer = setTimeout(async () => {
    try {
      const res = await fetch(`/api/places?query=${encodeURIComponent(filterText.trim())}`);
      if (!res.ok) return;
      const data = await res.json();
      if (placeSearchTokens.get(inputEl) !== reqToken) return;

      const remote = Array.isArray(data.places) ? data.places : [];
      const seen = new Set(localMatches.map((m) => m.iata));
      const merged = [...localMatches];
      for (const p of remote) {
        if (p.iata && !seen.has(p.iata)) {
          seen.add(p.iata);
          merged.push(p);
        }
      }

      renderPlacesList(
        inputEl,
        dropdownEl,
        merged,
        merged.length === 0 ? 'No matching airports found. Try another city or 3-letter IATA code.' : ''
      );
    } catch {
      if (placeSearchTokens.get(inputEl) === reqToken && localMatches.length > 0) {
        renderPlacesList(inputEl, dropdownEl, localMatches);
      }
    }
  }, 220);

  placeSearchTimers.set(inputEl, timer);
}

function renderSkeletons() {
  el.resultsSection.classList.remove('hidden');
  el.resultsGrid.innerHTML = Array.from({ length: 3 })
    .map(() => '<div class="skeleton-card" aria-hidden="true"></div>')
    .join('');
}

function renderErrorState(message) {
  el.resultsGrid.innerHTML = `
    <div class="state-box">
      <h3>Live Availability Unavailable</h3>
      <p>${escapeHtml(message)}</p>
      <a href="${buildWhatsappUrl('Hello Wijhati! I need live flight or hotel assistance.')}" target="_blank" rel="noopener noreferrer" class="btn-whatsapp">Message Concierge on WhatsApp</a>
    </div>
  `;
}

function renderEmptyState() {
  el.resultsGrid.innerHTML = `
    <div class="state-box">
      <h3>No Matching Availability</h3>
      <p>We couldn't find results for those exact dates. Try adjusting your destination or dates, or message our concierge directly.</p>
      <a href="${buildWhatsappUrl('Hello Voyage, I need help finding flights or hotels for custom dates.')}" target="_blank" rel="noopener noreferrer" class="btn-whatsapp">Message Concierge on WhatsApp</a>
    </div>
  `;
}

function getSortedResults() {
  let items = [...state.results];
  if (state.mode === 'flights') {
    if (state.directOnly) {
      items = items.filter((f) => f.stops === 0);
    }
    if (state.airlineFilter && state.airlineFilter !== 'all') {
      items = items.filter((f) => f.airline === state.airlineFilter);
    }
    if (state.timeFilter && state.timeFilter !== 'all') {
      items = items.filter((f) => {
        const hour = Number.parseInt(String(f.departureTime || '12:00').split(':')[0], 10);
        if (Number.isNaN(hour)) return true;
        if (state.timeFilter === 'morning') return hour >= 5 && hour < 12;
        if (state.timeFilter === 'afternoon') return hour >= 12 && hour < 18;
        if (state.timeFilter === 'evening') return hour >= 18 || hour < 5;
        return true;
      });
    }
    if (state.sort === 'cheapest') {
      return items.sort((a, b) => a.basePrice - b.basePrice);
    }
    if (state.sort === 'fastest') {
      return items.sort((a, b) => a.durationMinutes - b.durationMinutes);
    }
    return items.sort((a, b) => {
      if (a.stops !== b.stops) return a.stops - b.stops;
      return a.durationMinutes - b.durationMinutes;
    });
  } else {
    if (state.sort === 'cheapest') {
      return items.sort((a, b) => a.basePricePerNight - b.basePricePerNight);
    }
    return items.sort((a, b) => b.rating - a.rating);
  }
}

function renderResults() {
  const sorted = getSortedResults();
  if (sorted.length === 0) {
    renderEmptyState();
    return;
  }

  const travelersText = el.inputTravelers.value;
  const currency = state.settings.currency;

  if (state.mode === 'flights') {
    const getExtraBagUnitCost = (fareObj, cur) => {
      const liveSvc = Array.isArray(fareObj?.extraBagOptions) && fareObj.extraBagOptions.find((s) => s.price > 0);
      if (liveSvc) return { amount: liveSvc.price, currency: liveSvc.currency || cur, weightKg: liveSvc.weightKg || 23, live: true };
      const defaults = { EUR: 35, USD: 38, MAD: 380 };
      return { amount: defaults[cur] || 35, currency: cur, weightKg: 23, live: false };
    };

    const updateFlightCard = (card, flight, fareObj, extraBags) => {
      if (!card || !flight || !fareObj) return;
      const fareCur = fareObj.currency || currency;
      const unitBag = getExtraBagUnitCost(fareObj, fareCur);
      const extraCost = extraBags * unitBag.amount;
      const totalBase = Number(fareObj.basePrice || 0) + extraCost;
      const { finalAmount, formatted } = formatPrice(totalBase, fareCur);
      const madEquiv = formatMadEquiv(finalAmount, fareCur);
      const cabinCount = fareObj.cabinBags ?? 1;
      const checkedCount = fareObj.checkedBags ?? 0;
      const cabinSpec = fareObj.cabinBagSpec || '8 kg · 55×40×20 cm';
      const checkedSpec = fareObj.checkedBagSpec || '23 kg · 158 cm';

      const priceEl = card.querySelector('.card-price-value');
      if (priceEl) priceEl.textContent = formatted;
      const madEl = card.querySelector('.card-mad-equiv');
      if (madEl) madEl.textContent = madEquiv ? `${madEquiv} total` : '';
      const captionEl = card.querySelector('.card-fare-caption');
      if (captionEl) {
        const bagLabel = checkedCount > 0 ? `${checkedCount}× Checked` : `${cabinCount}× Cabin`;
        const extraLabel = extraBags > 0 ? ` + ${extraBags} extra bag${extraBags > 1 ? 's' : ''}` : '';
        captionEl.textContent = `${fareObj.fareName} · ${bagLabel}${extraLabel}`;
      }

      const bagRow = card.querySelector('.flight-baggage-row');
      if (bagRow) {
        bagRow.innerHTML = `
          <span class="bag-pill included">Cabin: ${cabinCount}× (${escapeHtml(cabinSpec)})</span>
          <span class="bag-pill ${checkedCount > 0 ? 'included' : 'none'}">
            ${checkedCount > 0 ? `Checked: ${checkedCount}× (${escapeHtml(checkedSpec)})` : 'Checked: Not included'}
          </span>
          <span class="bag-pill ${fareObj.refundable ? 'included' : 'none'}">${fareObj.refundable ? 'Refundable' : 'Non-refundable'}</span>
          <span class="bag-pill ${fareObj.changeable ? 'included' : 'none'}">${fareObj.changeable ? 'Changeable' : 'No changes'}</span>
        `;
      }

      const detailsBtn = card.querySelector('.flight-details-btn');
      if (detailsBtn) detailsBtn.dataset.offerId = fareObj.offerId;

      const isRoundTrip = Boolean(flight.returnDate);
      const tripLabel = isRoundTrip ? `Round-trip (${flight.departureDate} → ${flight.returnDate})` : `One-way (${flight.departureDate})`;
      const extraText = extraBags > 0
        ? `+${extraBags}× Extra Checked Bag (${unitBag.weightKg} kg each${unitBag.live ? '' : ', est.'})`
        : 'None';
      const waLink = card.querySelector('.card-wa-link');
      if (waLink) {
        waLink.href = buildWhatsappUrl([
          `Hello Wijhati! I'd like to book this flight:`,
          `• Trip: ${tripLabel}`,
          `• Route: ${flight.origin} → ${flight.destination}`,
          `• Airline: ${flight.airline} (${flight.flightNumber})`,
          `• Class / Fare: ${fareObj.fareName}`,
          `• Outbound: ${flight.departureTime} - ${flight.arrivalTime} (${flight.stopLabel})`,
          ...(flight.returnInfo ? [`• Return: ${flight.returnInfo.departureTime} - ${flight.returnInfo.arrivalTime} (${flight.returnInfo.flightNumber})`] : []),
          `• Included Baggage: Cabin ${cabinCount}× (${cabinSpec}), Checked ${checkedCount > 0 ? `${checkedCount}× (${checkedSpec})` : 'Not included'}`,
          `• Extra Baggage Selected: ${extraText}`,
          `• Travelers: ${travelersText}`,
          `• Total Price: ${formatted}${madEquiv ? ` (${madEquiv})` : ''}`,
        ].join('\n'));
      }
    };

    el.resultsGrid.innerHTML = sorted
      .map((flight, idx) => {
        const fareOptions = Array.isArray(flight.fareOptions) && flight.fareOptions.length > 0
          ? flight.fareOptions
          : [{
              offerId: flight.offerId || flight.id,
              fareName: flight.fareName || 'Economy',
              basePrice: flight.basePrice,
              currency: flight.currency || currency,
              cabinBags: flight.cabinBags ?? 1,
              checkedBags: flight.checkedBags ?? 0,
              cabinBagSpec: flight.cabinBagSpec || '8 kg · 55×40×20 cm',
              checkedBagSpec: flight.checkedBagSpec || '23 kg · 158 cm',
              extraBagOptions: flight.extraBagOptions || [],
              refundable: Boolean(flight.refundable),
              changeable: Boolean(flight.changeable),
            }];
        const activeFare = fareOptions[0];
        const fareCur = activeFare.currency || currency;
        const unitBag = getExtraBagUnitCost(activeFare, fareCur);
        const unitBagFormatted = formatPrice(unitBag.amount, unitBag.currency).formatted;
        const { finalAmount, formatted } = formatPrice(activeFare.basePrice, fareCur);
        const madEquiv = formatMadEquiv(finalAmount, fareCur);
        const isRoundTrip = Boolean(flight.returnDate);
        const tripLabel = isRoundTrip ? `Round-trip (${flight.departureDate} → ${flight.returnDate})` : `One-way (${flight.departureDate})`;
        const cabinCount = activeFare.cabinBags ?? 1;
        const checkedCount = activeFare.checkedBags ?? 0;
        const cabinSpec = activeFare.cabinBagSpec || '8 kg · 55×40×20 cm';
        const checkedSpec = activeFare.checkedBagSpec || '23 kg · 158 cm';

        const stopText = flight.stops > 0 && flight.layoverAirport
          ? `${flight.stopLabel} · ${flight.layoverMinutes > 0 ? `${formatDuration(flight.layoverMinutes)} in ` : ''}${flight.layoverAirport}`
          : flight.stopLabel;

        const returnHtml = flight.returnInfo ? `
          <div class="flight-route-row flight-return-row">
            <div class="flight-time-col">
              <span class="flight-time">${escapeHtml(flight.returnInfo.departureTime)}</span>
              <span class="flight-iata">${escapeHtml(flight.returnInfo.origin)}</span>
            </div>
            <div class="flight-duration-col">
              <span class="flight-duration-text">${formatDuration(flight.returnInfo.durationMinutes)} · Return</span>
              <div class="flight-line" aria-hidden="true"></div>
            </div>
            <div class="flight-time-col" style="text-align: end;">
              <span class="flight-time">${escapeHtml(flight.returnInfo.arrivalTime)}</span>
              <span class="flight-iata">${escapeHtml(flight.returnInfo.destination)}</span>
            </div>
          </div>
        ` : '';

        const fareChipsHtml = `
          <div class="fare-chips-wrap" role="group" aria-label="Select fare class">
            ${fareOptions.map((opt, fIdx) => {
              const optPrice = formatPrice(opt.basePrice, opt.currency || currency).formatted;
              return `
                <button type="button" class="fare-chip ${fIdx === 0 ? 'active' : ''}" data-card-idx="${idx}" data-fare-idx="${fIdx}">
                  <span>${escapeHtml(opt.fareName)}</span>
                  <span>· ${escapeHtml(optPrice)}</span>
                </button>
              `;
            }).join('')}
          </div>
        `;

        const initialWa = buildWhatsappUrl([
          `Hello Wijhati! I'd like to book this flight:`,
          `• Trip: ${tripLabel}`,
          `• Route: ${flight.origin} → ${flight.destination}`,
          `• Airline: ${flight.airline} (${flight.flightNumber})`,
          `• Class / Fare: ${activeFare.fareName}`,
          `• Outbound: ${flight.departureTime} - ${flight.arrivalTime} (${stopText})`,
          ...(flight.returnInfo ? [`• Return: ${flight.returnInfo.departureTime} - ${flight.returnInfo.arrivalTime} (${flight.returnInfo.flightNumber})`] : []),
          `• Included Baggage: Cabin ${cabinCount}× (${cabinSpec}), Checked ${checkedCount > 0 ? `${checkedCount}× (${checkedSpec})` : 'Not included'}`,
          `• Extra Baggage Selected: None`,
          `• Travelers: ${travelersText}`,
          `• Total Price: ${formatted}${madEquiv ? ` (${madEquiv})` : ''}`,
        ].join('\n'));

        return `
          <article class="result-card" data-card-idx="${idx}" data-fare-idx="0" data-extra-bags="0">
            <div class="flight-card-top">
              <div class="airline-info">
                <span class="airline-name">${escapeHtml(flight.airline)}</span>
                <span class="flight-number">${escapeHtml(flight.flightNumber)} · ${isRoundTrip ? 'Round-trip' : 'One-way'}${flight.aircraft ? ` · ${escapeHtml(flight.aircraft)}` : ''}</span>
              </div>
              <span class="stops-badge ${flight.stops === 0 ? 'direct' : ''}">${escapeHtml(stopText)}</span>
            </div>

            <div class="flight-route-row">
              <div class="flight-time-col">
                <span class="flight-time">${escapeHtml(flight.departureTime)}</span>
                <span class="flight-iata">${escapeHtml(flight.origin)}${flight.originCity ? ` · ${escapeHtml(flight.originCity)}` : ''}</span>
              </div>
              <div class="flight-duration-col">
                <span class="flight-duration-text">${formatDuration(flight.durationMinutes)}</span>
                <div class="flight-line" aria-hidden="true"></div>
              </div>
              <div class="flight-time-col" style="text-align: end;">
                <span class="flight-time">${escapeHtml(flight.arrivalTime)}</span>
                <span class="flight-iata">${escapeHtml(flight.destination)}${flight.destinationCity ? ` · ${escapeHtml(flight.destinationCity)}` : ''}</span>
              </div>
            </div>
            ${returnHtml}

            <div class="flight-baggage-row" aria-label="Included baggage and fare conditions">
              <span class="bag-pill included">Cabin: ${cabinCount}× (${escapeHtml(cabinSpec)})</span>
              <span class="bag-pill ${checkedCount > 0 ? 'included' : 'none'}">
                ${checkedCount > 0 ? `Checked: ${checkedCount}× (${escapeHtml(checkedSpec)})` : 'Checked: Not included'}
              </span>
              <span class="bag-pill ${activeFare.refundable ? 'included' : 'none'}">${activeFare.refundable ? 'Refundable' : 'Non-refundable'}</span>
              <span class="bag-pill ${activeFare.changeable ? 'included' : 'none'}">${activeFare.changeable ? 'Changeable' : 'No changes'}</span>
            </div>

            ${fareChipsHtml}

            <div class="extra-bag-row" role="group" aria-label="Add extra checked baggage">
              <span class="extra-bag-label">Extra bag (${unitBag.weightKg} kg):</span>
              <div class="extra-bag-chips">
                <button type="button" class="extra-bag-chip active" data-card-idx="${idx}" data-bags="0">None</button>
                <button type="button" class="extra-bag-chip" data-card-idx="${idx}" data-bags="1">+1 Bag (+${escapeHtml(unitBagFormatted)}${unitBag.live ? '' : ' est.'})</button>
                <button type="button" class="extra-bag-chip" data-card-idx="${idx}" data-bags="2">+2 Bags</button>
              </div>
            </div>

            <div class="result-card-footer">
              <div class="price-stack">
                <span class="price-value card-price-value">${escapeHtml(formatted)}</span>
                <span class="price-caption card-fare-caption">${escapeHtml(activeFare.fareName)} · ${checkedCount > 0 ? `${checkedCount}× Checked` : `${cabinCount}× Cabin`}</span>
                <span class="mad-equiv card-mad-equiv">${madEquiv ? `${escapeHtml(madEquiv)} total` : ''}</span>
              </div>
              <div class="card-actions-row">
                <button type="button" class="btn-outline-sm flight-details-btn" data-index="${idx}" data-offer-id="${escapeHtml(activeFare.offerId)}">Fare &amp; Baggage</button>
                <a href="${initialWa}" target="_blank" rel="noopener noreferrer" class="btn-whatsapp card-wa-link">
                  Book via WhatsApp
                </a>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    el.resultsGrid.querySelectorAll('.fare-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const cardIdx = Number(chip.dataset.cardIdx);
        const fareIdx = Number(chip.dataset.fareIdx);
        const flight = sorted[cardIdx];
        const fareObj = flight?.fareOptions?.[fareIdx];
        const card = el.resultsGrid.querySelector(`.result-card[data-card-idx="${cardIdx}"]`);
        if (!card || !flight || !fareObj) return;
        card.dataset.fareIdx = String(fareIdx);
        card.querySelectorAll('.fare-chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        const extraBags = Number(card.dataset.extraBags || 0);
        updateFlightCard(card, flight, fareObj, extraBags);
      });
    });

    el.resultsGrid.querySelectorAll('.extra-bag-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const cardIdx = Number(chip.dataset.cardIdx);
        const extraBags = Number(chip.dataset.bags || 0);
        const flight = sorted[cardIdx];
        const card = el.resultsGrid.querySelector(`.result-card[data-card-idx="${cardIdx}"]`);
        if (!card || !flight) return;
        const fareIdx = Number(card.dataset.fareIdx || 0);
        const fareObj = flight.fareOptions?.[fareIdx] || flight;
        card.dataset.extraBags = String(extraBags);
        card.querySelectorAll('.extra-bag-chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        updateFlightCard(card, flight, fareObj, extraBags);
      });
    });

    el.resultsGrid.querySelectorAll('.flight-details-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const flight = sorted[Number(btn.dataset.index)];
        const selectedOfferId = btn.dataset.offerId || flight.offerId || flight.id;
        openFlightDetailsModal({ ...flight, offerId: selectedOfferId });
      });
    });
  } else {
    el.resultsGrid.innerHTML = sorted
      .map((hotel, idx) => {
        const hotelCurrency = hotel.currency || currency;
        const { formatted: perNightFormatted } = formatPrice(hotel.basePricePerNight, hotelCurrency);
        const nights = hotel.nights || 1;
        const totalBase = hotel.baseTotalPrice || hotel.basePricePerNight * nights;
        const { finalAmount: totalFinal, formatted: totalFormatted } = formatPrice(totalBase, hotelCurrency);
        const madEquiv = formatMadEquiv(totalFinal, hotelCurrency);
        const waMsg = [
          `Hello Wijhati! I'd like to book this hotel:`,
          `• Hotel: ${hotel.name}`,
          `• Location: ${hotel.area}`,
          `• Dates: ${hotel.checkin} to ${hotel.checkout} (${nights} nights)`,
          `• Guests: ${travelersText}`,
          ...(hotel.rating != null ? [`• Rating: ${hotel.rating}/10${hotel.reviews != null ? ` (${hotel.reviews} reviews)` : ''}`] : []),
          `• Displayed Rate: ${perNightFormatted} / night (${totalFormatted} total)`,
        ].join('\n');

        const hasCoords = Number.isFinite(hotel.latitude) && Number.isFinite(hotel.longitude);
        const mapsExternalUrl = hasCoords
          ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${hotel.latitude},${hotel.longitude}`)}`
          : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${hotel.name} ${hotel.fullAddress || hotel.area} ${hotel.city || ''}`)}`;

        return `
          <article class="result-card hotel-card">
            <div class="hotel-photo-wrap">
              <img src="${escapeHtml(hotel.image)}" alt="${escapeHtml(hotel.name)}" class="hotel-photo" loading="lazy" />
              ${hotel.rating != null ? `<span class="hotel-rating-badge">${escapeHtml(hotel.rating)} / 10</span>` : ''}
            </div>
            <div class="hotel-card-body">
              <div>
                <h3 class="hotel-name">${escapeHtml(hotel.name)}</h3>
                <div class="hotel-area-row">
                  <p class="hotel-area">${escapeHtml(hotel.area)}</p>
                  <button type="button" class="hotel-map-inline-btn" data-index="${idx}" title="Show hotel on map">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                      <circle cx="12" cy="10" r="3" />
                    </svg>
                    <span>Show on map</span>
                  </button>
                </div>
                ${hotel.reviews != null ? `<p class="hotel-reviews">${escapeHtml(hotel.reviews)} verified guest reviews</p>` : ''}
                <div class="hotel-meta-badges">
                  <span class="detail-badge ok">Taxes &amp; fees incl.</span>
                  <span class="detail-badge">${nights} night${nights > 1 ? 's' : ''} · ${escapeHtml(travelersText)}</span>
                </div>
              </div>
              <div class="result-card-footer">
                <div class="price-stack">
                  <span class="price-value">${escapeHtml(perNightFormatted)}</span>
                  <span class="price-caption">Per night · ${escapeHtml(totalFormatted)} total</span>
                  ${madEquiv ? `<span class="mad-equiv">${escapeHtml(madEquiv)} total</span>` : ''}
                </div>
                <div class="card-actions-row">
                  <a href="${mapsExternalUrl}" target="_blank" rel="noopener noreferrer" class="btn-outline-sm" title="Open location in Google Maps">Map ↗</a>
                  <button type="button" class="btn-outline-sm hotel-details-btn" data-index="${idx}">Rooms &amp; Map</button>
                  <a href="${buildWhatsappUrl(waMsg)}" target="_blank" rel="noopener noreferrer" class="btn-whatsapp">
                    Book via WhatsApp
                  </a>
                </div>
              </div>
            </div>
          </article>
        `;
      })
      .join('');

    el.resultsGrid.querySelectorAll('.hotel-details-btn').forEach((btn) => {
      btn.addEventListener('click', () => openHotelDetailsModal(sorted[Number(btn.dataset.index)]));
    });
    el.resultsGrid.querySelectorAll('.hotel-map-inline-btn').forEach((btn) => {
      btn.addEventListener('click', () => openHotelDetailsModal(sorted[Number(btn.dataset.index)], { focusMap: true }));
    });
  }
}

async function openFlightDetailsModal(flight) {
  if (!flight) return;
  openModal(`${flight.airline} (${flight.flightNumber}) — Fare & Baggage`, '<p>Loading live fare options...</p>');
  try {
    const params = new URLSearchParams({
      offerId: flight.offerId || flight.id || '',
    });
    const res = await fetch(`/api/details/flight?${params.toString()}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Unable to load fare details');
    const options = data.options || [];
    if (options.length === 0) {
      el.modalBody.innerHTML = '<p>No additional fare breakdown returned for this flight. Please message our concierge on WhatsApp for exact baggage &amp; seat options.</p>';
      return;
    }
    el.modalBody.innerHTML = options
      .map((opt) => {
        const { formatted } = formatPrice(opt.price, opt.currency);
        const waMsg = `Hello Wijhati! I'd like to book ${flight.airline} (${flight.flightNumber}) ${flight.origin} → ${flight.destination} on ${flight.departureDate} via ${opt.provider} (${opt.cabin}, ${opt.baggage}) at ${formatted}.`;
        const slicesHtml = (opt.slices || [])
          .map((s) => {
            const segs = Array.isArray(s.segments) && s.segments.length > 0
              ? s.segments
              : [{
                  origin: s.origin,
                  destination: s.destination,
                  departureDate: s.departureDate,
                  departureTime: s.departureTime,
                  arrivalTime: s.arrivalTime,
                  flightNumber: s.flightNumber,
                  durationMinutes: s.durationMinutes,
                  layoverMinutes: 0,
                }];
            return segs
              .map(
                (seg, sIdx) => `
                <div class="detail-slice-row">
                  <div>
                    <div class="detail-slice-tag">${escapeHtml(s.label)}${segs.length > 1 ? ` · Leg ${sIdx + 1}` : ''} · ${escapeHtml(seg.departureDate || s.departureDate)}</div>
                    <div class="detail-option-title">${escapeHtml(seg.origin)} ${escapeHtml(seg.departureTime)} → ${escapeHtml(seg.destination)} ${escapeHtml(seg.arrivalTime)}</div>
                    ${seg.layoverMinutes > 0 ? `<span class="detail-layover-pill">Layover: ${formatDuration(seg.layoverMinutes)} in ${escapeHtml(seg.layoverAirport || seg.destination)}</span>` : ''}
                  </div>
                  <div style="text-align: end;">
                    <div class="detail-option-meta">${escapeHtml(seg.flightNumber)}</div>
                    <div class="detail-option-meta">${formatDuration(seg.durationMinutes)}</div>
                  </div>
                </div>
              `
              )
              .join('');
          })
          .join('');

        const baseFormatted = opt.baseAmount > 0 ? formatPrice(opt.baseAmount, opt.currency).formatted : null;
        const taxFormatted = opt.taxAmount > 0 ? formatPrice(opt.taxAmount, opt.currency).formatted : null;
        const taxBoxHtml = baseFormatted && taxFormatted ? `
          <div class="detail-tax-box">
            <span>Base Fare: <strong>${escapeHtml(baseFormatted)}</strong></span>
            <span>Taxes &amp; Fees: <strong>${escapeHtml(taxFormatted)}</strong></span>
          </div>
        ` : '';

        return `
          <div class="detail-card">
            <div class="detail-card-head">
              <div>
                <div class="detail-option-title">${escapeHtml(opt.provider)}</div>
                <div class="detail-option-meta">${escapeHtml(opt.cabin)} Class</div>
              </div>
              <span class="stops-badge direct">Live Offer</span>
            </div>

            ${slicesHtml}

            <div class="detail-badges">
              <span class="detail-badge ok">${escapeHtml(String(opt.cabinBags ?? 1))}× Cabin Bag</span>
              <span class="detail-badge ${opt.checkedBags > 0 ? 'ok' : ''}">${escapeHtml(String(opt.checkedBags ?? 0))}× Checked Bag</span>
              <span class="detail-badge ${opt.refundable ? 'ok' : ''}">${opt.refundable ? 'Refundable' : 'Non-refundable'}</span>
              <span class="detail-badge ${opt.changeable ? 'ok' : ''}">${opt.changeable ? 'Changeable' : 'No Changes'}</span>
            </div>

            ${taxBoxHtml}

            <div class="detail-card-foot">
              <div class="price-stack">
                <span class="price-value">${escapeHtml(formatted)}</span>
                <span class="price-caption">Total fare · taxes &amp; fees included</span>
              </div>
              <a href="${buildWhatsappUrl(waMsg)}" target="_blank" rel="noopener noreferrer" class="btn-whatsapp">
                Book via WhatsApp
              </a>
            </div>
          </div>
        `;
      })
      .join('');
  } catch (err) {
    el.modalBody.innerHTML = `<p>${escapeHtml(err.message)}</p>`;
  }
}

function buildHotelMapHtml(hotel) {
  const hasCoords = Number.isFinite(hotel.latitude) && Number.isFinite(hotel.longitude);
  const displayAddr = hotel.fullAddress || hotel.area || hotel.city || hotel.name;
  const externalUrl = hasCoords
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${hotel.latitude},${hotel.longitude}`)}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${hotel.name} ${displayAddr}`)}`;

  let embedUrl;
  if (hasCoords) {
    const lat = hotel.latitude;
    const lon = hotel.longitude;
    const delta = 0.008;
    const bbox = `${lon - delta},${lat - delta},${lon + delta},${lat + delta}`;
    embedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(bbox)}&layer=mapnik&marker=${encodeURIComponent(`${lat},${lon}`)}`;
  } else {
    embedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(`${hotel.name} ${displayAddr}`)}&z=15&output=embed`;
  }

  return `
    <div class="hotel-modal-map-wrap" id="hotel-modal-map">
      <div class="hotel-map-header">
        <span class="hotel-map-address">📍 ${escapeHtml(displayAddr)}</span>
        <a href="${externalUrl}" target="_blank" rel="noopener noreferrer" class="hotel-map-link">Open in Google Maps ↗</a>
      </div>
      <iframe
        class="hotel-map-frame"
        src="${embedUrl}"
        loading="lazy"
        referrerpolicy="no-referrer-when-downgrade"
        title="Map location for ${escapeHtml(hotel.name)}"
        allowfullscreen
      ></iframe>
    </div>
  `;
}

async function openHotelDetailsModal(hotel, { focusMap = false } = {}) {
  if (!hotel) return;
  const mapHtml = buildHotelMapHtml(hotel);
  openModal(`${hotel.name} — Rooms & Location`, `${mapHtml}<p>Loading live room prices...</p>`);
  try {
    const params = new URLSearchParams({
      searchResultId: hotel.searchResultId || '',
      hotelId: hotel.id || '',
      hotelUrl: hotel.hotelUrl || '',
      checkin: hotel.checkin,
      checkout: hotel.checkout,
      adults: String(hotel.adults || 2),
      currency: state.settings.currency,
    });
    const res = await fetch(`/api/details/hotel?${params.toString()}`);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Unable to load room prices');
    const rooms = data.rooms || [];
    if (rooms.length === 0) {
      el.modalBody.innerHTML = `${mapHtml}<p>No room breakdown returned for this property. Please message our concierge on WhatsApp for live room confirmation.</p>`;
      return;
    }

    let onlyBreakfast = false;
    let onlyFreeCancel = false;
    const photos = Array.isArray(hotel.photos) && hotel.photos.length > 0 ? hotel.photos : [hotel.image];
    let photoIdx = 0;
    const minPrice = Math.min(...rooms.map((r) => Number(r.price) || Infinity));
    const amenities = Array.isArray(hotel.amenities) ? hotel.amenities.slice(0, 6) : [];

    const renderRoomsList = () => {
      const filtered = rooms.filter((r) => {
        const hasB = r.hasBreakfast ?? /breakfast|half board|full board|all inclusive/i.test(r.mealPlan || '');
        const hasC = r.freeCancellation ?? /free cancel/i.test(r.cancellation || '');
        if (onlyBreakfast && !hasB) return false;
        if (onlyFreeCancel && !hasC) return false;
        return true;
      });

      const galleryHtml = `
        <div class="hotel-modal-gallery">
          <img src="${escapeHtml(photos[photoIdx])}" alt="${escapeHtml(hotel.name)}" class="gallery-img" id="hotel-gallery-img" />
          ${photos.length > 1 ? `
            <button type="button" class="gallery-nav-btn prev" id="gallery-prev-btn" aria-label="Previous photo">‹</button>
            <button type="button" class="gallery-nav-btn next" id="gallery-next-btn" aria-label="Next photo">›</button>
            <span class="gallery-counter" id="gallery-counter">${photoIdx + 1} / ${photos.length}</span>
          ` : ''}
        </div>
      `;

      const amenitiesHtml = amenities.length > 0 ? `
        <div class="hotel-amenities-row">
          ${amenities.map((am) => `<span class="amenity-pill">${escapeHtml(am)}</span>`).join('')}
        </div>
      ` : '';

      const listHtml = filtered.length === 0
        ? '<p>No rooms match the selected filters. Try clearing a filter above.</p>'
        : filtered
            .map((room) => {
              const { finalAmount, formatted } = formatPrice(room.price, room.currency);
              const madEquiv = formatMadEquiv(finalAmount, room.currency);
              const hasB = room.hasBreakfast ?? /breakfast|half board|full board|all inclusive/i.test(room.mealPlan || '');
              const hasC = room.freeCancellation ?? /free cancel/i.test(room.cancellation || '');
              const isBest = Number(room.price) === minPrice;
              const waMsg = `Hello Wijhati! I'd like to book "${room.name}" at ${hotel.name} (${hotel.checkin} → ${hotel.checkout}) — ${room.mealPlan}, ${room.cancellation} at ${formatted}.`;
              return `
                <div class="detail-option-row">
                  <div>
                    ${isBest ? '<span class="best-rate-badge">Best Available Rate</span>' : ''}
                    <div class="detail-option-title">${escapeHtml(room.name)}</div>
                    <div class="hotel-meta-badges">
                      <span class="detail-badge ${hasB ? 'ok' : ''}">${escapeHtml(room.mealPlan)}</span>
                      <span class="detail-badge ${hasC ? 'ok' : ''}">${escapeHtml(room.cancellation)}</span>
                    </div>
                  </div>
                  <div class="card-actions-row">
                    <div class="price-stack" style="text-align: end;">
                      <strong>${escapeHtml(formatted)}</strong>
                      ${madEquiv ? `<span class="mad-equiv">${escapeHtml(madEquiv)}</span>` : ''}
                    </div>
                    <a href="${buildWhatsappUrl(waMsg)}" target="_blank" rel="noopener noreferrer" class="btn-whatsapp btn-whatsapp-sm">Book</a>
                  </div>
                </div>
              `;
            })
            .join('');

      el.modalBody.innerHTML = `
        ${galleryHtml}
        ${mapHtml}
        ${amenitiesHtml}
        <div class="room-filter-bar">
          <button type="button" class="filter-chip ${!onlyBreakfast && !onlyFreeCancel ? 'active' : ''}" id="room-filter-all">All Rooms (${rooms.length})</button>
          <button type="button" class="filter-chip ${onlyBreakfast ? 'active' : ''}" id="room-filter-breakfast">Breakfast Included</button>
          <button type="button" class="filter-chip ${onlyFreeCancel ? 'active' : ''}" id="room-filter-cancel">Free Cancellation</button>
        </div>
        ${listHtml}
      `;

      document.getElementById('gallery-prev-btn')?.addEventListener('click', () => {
        photoIdx = (photoIdx - 1 + photos.length) % photos.length;
        renderRoomsList();
      });
      document.getElementById('gallery-next-btn')?.addEventListener('click', () => {
        photoIdx = (photoIdx + 1) % photos.length;
        renderRoomsList();
      });
      document.getElementById('room-filter-all')?.addEventListener('click', () => {
        onlyBreakfast = false;
        onlyFreeCancel = false;
        renderRoomsList();
      });
      document.getElementById('room-filter-breakfast')?.addEventListener('click', () => {
        onlyBreakfast = !onlyBreakfast;
        renderRoomsList();
      });
      document.getElementById('room-filter-cancel')?.addEventListener('click', () => {
        onlyFreeCancel = !onlyFreeCancel;
        renderRoomsList();
      });
    };

    renderRoomsList();
    if (focusMap) {
      setTimeout(() => {
        document.getElementById('hotel-modal-map')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
    }
  } catch (err) {
    el.modalBody.innerHTML = `${mapHtml}<p>${escapeHtml(err.message)}</p>`;
  }
}

async function executeSearch() {
  const originObj = resolveAirportQuery(el.inputOrigin.value, { city: 'Tangier', iata: 'TNG', country: 'Morocco' });
  const dest = resolveAirportQuery(el.inputDestination.value || 'Paris', { city: 'Paris', iata: 'CDG', country: 'France' });
  const origin = originObj.iata;
  const checkin = el.inputCheckin.value || formatDateOffset(14);
  const checkout = el.inputCheckout.value || formatDateOffset(17);
  const isRoundTrip = state.mode === 'flights' && state.tripType === 'roundtrip';
  const { adults, children, rooms } = state.travelers;
  const currency = state.settings.currency;

  el.travelersPopover?.classList.add('hidden');
  el.travelersTrigger?.setAttribute('aria-expanded', 'false');
  renderSkeletons();
  el.resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });

  try {
    let url = '';
    if (state.mode === 'flights') {
      el.resultsTitle.textContent = `Flights: ${origin} → ${dest.city} (${dest.iata})`;
      el.resultsSubtitle.textContent = isRoundTrip
        ? `Round-trip · ${checkin} → ${checkout} · ${el.inputTravelers.value}`
        : `One-way · ${checkin} · ${el.inputTravelers.value}`;
      if (el.stickySummaryRoute) el.stickySummaryRoute.textContent = `${origin} → ${dest.iata}`;
      if (el.stickySummaryMeta) {
        el.stickySummaryMeta.textContent = `${isRoundTrip ? `${checkin} → ${checkout}` : checkin} · ${el.inputTravelers.value}`;
      }
      const returnParam = isRoundTrip ? `&returnDate=${encodeURIComponent(checkout)}` : '';
      url = `/api/search/flights?origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(dest.iata)}&date=${encodeURIComponent(checkin)}${returnParam}&adults=${encodeURIComponent(adults)}&children=${encodeURIComponent(children)}&currency=${encodeURIComponent(currency)}`;
    } else {
      el.resultsTitle.textContent = `Hotels in ${dest.city}`;
      el.resultsSubtitle.textContent = `${checkin} to ${checkout} · ${el.inputTravelers.value}`;
      if (el.stickySummaryRoute) el.stickySummaryRoute.textContent = `Hotels in ${dest.city}`;
      if (el.stickySummaryMeta) el.stickySummaryMeta.textContent = `${checkin} → ${checkout} · ${el.inputTravelers.value}`;
      url = `/api/search/hotels?city=${encodeURIComponent(dest.city)}&checkin=${encodeURIComponent(checkin)}&checkout=${encodeURIComponent(checkout)}&adults=${encodeURIComponent(adults)}&children=${encodeURIComponent(children)}&rooms=${encodeURIComponent(rooms)}&currency=${encodeURIComponent(currency)}`;
    }

    const res = await fetch(url);
    const contentType = res.headers.get('content-type') || '';
    const data = contentType.includes('application/json')
      ? await res.json()
      : { error: `Server returned status ${res.status}` };

    if (!res.ok) {
      throw new Error(data.error || 'Search failed');
    }

    state.results = state.mode === 'flights' ? data.flights || [] : data.hotels || [];

    if (state.mode === 'flights' && el.filterAirline) {
      const airlines = Array.from(new Set(state.results.map((f) => f.airline).filter(Boolean))).sort();
      el.filterAirline.innerHTML = `<option value="all">All Airlines</option>${airlines.map((a) => `<option value="${escapeHtml(a)}">${escapeHtml(a)}</option>`).join('')}`;
      state.airlineFilter = 'all';
      state.timeFilter = 'all';
      if (el.filterTime) el.filterTime.value = 'all';
      el.filterAirline.classList.remove('hidden');
      el.filterTime?.classList.remove('hidden');
      el.filterDirect?.classList.remove('hidden');
      el.sortFastest?.classList.remove('hidden');
    } else {
      el.filterAirline?.classList.add('hidden');
      el.filterTime?.classList.add('hidden');
      el.filterDirect?.classList.add('hidden');
      el.sortFastest?.classList.add('hidden');
    }

    const isSandbox = data.source === 'duffel' && data.liveMode === false;
    const providerName = isSandbox
      ? 'Duffel Test Mode (Sandbox Data)'
      : data.source === 'duffel'
      ? 'Live Duffel'
      : 'Live Availability';
    el.resultsSourceBadge.textContent = data.cached
      ? `${providerName} · Cached`
      : providerName;
    el.resultsSourceBadge.classList.toggle('live', !isSandbox);
    el.resultsSourceBadge.classList.toggle('demo', isSandbox);

    renderResults();
  } catch (err) {
    renderErrorState(err.message);
  }
}

function openDrawer({ showSettings = false } = {}) {
  el.drawerNavPanel?.classList.toggle('hidden', showSettings);
  el.drawerSettingsPanel?.classList.toggle('hidden', !showSettings);
  el.drawerSettingsDivider?.classList.add('hidden');
  el.drawerBackdrop.classList.remove('hidden');
  el.settingsDrawer.classList.add('open');
  el.settingsDrawer.setAttribute('aria-hidden', 'false');
  el.menuDrawerBtn.setAttribute('aria-expanded', String(!showSettings));
}

function closeDrawer() {
  el.drawerBackdrop.classList.add('hidden');
  el.settingsDrawer.classList.remove('open');
  el.settingsDrawer.setAttribute('aria-hidden', 'true');
  el.menuDrawerBtn.setAttribute('aria-expanded', 'false');
}

function openModal(title, htmlContent) {
  el.modalTitle.textContent = title;
  el.modalBody.innerHTML = htmlContent;
  el.modalBackdrop.classList.remove('hidden');
}

function closeModal() {
  el.modalBackdrop.classList.add('hidden');
}

function openAllDestinationsModal() {
  const html = `
    <div class="modal-dest-grid">
      ${DESTINATIONS.map(
        (d) => `
        <button type="button" class="dest-card modal-dest-item" data-city="${escapeHtml(d.city)}" data-iata="${escapeHtml(d.iata)}">
          <img src="${escapeHtml(d.image)}" alt="${escapeHtml(d.city)}, ${escapeHtml(d.country)}" class="dest-card-img" />
          <div class="dest-card-overlay">
            <div class="dest-card-title-row">
              <span class="dest-city">${escapeHtml(d.city)}</span>
            </div>
            <span class="dest-country">${escapeHtml(d.country)} · ${escapeHtml(d.iata)}</span>
          </div>
        </button>
      `
      ).join('')}
    </div>
  `;
  openModal('All Curated Destinations', html);

  el.modalBody.querySelectorAll('.modal-dest-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      const city = btn.dataset.city;
      const iata = btn.dataset.iata;
      el.inputDestination.value = `${city} (${iata})`;
      state.selectedDestination = { city, iata };
      closeModal();
      executeSearch();
    });
  });
}

function openArticleModal(articleId) {
  const article = BLOG_ARTICLES[articleId];
  if (!article) return;
  const html = `
    <img src="${escapeHtml(article.image)}" alt="${escapeHtml(article.title)}" class="article-hero-img" />
    <span class="blog-tag">${escapeHtml(article.tag)}</span>
    <div class="article-prose">
      ${article.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('')}
    </div>
  `;
  openModal(article.title, html);
}

function openAllArticlesModal() {
  const html = `
    <div class="article-prose">
      ${Object.values(BLOG_ARTICLES)
        .map(
          (a) => `
        <div style="margin-bottom: 24px; padding-bottom: 18px; border-bottom: 1px solid var(--border-hairline);">
          <span class="blog-tag">${escapeHtml(a.tag)}</span>
          <h3 style="font-family: var(--font-serif); margin-bottom: 8px;">${escapeHtml(a.title)}</h3>
          <p>${escapeHtml(a.paragraphs[0])}</p>
          <button type="button" class="text-link-btn open-single-article" data-article-id="${escapeHtml(a.id)}">Read full story →</button>
        </div>
      `
        )
        .join('')}
    </div>
  `;
  openModal('Wijhati Travel Journal', html);

  el.modalBody.querySelectorAll('.open-single-article').forEach((btn) => {
    btn.addEventListener('click', () => openArticleModal(btn.dataset.articleId));
  });
}

function bindEvents() {
  // Frosted header & sticky search summary on scroll
  const siteHeader = document.getElementById('site-header');
  const syncHeaderScroll = () => {
    siteHeader?.classList.toggle('scrolled', window.scrollY > 24);
    const showSticky = !el.resultsSection.classList.contains('hidden') && window.scrollY > 460;
    el.stickySearchSummary?.classList.toggle('hidden', !showSticky);
  };
  window.addEventListener('scroll', syncHeaderScroll, { passive: true });
  syncHeaderScroll();

  el.stickyModifyBtn?.addEventListener('click', () => {
    document.getElementById('search-dock')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  // Travelers & Rooms Stepper Popover
  el.travelersTrigger?.addEventListener('click', (e) => {
    e.stopPropagation();
    const isHidden = el.travelersPopover.classList.toggle('hidden');
    el.travelersTrigger.setAttribute('aria-expanded', String(!isHidden));
  });

  el.travelersPopover?.querySelectorAll('.stepper-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.target;
      const delta = Number.parseInt(btn.dataset.delta || '0', 10);
      if (target === 'adults') {
        state.travelers.adults = Math.min(9, Math.max(1, state.travelers.adults + delta));
      } else if (target === 'children') {
        state.travelers.children = Math.min(6, Math.max(0, state.travelers.children + delta));
      } else if (target === 'rooms') {
        state.travelers.rooms = Math.min(5, Math.max(1, state.travelers.rooms + delta));
      }
      updateTravelersDisplay();
    });
  });

  el.travelersDoneBtn?.addEventListener('click', () => {
    el.travelersPopover?.classList.add('hidden');
    el.travelersTrigger?.setAttribute('aria-expanded', 'false');
  });

  // Default dates
  el.inputCheckin.value = formatDateOffset(14);
  el.inputCheckout.value = formatDateOffset(17);

  // Mode & Trip-Type switchers
  el.tabFlights.addEventListener('click', () => setMode('flights'));
  el.tabHotels.addEventListener('click', () => setMode('hotels'));
  el.tabOneWay?.addEventListener('click', () => setTripType('oneway'));
  el.tabRoundTrip?.addEventListener('click', () => setTripType('roundtrip'));

  // Search form submit
  el.searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    el.originSuggestions?.classList.add('hidden');
    el.destSuggestions.classList.add('hidden');
    executeSearch();
  });

  // Origin Airport Autocomplete
  el.inputOrigin.addEventListener('focus', () => renderAirportDropdown(el.inputOrigin, el.originSuggestions, el.inputOrigin.value));
  el.inputOrigin.addEventListener('input', () => renderAirportDropdown(el.inputOrigin, el.originSuggestions, el.inputOrigin.value));
  el.originSuggestions?.addEventListener('click', (e) => {
    const item = e.target.closest('.autocomplete-item');
    if (!item) return;
    el.inputOrigin.value = `${item.dataset.city} (${item.dataset.iata})`;
    el.originSuggestions.classList.add('hidden');
    el.inputOrigin.setAttribute('aria-expanded', 'false');
  });

  // Destination Airport Autocomplete
  el.inputDestination.addEventListener('focus', () => renderAirportDropdown(el.inputDestination, el.destSuggestions, el.inputDestination.value));
  el.inputDestination.addEventListener('input', () => renderAirportDropdown(el.inputDestination, el.destSuggestions, el.inputDestination.value));

  el.destSuggestions.addEventListener('click', (e) => {
    const item = e.target.closest('.autocomplete-item');
    if (!item) return;
    el.inputDestination.value = `${item.dataset.city} (${item.dataset.iata})`;
    el.destSuggestions.classList.add('hidden');
    el.inputDestination.setAttribute('aria-expanded', 'false');
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-field-origin')) {
      el.originSuggestions?.classList.add('hidden');
      el.inputOrigin.setAttribute('aria-expanded', 'false');
    }
    if (!e.target.closest('.search-field-dest')) {
      el.destSuggestions.classList.add('hidden');
      el.inputDestination.setAttribute('aria-expanded', 'false');
    }
    if (!e.target.closest('.search-field-travelers')) {
      el.travelersPopover?.classList.add('hidden');
      el.travelersTrigger?.setAttribute('aria-expanded', 'false');
    }
  });

  // Swap origin & destination
  el.swapAirportsBtn?.addEventListener('click', () => {
    const tmp = el.inputOrigin.value;
    el.inputOrigin.value = el.inputDestination.value || 'Paris (CDG)';
    el.inputDestination.value = tmp;
  });

  // Sort & filter controls
  const setSort = (sortKey) => {
    state.sort = sortKey;
    el.sortCheapest?.classList.toggle('active', sortKey === 'cheapest');
    el.sortFastest?.classList.toggle('active', sortKey === 'fastest');
    el.sortBest?.classList.toggle('active', sortKey === 'best');
    renderResults();
  };

  el.sortCheapest.addEventListener('click', () => setSort('cheapest'));
  el.sortFastest?.addEventListener('click', () => setSort('fastest'));
  el.sortBest.addEventListener('click', () => setSort('best'));

  el.filterDirect?.addEventListener('click', () => {
    state.directOnly = !state.directOnly;
    el.filterDirect.classList.toggle('active', state.directOnly);
    el.filterDirect.setAttribute('aria-pressed', String(state.directOnly));
    renderResults();
  });

  el.filterAirline?.addEventListener('change', () => {
    state.airlineFilter = el.filterAirline.value;
    renderResults();
  });

  el.filterTime?.addEventListener('change', () => {
    state.timeFilter = el.filterTime.value;
    renderResults();
  });

  el.closeResultsBtn.addEventListener('click', () => {
    el.resultsSection.classList.add('hidden');
    el.stickySearchSummary?.classList.add('hidden');
  });

  // Hero & Header search triggers
  const focusSearch = () => {
    document.getElementById('search-dock').scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => el.inputDestination.focus(), 350);
  };
  el.heroCtaBtn.addEventListener('click', focusSearch);
  el.headerSearchBtn.addEventListener('click', focusSearch);

  // Popular Destination Cards
  document.querySelectorAll('#featured-destinations-grid .dest-card').forEach((card) => {
    card.addEventListener('click', () => {
      const city = card.dataset.city;
      const iata = card.dataset.iata;
      el.inputDestination.value = `${city} (${iata})`;
      executeSearch();
    });
  });

  el.viewAllDestBtn.addEventListener('click', openAllDestinationsModal);

  // Special Offer CTA — open booking details modal with Pack Voyage summary
  el.offerBookBtn.addEventListener('click', () => {
    const packSummary = [
      '• Offer: Pack Voyage — Schengen Visa File',
      '• Price: 500 DH',
      '• Included 1: 6-Month Travel Insurance',
      '• Included 2: Flight Reservation',
      '• Included 3: Hotel Reservation',
    ].join('\n');
    openBookingModal(packSummary, false, true);
  });

  // eVisa Services Grid & Region Filters
  const evisaGrid = document.getElementById('evisa-grid');
  const evisaCustomBtn = document.getElementById('evisa-custom-btn');

  if (evisaCustomBtn) {
    evisaCustomBtn.href = buildWhatsappUrl(
      'Hello Wijhati! I would like to inquire about eVisa / visa assistance for a destination not listed on the website.'
    );
    evisaCustomBtn.target = '_blank';
    evisaCustomBtn.rel = 'noopener noreferrer';
  }

  const renderEvisaGrid = (region = 'all') => {
    if (!evisaGrid) return;
    const items = region === 'all'
      ? EVISA_COUNTRIES
      : EVISA_COUNTRIES.filter((c) => c.region === region);

    evisaGrid.innerHTML = items
      .map((c) => {
        const waMsg = [
          `Hello Wijhati! I'd like to apply for an eVisa:`,
          `• Service: Electronic Visa (eVisa) Assistance`,
          `• Country: ${c.name}`,
          `• Estimated Processing: ${c.processingTime}`,
          `• Required Documents: ${c.docs}`,
        ].join('\n');
        return `
          <article class="evisa-card" data-country="${escapeHtml(c.id)}">
            <div class="evisa-photo-wrap">
              <img
                src="${escapeHtml(c.image)}"
                alt="${escapeHtml(c.name)} eVisa destination"
                class="evisa-img"
                loading="lazy"
                onerror="if(this.src!=='${escapeHtml(c.fallbackImage)}')this.src='${escapeHtml(c.fallbackImage)}'"
              />
              <span class="evisa-badge">eVisa</span>
            </div>
            <div class="evisa-card-body">
              <div class="evisa-info">
                <h3 class="evisa-country">${escapeHtml(c.name)}</h3>
                <p class="evisa-time">Processing: ${escapeHtml(c.processingTime)}</p>
              </div>
              <a
                href="${buildWhatsappUrl(waMsg)}"
                target="_blank"
                rel="noopener noreferrer"
                class="btn-whatsapp evisa-apply-btn"
                data-evisa="true"
              >
                Apply for eVisa →
              </a>
            </div>
          </article>
        `;
      })
      .join('');
  };

  renderEvisaGrid('all');

  document.querySelectorAll('.evisa-filter-row .filter-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.evisa-filter-row .filter-chip').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderEvisaGrid(btn.dataset.region || 'all');
    });
  });

  if (el.viewAllArticlesBtn) {
    el.viewAllArticlesBtn.addEventListener('click', openAllArticlesModal);
  }

  // Legal Footer Buttons
  document.querySelectorAll('[data-legal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const doc = LEGAL_DOCS[btn.dataset.legal];
      if (!doc) return;
      openModal(
        doc.title,
        `<div class="article-prose">${doc.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('')}</div>`
      );
    });
  });

  // Drawer Controls
  el.menuDrawerBtn.addEventListener('click', () => openDrawer({ showSettings: false }));
  el.footerSettingsLockBtn?.addEventListener('click', () => openDrawer({ showSettings: true }));
  el.closeDrawerBtn.addEventListener('click', closeDrawer);
  el.drawerBackdrop.addEventListener('click', closeDrawer);
  document.querySelectorAll('.drawer-nav-link').forEach((link) => {
    link.addEventListener('click', closeDrawer);
  });

  el.saveSettingsBtn.addEventListener('click', () => {
    state.settings.whatsappNumber =
      el.settingWhatsapp.value.replace(/\D/g, '') || '212600000000';
    state.settings.currency = el.settingCurrency.value || 'EUR';
    const rawMarkup = Number(el.settingMarkup.value);
    state.settings.markupPercent =
      Number.isFinite(rawMarkup) && rawMarkup >= 0 && rawMarkup <= 100 ? rawMarkup : 10;

    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.settings));
    applyLanguage();
    syncFooterWhatsapp();
    closeDrawer();

    if (!el.resultsSection.classList.contains('hidden')) {
      executeSearch();
    }
  });

  // Intercept flight, hotel, and room booking buttons to collect customer details & payment method
  const openBookingModal = (rawSummary, isHotel, isEvisa = false) => {
    const cleanLines = rawSummary
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !/^Hello\s+(Wijhati|Voyage)/i.test(l));

    const summaryHtml = cleanLines
      .map((line) => `<div class="booking-summary-line">${escapeHtml(line)}</div>`)
      .join('');

    const sectionLabel = isEvisa
      ? 'Selected eVisa Service Details'
      : isHotel
      ? 'Selected Hotel &amp; Stay Details'
      : 'Selected Flight Details';
    const modalHeading = isEvisa
      ? 'Apply for eVisa'
      : isHotel
      ? 'Complete Your Hotel Booking'
      : 'Complete Your Flight Booking';
    const deliverableLabel = isEvisa
      ? 'eVisa application'
      : isHotel
      ? 'hotel voucher'
      : 'flight ticket';
    const messageHeader = isEvisa
      ? 'eVisa application'
      : isHotel
      ? 'hotel booking'
      : 'flight booking';
    const detailsHeading = isEvisa
      ? 'EVISA DETAILS'
      : isHotel
      ? 'STAY DETAILS'
      : 'FLIGHT DETAILS';

    const html = `
      <div class="booking-summary-box">
        <div class="booking-summary-label">${sectionLabel}</div>
        ${summaryHtml}
      </div>

      <form class="booking-form" id="booking-customer-form">
        <div class="booking-form-grid">
          <div class="setting-group">
            <label for="bk-fullname" class="setting-label">Full Name (as on passport) *</label>
            <input type="text" id="bk-fullname" class="setting-input" placeholder="e.g. Mohamed El Amrani" required autocomplete="name" />
          </div>

          <div class="setting-group">
            <label for="bk-passport" class="setting-label">Passport Number ${isHotel && !isEvisa ? '(Optional)' : '*'}</label>
            <input type="text" id="bk-passport" class="setting-input" placeholder="e.g. AB123456" ${isHotel && !isEvisa ? '' : 'required'} autocomplete="off" />
          </div>

          <div class="setting-group">
            <label for="bk-phone" class="setting-label">Phone Number *</label>
            <input type="tel" id="bk-phone" class="setting-input" placeholder="e.g. +212 600 000 000" required autocomplete="tel" />
          </div>

          <div class="setting-group">
            <label for="bk-email" class="setting-label">Email Address *</label>
            <input type="email" id="bk-email" class="setting-input" placeholder="e.g. name@example.com" required autocomplete="email" />
          </div>
        </div>

        <div class="setting-group" style="margin-top: 14px;">
          <span class="setting-label">Payment Method *</span>
          <div class="payment-method-grid" role="radiogroup" aria-label="Payment Method">
            <label class="payment-option-card active" data-payment="Bank Transfer">
              <input type="radio" name="bk-payment" value="Bank Transfer" checked />
              <div>
                <div class="payment-option-title">Bank Transfer</div>
                <div class="payment-option-sub">RIB / Virement bancaire</div>
              </div>
            </label>
            <label class="payment-option-card" data-payment="QR Code Simple">
              <input type="radio" name="bk-payment" value="QR Code Simple" />
              <div>
                <div class="payment-option-title">QR Code Simple</div>
                <div class="payment-option-sub">Instant mobile QR payment</div>
              </div>
            </label>
          </div>
        </div>

        <div class="setting-group" style="margin-top: 12px;">
          <label for="bk-notes" class="setting-label">${isEvisa ? 'Preferred Travel Date / Notes (Optional)' : 'Special Requests / Notes (Optional)'}</label>
          <input type="text" id="bk-notes" class="setting-input" placeholder="${isEvisa ? 'e.g. Travel date, accompanying family members' : 'e.g. Window seat, early check-in, extra assistance'}" maxlength="200" />
        </div>

        <p class="booking-note">
          Your information and selected request will open directly in WhatsApp so our Wijhati team can review documents and assist with your ${deliverableLabel}.
        </p>

        <div class="booking-form-actions">
          <button type="button" class="btn-outline-sm" id="bk-cancel-btn">Cancel</button>
          <button type="submit" class="btn-whatsapp booking-submit-btn">
            ${isEvisa ? 'Send Application to WhatsApp →' : 'Send Booking to WhatsApp →'}
          </button>
        </div>
      </form>
    `;

    openModal(modalHeading, html);

    const form = document.getElementById('booking-customer-form');
    const paymentCards = form?.querySelectorAll('.payment-option-card') || [];
    paymentCards.forEach((card) => {
      card.addEventListener('click', () => {
        paymentCards.forEach((c) => c.classList.remove('active'));
        card.classList.add('active');
        const radio = card.querySelector('input[type="radio"]');
        if (radio) radio.checked = true;
      });
    });

    document.getElementById('bk-cancel-btn')?.addEventListener('click', closeModal);

    form?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const fullName = document.getElementById('bk-fullname')?.value.trim() || '';
      const passport = document.getElementById('bk-passport')?.value.trim().toUpperCase() || '';
      const phone = document.getElementById('bk-phone')?.value.trim() || '';
      const email = document.getElementById('bk-email')?.value.trim() || '';
      const notes = document.getElementById('bk-notes')?.value.trim() || '';
      const payment = form.querySelector('input[name="bk-payment"]:checked')?.value || 'Bank Transfer';

      const message = [
        `Hello Wijhati! I would like to submit this ${messageHeader}:`,
        ``,
        `--- ${detailsHeading} ---`,
        ...cleanLines,
        ``,
        `--- APPLICANT / CUSTOMER INFORMATION ---`,
        `• Full Name: ${fullName}`,
        `• Passport Number: ${passport || 'Not provided'}`,
        `• Phone Number: ${phone}`,
        `• Email Address: ${email}`,
        `• Payment Method: ${payment}`,
        ...(notes ? [`• Notes: ${notes}`] : []),
        ``,
        `Please share payment instructions (${payment}) and next steps for my ${deliverableLabel}.`,
      ].join('\n');

      const waUrl = buildWhatsappUrl(message);
      window.open(waUrl, '_blank', 'noopener,noreferrer');
      closeModal();
    });
  };

  document.addEventListener('click', (e) => {
    const waBtn = e.target.closest('a.btn-whatsapp');
    if (!waBtn) return;
    // Skip general concierge links in error/empty states
    if (waBtn.closest('.state-box')) return;
    // Intercept flight cards, hotel cards, flight fare modal, hotel room modal, and eVisa cards
    const inBookingSurface = waBtn.closest('.result-card, .detail-card, .detail-option-row, .evisa-card');
    if (!inBookingSurface) return;

    e.preventDefault();
    let rawText = '';
    try {
      const parsed = new URL(waBtn.href);
      rawText = parsed.searchParams.get('text') || '';
    } catch {
      rawText = '';
    }
    const isHotel = Boolean(waBtn.closest('.hotel-card, .detail-option-row')) || /hotel|room|stay/i.test(rawText);
    const isEvisa = Boolean(waBtn.closest('.evisa-card'));
    openBookingModal(rawText, isHotel, isEvisa);
  });

  // Modal close
  el.closeModalBtn.addEventListener('click', closeModal);
  el.modalBackdrop.addEventListener('click', (e) => {
    if (e.target === el.modalBackdrop) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeModal();
      closeDrawer();
    }
  });
}

function init3DEffects() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const tiltSelector = '.dest-card, .result-card, .blog-card, .evisa-card, .trust-item, .offer-banner, .detail-card';

  const getMaxTilt = (card) => {
    if (card.classList.contains('offer-banner')) return 2.8;
    if (card.classList.contains('result-card') || card.classList.contains('detail-card')) return 3.6;
    if (card.classList.contains('trust-item') || card.classList.contains('evisa-card')) return 5.0;
    return 6.5; // dest-card & blog-card
  };

  if (canHover) {
    let activeCard = null;
    let rafId = null;
    let lastEvent = null;

    const resetCard = (card) => {
      if (!card) return;
      card.classList.remove('is-tilting');
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
      card.style.setProperty('--tz', '0px');
      card.style.setProperty('--glare-opacity', '0');
    };

    const applyTilt = () => {
      rafId = null;
      if (!activeCard || !lastEvent) return;
      const rect = activeCard.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const px = Math.min(1, Math.max(0, (lastEvent.clientX - rect.left) / rect.width));
      const py = Math.min(1, Math.max(0, (lastEvent.clientY - rect.top) / rect.height));
      const maxTilt = getMaxTilt(activeCard);

      const ry = ((px - 0.5) * 2 * maxTilt).toFixed(2);
      const rx = ((0.5 - py) * 2 * maxTilt).toFixed(2);

      activeCard.style.setProperty('--rx', `${rx}deg`);
      activeCard.style.setProperty('--ry', `${ry}deg`);
      activeCard.style.setProperty('--tz', activeCard.classList.contains('offer-banner') ? '6px' : '12px');
      activeCard.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
      activeCard.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
      activeCard.style.setProperty('--glare-opacity', '1');
    };

    document.addEventListener('pointermove', (e) => {
      const target = e.target.closest?.(tiltSelector);
      if (target !== activeCard) {
        resetCard(activeCard);
        activeCard = target;
        if (activeCard) activeCard.classList.add('is-tilting');
      }
      if (!activeCard) return;
      lastEvent = e;
      if (!rafId) rafId = requestAnimationFrame(applyTilt);
    }, { passive: true });

    document.addEventListener('pointerleave', () => {
      resetCard(activeCard);
      activeCard = null;
    });

    window.addEventListener('scroll', () => {
      if (activeCard) {
        resetCard(activeCard);
        activeCard = null;
      }
    }, { passive: true });
  }

  // Subtle 3D scroll reveal for static editorial sections
  const revealTargets = document.querySelectorAll('.trust-item, #featured-destinations-grid .dest-card, .offer-banner, .blog-card');
  if ('IntersectionObserver' in window && revealTargets.length > 0) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -24px 0px' }
    );

    revealTargets.forEach((node, idx) => {
      node.classList.add('reveal-3d');
      node.style.transitionDelay = `${(idx % 4) * 55}ms`;
      observer.observe(node);
    });
  }
}

initSettings().then(() => {
  bindEvents();
  init3DEffects();
});
