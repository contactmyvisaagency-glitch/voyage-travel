import { TtlCache } from './cache.js';
import {
  addDaysIso,
  sanitizeAdults,
  sanitizeCurrency,
  sanitizeDate,
  sanitizeIata,
  searchHotels as searchHotelsScrappa,
  getHotelRoomPrices as getHotelRoomsScrappa,
} from './scrappa.js';

const CACHE_TTL_MS = 15 * 60 * 1000; // 15 minutes
const UPSTREAM_TIMEOUT_MS = 25 * 1000; // 25 seconds
const DUFFEL_BASE = 'https://api.duffel.com';

const flightCache = new TtlCache(CACHE_TTL_MS);
const hotelCache = new TtlCache(CACHE_TTL_MS);
const detailsCache = new TtlCache(CACHE_TTL_MS);

function sanitizeChildren(val) {
  const n = Number.parseInt(val, 10);
  if (Number.isNaN(n) || n < 0) return 0;
  return Math.min(n, 6);
}

function sanitizeRooms(val) {
  const n = Number.parseInt(val, 10);
  if (Number.isNaN(n) || n < 1) return 1;
  return Math.min(n, 5);
}

const CITY_COORDS = {
  paris: { latitude: 48.8566, longitude: 2.3522 },
  santorini: { latitude: 36.3932, longitude: 25.4615 },
  dubai: { latitude: 25.2048, longitude: 55.2708 },
  istanbul: { latitude: 41.0082, longitude: 28.9784 },
  madrid: { latitude: 40.4168, longitude: -3.7038 },
  marrakech: { latitude: 31.6295, longitude: -7.9811 },
  casablanca: { latitude: 33.5731, longitude: -7.5898 },
  tangier: { latitude: 35.7595, longitude: -5.834 },
  rabat: { latitude: 34.0209, longitude: -6.8416 },
  agadir: { latitude: 30.4278, longitude: -9.5981 },
  fes: { latitude: 34.0181, longitude: -5.0078 },
  london: { latitude: 51.5074, longitude: -0.1278 },
  barcelona: { latitude: 41.3874, longitude: 2.1686 },
  rome: { latitude: 41.9028, longitude: 12.4964 },
  amsterdam: { latitude: 52.3676, longitude: 4.9041 },
  lisbon: { latitude: 38.7223, longitude: -9.1393 },
  doha: { latitude: 25.2854, longitude: 51.531 },
  cairo: { latitude: 30.0444, longitude: 31.2357 },
  'new york': { latitude: 40.7128, longitude: -74.006 },
  montreal: { latitude: 45.5017, longitude: -73.5673 },
};

function requireDuffelToken() {
  const token = process.env.DUFFEL_API_TOKEN?.trim();
  if (!token) {
    const err = new Error('Duffel API is not configured yet. Please add DUFFEL_API_TOKEN to your Render environment variables.');
    err.status = 503;
    throw err;
  }
  return token;
}

async function duffelFetch(path, { method = 'GET', body = null } = {}) {
  const token = requireDuffelToken();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);

  try {
    const res = await fetch(`${DUFFEL_BASE}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        'Duffel-Version': 'v2',
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: controller.signal,
    });

    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      const firstErr = json?.errors?.[0];
      const msg = firstErr?.message || `Duffel API returned ${res.status}`;
      const error = new Error(msg);
      error.status = res.status;
      throw error;
    }
    return json;
  } finally {
    clearTimeout(timer);
  }
}

function parseIsoDurationMinutes(iso) {
  if (!iso || typeof iso !== 'string') return 180;
  const match = iso.match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/);
  if (!match) return 180;
  const days = Number(match[1] || 0);
  const hours = Number(match[2] || 0);
  const mins = Number(match[3] || 0);
  return days * 24 * 60 + hours * 60 + mins || 180;
}

function isDuffelTestAirline(name, code) {
  return /duffel/i.test(String(name || '')) || String(code || '').trim().toUpperCase() === 'ZZ';
}

function extractFareOption(offer, origin, destination, date, returnDate) {
  const slices = Array.isArray(offer.slices) ? offer.slices : [];
  const outSlice = slices[0] || {};
  const outSegments = Array.isArray(outSlice.segments) ? outSlice.segments : [];
  const firstSeg = outSegments[0] || {};
  const lastSeg = outSegments[outSegments.length - 1] || firstSeg;

  const carrierCode = firstSeg.marketing_carrier?.iata_code || offer.owner?.iata_code || '';
  const flightNum = firstSeg.marketing_carrier_flight_number || '';
  const flightNumber = `${carrierCode} ${flightNum}`.trim() || offer.id;

  const rawOwner = offer.owner?.name || '';
  const rawMarketing = firstSeg.marketing_carrier?.name || '';
  const rawOperating = firstSeg.operating_carrier?.name || '';
  const airline =
    (!isDuffelTestAirline(rawOwner, offer.owner?.iata_code) && rawOwner) ||
    (!isDuffelTestAirline(rawMarketing, firstSeg.marketing_carrier?.iata_code) && rawMarketing) ||
    (!isDuffelTestAirline(rawOperating, firstSeg.operating_carrier?.iata_code) && rawOperating) ||
    rawOwner ||
    rawMarketing ||
    'Airline';

  const departureTime = firstSeg.departing_at ? firstSeg.departing_at.slice(11, 16) : '09:00';
  const arrivalTime = lastSeg.arriving_at ? lastSeg.arriving_at.slice(11, 16) : '12:00';
  const durationMinutes = parseIsoDurationMinutes(outSlice.duration);
  const stops = Math.max(0, outSegments.length - 1);

  const retSlice = slices[1] || null;
  let returnInfo = null;
  if (retSlice) {
    const retSegs = Array.isArray(retSlice.segments) ? retSlice.segments : [];
    const rFirst = retSegs[0] || {};
    const rLast = retSegs[retSegs.length - 1] || rFirst;
    const rCarrier = rFirst.marketing_carrier?.iata_code || carrierCode;
    const rNum = rFirst.marketing_carrier_flight_number || '';
    returnInfo = {
      origin: rFirst.origin?.iata_code || destination,
      destination: rLast.destination?.iata_code || origin,
      flightNumber: `${rCarrier} ${rNum}`.trim(),
      departureTime: rFirst.departing_at ? rFirst.departing_at.slice(11, 16) : '',
      arrivalTime: rLast.arriving_at ? rLast.arriving_at.slice(11, 16) : '',
      durationMinutes: parseIsoDurationMinutes(retSlice.duration),
      stops: Math.max(0, retSegs.length - 1),
    };
  }

  const pax = firstSeg.passengers?.[0] || {};
  const baggages = Array.isArray(pax.baggages) ? pax.baggages : [];
  const carryOn = baggages.find((b) => b.type === 'carry_on');
  const checked = baggages.find((b) => b.type === 'checked');
  const cabinBags = carryOn ? Number(carryOn.quantity || 0) : 1;
  const checkedBags = checked ? Number(checked.quantity || 0) : 0;

  const availableServices = Array.isArray(offer.available_services) ? offer.available_services : [];
  const baggageServices = availableServices
    .filter((s) => s.type === 'baggage' && Number(s.total_amount) > 0)
    .slice(0, 3)
    .map((s) => ({
      id: s.id,
      weightKg: s.metadata?.maximum_weight_kg || 23,
      type: s.metadata?.type || 'checked',
      price: Math.round(Number(s.total_amount)),
      currency: sanitizeCurrency(s.total_currency, offer.total_currency || 'EUR'),
      live: true,
    }));

  const layoverAirport = stops > 0 && outSegments.length > 1
    ? outSegments[0].destination?.iata_code || ''
    : '';
  let layoverMinutes = 0;
  if (stops > 0 && outSegments[0]?.arriving_at && outSegments[1]?.departing_at) {
    const arr = new Date(outSegments[0].arriving_at).getTime();
    const dep = new Date(outSegments[1].departing_at).getTime();
    if (!Number.isNaN(arr) && !Number.isNaN(dep) && dep > arr) {
      layoverMinutes = Math.round((dep - arr) / 60000);
    }
  }

  const fareName =
    outSlice.fare_brand_name ||
    pax.cabin_class_marketing_name ||
    (pax.cabin_class ? pax.cabin_class.charAt(0).toUpperCase() + pax.cabin_class.slice(1) : 'Economy');

  const price = Math.round(Number(offer.total_amount || 0));
  const currency = sanitizeCurrency(offer.total_currency, 'EUR');

  return {
    id: offer.id,
    offerId: offer.id,
    airline,
    carrierCode,
    flightNumber,
    origin: firstSeg.origin?.iata_code || origin,
    originCity: firstSeg.origin?.city_name || '',
    destination: lastSeg.destination?.iata_code || destination,
    destinationCity: lastSeg.destination?.city_name || '',
    aircraft: firstSeg.aircraft?.name || '',
    layoverAirport,
    layoverMinutes,
    departureDate: date,
    returnDate: returnDate || null,
    returnInfo,
    tripType: returnDate ? 'roundtrip' : 'oneway',
    departureTime,
    arrivalTime,
    durationMinutes,
    stops,
    stopLabel: stops === 0 ? 'Direct' : `${stops} Stop${stops > 1 ? 's' : ''}`,
    basePrice: price,
    currency,
    fareName,
    cabinBags,
    checkedBags,
    cabinBagSpec: carryOn?.maximum_weight_kg ? `${carryOn.maximum_weight_kg} kg` : '8 kg · 55×40×20 cm',
    checkedBagSpec: checked?.maximum_weight_kg ? `${checked.maximum_weight_kg} kg` : '23 kg · 158 cm',
    extraBagOptions: baggageServices,
    refundable: Boolean(offer.conditions?.refund_before_departure?.allowed),
    changeable: Boolean(offer.conditions?.change_before_departure?.allowed),
    liveMode: Boolean(offer.live_mode),
  };
}

function groupOffersIntoFlights(offers, origin, destination, date, returnDate) {
  const normalized = offers
    .map((o) => extractFareOption(o, origin, destination, date, returnDate))
    .filter((item) => !isDuffelTestAirline(item.airline, item.carrierCode))
    .sort((a, b) => a.basePrice - b.basePrice);

  const groups = new Map();

  for (const item of normalized) {
    // Group by airline + outbound flight + times + stops so each physical flight appears once
    const groupKey = [
      item.airline,
      item.flightNumber,
      item.departureTime,
      item.arrivalTime,
      item.stops,
      item.returnInfo ? `${item.returnInfo.flightNumber}-${item.returnInfo.departureTime}` : 'ow',
    ].join('|');

    if (!groups.has(groupKey)) {
      groups.set(groupKey, {
        ...item,
        fareOptions: [],
        _seenFares: new Set(),
      });
    }

    const group = groups.get(groupKey);
    const fareDedupeKey = `${item.fareName.toLowerCase()}|${item.basePrice}`;
    if (!group._seenFares.has(fareDedupeKey) && group.fareOptions.length < 6) {
      group._seenFares.add(fareDedupeKey);
      group.fareOptions.push({
        offerId: item.offerId,
        fareName: item.fareName,
        basePrice: item.basePrice,
        currency: item.currency,
        cabinBags: item.cabinBags,
        checkedBags: item.checkedBags,
        cabinBagSpec: item.cabinBagSpec,
        checkedBagSpec: item.checkedBagSpec,
        extraBagOptions: item.extraBagOptions,
        refundable: item.refundable,
        changeable: item.changeable,
      });
    }
  }

  return Array.from(groups.values())
    .slice(0, 15)
    .map(({ _seenFares, ...flight }) => flight);
}

export async function searchDuffelFlights({ origin, destination, date, returnDate = null, adults = 1, children = 0 }) {
  const cleanOrigin = sanitizeIata(origin, 'CMN');
  const cleanDest = sanitizeIata(destination, 'CDG');
  const cleanDate = sanitizeDate(date);
  const cleanReturn = returnDate ? sanitizeDate(returnDate) : null;
  const cleanAdults = sanitizeAdults(adults);
  const cleanChildren = sanitizeChildren(children);

  const cacheKey = `duffel-fl-v5:${cleanOrigin}:${cleanDest}:${cleanDate}:${cleanReturn || 'oneway'}:${cleanAdults}:${cleanChildren}`;
  const cached = flightCache.get(cacheKey);
  if (cached) return { ...cached, cached: true };

  const slices = [
    { origin: cleanOrigin, destination: cleanDest, departure_date: cleanDate },
  ];
  if (cleanReturn) {
    slices.push({ origin: cleanDest, destination: cleanOrigin, departure_date: cleanReturn });
  }

  const passengers = [
    ...Array.from({ length: cleanAdults }, () => ({ type: 'adult' })),
    ...Array.from({ length: cleanChildren }, () => ({ type: 'child' })),
  ];

  const json = await duffelFetch('/air/offer_requests?return_offers=true', {
    method: 'POST',
    body: {
      data: {
        slices,
        passengers,
      },
    },
  });

  const rawOffers = Array.isArray(json?.data?.offers) ? json.data.offers : [];
  const flights = groupOffersIntoFlights(rawOffers, cleanOrigin, cleanDest, cleanDate, cleanReturn);

  const isLiveToken = process.env.DUFFEL_API_TOKEN?.trim().startsWith('duffel_live_');
  const payload = {
    source: 'duffel',
    liveMode: Boolean(isLiveToken && flights.every((f) => f.liveMode !== false)),
    cached: false,
    query: { origin: cleanOrigin, destination: cleanDest, date: cleanDate, returnDate: cleanReturn, adults: cleanAdults, children: cleanChildren },
    flights,
  };
  flightCache.set(cacheKey, payload);
  return payload;
}

export async function getDuffelOfferDetails({ offerId }) {
  if (!offerId) {
    const err = new Error('Missing offerId for flight details.');
    err.status = 400;
    throw err;
  }
  const cacheKey = `duffel-offer:${offerId}`;
  const cached = detailsCache.get(cacheKey);
  if (cached) return { ...cached, cached: true };

  const json = await duffelFetch(`/air/offers/${encodeURIComponent(offerId)}?return_available_services=true`);
  const offer = json?.data || {};
  const slices = Array.isArray(offer.slices) ? offer.slices : [];
  const firstSeg = slices[0]?.segments?.[0] || {};
  const baggages = firstSeg.passengers?.[0]?.baggages || [];
  const carryOn = baggages.find((b) => b.type === 'carry_on');
  const checked = baggages.find((b) => b.type === 'checked');

  const baggageSummary = baggages.length > 0
    ? baggages.map((b) => `${b.quantity}x ${b.type === 'checked' ? 'Checked Bag' : 'Cabin Bag'}`).join(', ')
    : 'Carry-on included';

  const refundAllowed = Boolean(offer.conditions?.refund_before_departure?.allowed);
  const changeAllowed = Boolean(offer.conditions?.change_before_departure?.allowed);

  const formattedSlices = slices.map((s, idx) => {
    const segs = Array.isArray(s.segments) ? s.segments : [];
    const f = segs[0] || {};
    const l = segs[segs.length - 1] || f;
    const segmentsDetail = segs.map((seg, sIdx) => {
      let layoverMinutes = 0;
      if (sIdx < segs.length - 1 && seg.arriving_at && segs[sIdx + 1]?.departing_at) {
        const arr = new Date(seg.arriving_at).getTime();
        const depNext = new Date(segs[sIdx + 1].departing_at).getTime();
        if (!Number.isNaN(arr) && !Number.isNaN(depNext) && depNext > arr) {
          layoverMinutes = Math.round((depNext - arr) / 60000);
        }
      }
      return {
        origin: seg.origin?.iata_code || '',
        destination: seg.destination?.iata_code || '',
        departureDate: seg.departing_at ? seg.departing_at.slice(0, 10) : '',
        departureTime: seg.departing_at ? seg.departing_at.slice(11, 16) : '',
        arrivalTime: seg.arriving_at ? seg.arriving_at.slice(11, 16) : '',
        flightNumber: `${seg.marketing_carrier?.iata_code || ''} ${seg.marketing_carrier_flight_number || ''}`.trim(),
        airline:
          (!isDuffelTestAirline(seg.marketing_carrier?.name, seg.marketing_carrier?.iata_code) && seg.marketing_carrier?.name) ||
          (!isDuffelTestAirline(seg.operating_carrier?.name, seg.operating_carrier?.iata_code) && seg.operating_carrier?.name) ||
          (!isDuffelTestAirline(offer.owner?.name, offer.owner?.iata_code) && offer.owner?.name) ||
          'Airline',
        durationMinutes: parseIsoDurationMinutes(seg.duration),
        layoverMinutes,
        layoverAirport: seg.destination?.iata_code || '',
      };
    });

    return {
      label: idx === 0 ? 'Outbound' : 'Return',
      origin: f.origin?.iata_code || '',
      destination: l.destination?.iata_code || '',
      departureDate: f.departing_at ? f.departing_at.slice(0, 10) : '',
      departureTime: f.departing_at ? f.departing_at.slice(11, 16) : '',
      arrivalTime: l.arriving_at ? l.arriving_at.slice(11, 16) : '',
      flightNumber: `${f.marketing_carrier?.iata_code || ''} ${f.marketing_carrier_flight_number || ''}`.trim(),
      durationMinutes: parseIsoDurationMinutes(s.duration),
      stops: Math.max(0, segs.length - 1),
      segments: segmentsDetail,
    };
  });

  const totalAmount = Math.round(Number(offer.total_amount || 0));
  const baseAmount = Math.round(Number(offer.base_amount || 0));
  const taxAmount = Math.round(Number(offer.tax_amount || (totalAmount > baseAmount && baseAmount > 0 ? totalAmount - baseAmount : 0)));

  const detailProvider =
    (!isDuffelTestAirline(offer.owner?.name, offer.owner?.iata_code) && offer.owner?.name) ||
    (!isDuffelTestAirline(firstSeg.marketing_carrier?.name, firstSeg.marketing_carrier?.iata_code) && firstSeg.marketing_carrier?.name) ||
    'Airline Direct';

  const options = [
    {
      id: offer.id,
      provider: detailProvider,
      cabin: firstSeg.passengers?.[0]?.cabin_class_marketing_name || 'Economy',
      baggage: baggageSummary,
      cabinBags: carryOn ? carryOn.quantity : 1,
      checkedBags: checked ? checked.quantity : 0,
      refundable: refundAllowed,
      changeable: changeAllowed,
      slices: formattedSlices,
      baseAmount,
      taxAmount,
      price: totalAmount,
      currency: sanitizeCurrency(offer.total_currency, 'EUR'),
    },
  ];

  const payload = { source: 'duffel', cached: false, options };
  detailsCache.set(cacheKey, payload);
  return payload;
}

function calcNights(checkin, checkout) {
  const start = new Date(`${checkin}T00:00:00Z`).getTime();
  const end = new Date(`${checkout}T00:00:00Z`).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return 1;
  return Math.max(1, Math.round((end - start) / (1000 * 60 * 60 * 24)));
}

const coordsCache = new TtlCache(24 * 60 * 60 * 1000); // 24 hours

async function resolveCityCoords(city) {
  const clean = String(city || '').trim();
  const key = clean.toLowerCase();
  if (!key) return null;

  if (CITY_COORDS[key]) return CITY_COORDS[key];
  const cached = coordsCache.get(key);
  if (cached) return cached;

  try {
    const json = await duffelFetch(`/places/suggestions?query=${encodeURIComponent(clean)}`);
    const raw = Array.isArray(json?.data) ? json.data : [];
    const match =
      raw.find((item) => item.type === 'city' && Number.isFinite(Number(item.latitude)) && Number.isFinite(Number(item.longitude))) ||
      raw.find((item) => Number.isFinite(Number(item.latitude)) && Number.isFinite(Number(item.longitude)));
    if (match) {
      const coords = {
        latitude: Number(match.latitude),
        longitude: Number(match.longitude),
      };
      coordsCache.set(key, coords);
      return coords;
    }
  } catch (err) {
    console.warn('[Duffel Geocode Warning]', err.message);
  }
  return null;
}

export async function searchDuffelHotels({ city, checkin, checkout, adults = 2, children = 0, rooms = 1, currency = 'EUR' }) {
  const effectiveCheckout = checkout || addDaysIso(checkin, 3);
  const cleanAdults = sanitizeAdults(adults);
  const cleanChildren = sanitizeChildren(children);
  const cleanRooms = sanitizeRooms(rooms);
  const cacheKey = `duffel-ht-v3:${city.toLowerCase()}:${checkin}:${effectiveCheckout}:${cleanAdults}:${cleanChildren}:${cleanRooms}:${currency}`;
  const cached = hotelCache.get(cacheKey);
  if (cached) return { ...cached, cached: true };

  const coords = await resolveCityCoords(city);
  if (!coords) {
    if (process.env.SCRAPPA_API_KEY?.trim()) {
      return searchHotelsScrappa({ city, checkin, checkout: effectiveCheckout, adults: cleanAdults, currency });
    }
    const err = new Error(`Could not locate "${city}". Please try a full city name (e.g. Paris, Tokyo, Marrakech, Nice, Malaga).`);
    err.status = 400;
    throw err;
  }

  try {
    const guests = [
      ...Array.from({ length: cleanAdults }, () => ({ type: 'adult' })),
      ...Array.from({ length: cleanChildren }, () => ({ type: 'child', age: 8 })),
    ];
    const json = await duffelFetch('/stays/search', {
      method: 'POST',
      body: {
        data: {
          location: {
            radius: 25,
            geographic_coordinates: coords,
          },
          check_in_date: checkin,
          check_out_date: effectiveCheckout,
          guests,
          rooms: cleanRooms,
        },
      },
    });

    const nights = calcNights(checkin, effectiveCheckout);
    const results = Array.isArray(json?.data?.results) ? json.data.results : [];
    const hotels = results.slice(0, 50).map((item) => {
      const acc = item.accommodation || {};
      const total = Math.round(Number(item.cheapest_rate_total_amount || 0));
      const perNight = Math.round(total / nights);
      const photos = Array.isArray(acc.photos)
        ? acc.photos.slice(0, 8).map((p) => p?.url).filter(Boolean)
        : [];
      const photo = photos[0] || '/assets/images/blog-europe.jpg';
      const amenities = Array.isArray(acc.amenities)
        ? acc.amenities
            .slice(0, 8)
            .map((a) => (typeof a === 'string' ? a : a?.description || a?.type || ''))
            .filter(Boolean)
        : [];
      const addrObj = acc.location?.address || {};
      const address = addrObj.line_one || addrObj.city_name || city;
      const fullAddress = [addrObj.line_one, addrObj.city_name, addrObj.postal_code, addrObj.country_code]
        .filter(Boolean)
        .join(', ') || address;
      const geo = acc.location?.geographic_coordinates || {};
      const latitude = Number.isFinite(Number(geo.latitude)) ? Number(geo.latitude) : null;
      const longitude = Number.isFinite(Number(geo.longitude)) ? Number(geo.longitude) : null;
      return {
        id: item.id,
        searchResultId: item.id,
        name: acc.name || `Hotel in ${city}`,
        area: address,
        fullAddress,
        latitude,
        longitude,
        city,
        checkin,
        checkout: effectiveCheckout,
        nights,
        adults: cleanAdults,
        children: cleanChildren,
        rooms: cleanRooms,
        rating: Number.isFinite(Number(acc.review_score || acc.rating)) && Number(acc.review_score || acc.rating) > 0
          ? Number(acc.review_score || acc.rating)
          : null,
        reviews: Number.isFinite(Number(acc.ratings_count)) && Number(acc.ratings_count) > 0
          ? Number(acc.ratings_count)
          : null,
        basePricePerNight: perNight,
        baseTotalPrice: total,
        currency: sanitizeCurrency(item.cheapest_rate_currency, currency),
        image: photo,
        photos: photos.length > 0 ? photos : [photo],
        amenities,
        hotelUrl: '',
      };
    });

    const isLiveToken = process.env.DUFFEL_API_TOKEN?.trim().startsWith('duffel_live_');
    const payload = {
      source: 'duffel',
      liveMode: Boolean(isLiveToken),
      cached: false,
      query: { city, checkin, checkout: effectiveCheckout, adults: cleanAdults, children: cleanChildren, rooms: cleanRooms, currency },
      hotels,
    };
    hotelCache.set(cacheKey, payload);
    return payload;
  } catch (err) {
    // If Duffel Stays isn't enabled on the user's Duffel account, fall back to Scrappa if configured
    if (process.env.SCRAPPA_API_KEY?.trim()) {
      return searchHotelsScrappa({ city, checkin, checkout: effectiveCheckout, adults: cleanAdults, currency });
    }
    throw err;
  }
}

export async function getDuffelHotelRates({ searchResultId, hotelId, hotelUrl, checkin, checkout, adults = 2, currency = 'EUR' }) {
  if (!searchResultId || !searchResultId.startsWith('srr_')) {
    if (process.env.SCRAPPA_API_KEY?.trim() && hotelUrl) {
      return getHotelRoomsScrappa({ hotelId, hotelUrl, checkin, checkout, adults, currency });
    }
    const err = new Error('Live room rates require a Duffel Stays search result.');
    err.status = 400;
    throw err;
  }

  const cacheKey = `duffel-rates:${searchResultId}`;
  const cached = detailsCache.get(cacheKey);
  if (cached) return { ...cached, cached: true };

  const json = await duffelFetch(`/stays/search_results/${encodeURIComponent(searchResultId)}/actions/fetch_all_rates`, {
    method: 'POST',
  });

  const roomsRaw = Array.isArray(json?.data?.accommodation?.rooms) ? json.data.accommodation.rooms : [];
  const rooms = [];
  for (const room of roomsRaw) {
    const rates = Array.isArray(room.rates) ? room.rates : [];
    for (const rate of rates) {
      const boardStr = rate.board_type ? rate.board_type.replace(/_/g, ' ') : 'Room Only';
      const hasBreakfast = /breakfast|half board|full board|all inclusive/i.test(boardStr);
      const freeCancellation = Boolean(rate.cancellation_timeline?.[0]?.before);
      rooms.push({
        id: rate.id,
        name: room.name || 'Room',
        mealPlan: boardStr,
        hasBreakfast,
        freeCancellation,
        cancellation: freeCancellation ? 'Free cancellation available' : 'Non-refundable / See policy',
        price: Math.round(Number(rate.total_amount || 0)),
        currency: sanitizeCurrency(rate.total_currency, currency),
      });
    }
  }

  const payload = { source: 'duffel', cached: false, rooms: rooms.slice(0, 15) };
  detailsCache.set(cacheKey, payload);
  return payload;
}

const placesCache = new TtlCache(60 * 60 * 1000); // 1 hour

export async function searchDuffelPlaces(query) {
  const clean = String(query || '').trim().slice(0, 60);
  if (clean.length < 2) return [];

  const cacheKey = `places:${clean.toLowerCase()}`;
  const cached = placesCache.get(cacheKey);
  if (cached) return cached;

  const json = await duffelFetch(`/places/suggestions?query=${encodeURIComponent(clean)}`);
  const raw = Array.isArray(json?.data) ? json.data : [];

  const seen = new Set();
  const places = [];
  for (const item of raw) {
    const iata = String(item.iata_code || '').trim().toUpperCase();
    if (!iata || iata.length !== 3 || seen.has(iata)) continue;
    seen.add(iata);
    const cityName = item.city_name || item.city?.name || item.name || iata;
    const countryName = item.country_name || item.iata_country_code || '';
    const airportName = item.type === 'city' ? `${cityName} (All Airports)` : (item.name || `${cityName} Airport`);
    places.push({
      iata,
      city: cityName,
      country: countryName,
      airport: airportName,
      type: item.type || 'airport',
    });
    if (places.length >= 20) break;
  }

  placesCache.set(cacheKey, places);
  return places;
}

