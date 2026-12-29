import { TtlCache } from './cache.js';

const CACHE_TTL_MS = 20 * 60 * 1000; // 20 minutes
const UPSTREAM_TIMEOUT_MS = 25 * 1000; // 25 seconds

const flightCache = new TtlCache(CACHE_TTL_MS);
const hotelCache = new TtlCache(CACHE_TTL_MS);

const IATA_RE = /^[A-Z]{3}$/;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ALLOWED_CURRENCIES = new Set(['EUR', 'USD', 'MAD']);

export function sanitizeIata(value, fallback = '') {
  const cleaned = String(value || fallback).trim().toUpperCase().replace(/[^A-Z]/g, '');
  return IATA_RE.test(cleaned) ? cleaned : null;
}

export function sanitizeDate(value) {
  const cleaned = String(value || '').trim();
  if (!ISO_DATE_RE.test(cleaned)) return null;
  const parsed = new Date(`${cleaned}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? null : cleaned;
}

export function addDaysIso(isoDate, days) {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function sanitizeCity(value) {
  const cleaned = String(value || '')
    .trim()
    .replace(/[^\p{L}\p{N}\s,.-]/gu, '')
    .slice(0, 80);
  return cleaned.length >= 2 ? cleaned : null;
}

export function sanitizeAdults(value) {
  const num = Number.parseInt(String(value || '2'), 10);
  if (Number.isNaN(num) || num < 1) return 1;
  if (num > 9) return 9;
  return num;
}

export function sanitizeCurrency(value, fallback = 'EUR') {
  const upper = String(value || fallback).trim().toUpperCase();
  return ALLOWED_CURRENCIES.has(upper) ? upper : 'EUR';
}

async function fetchWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function normalizeFlightItem(flight, idx, origin, destination, date, returnDate = null) {
  const legs = Array.isArray(flight?.legs) ? flight.legs : [];
  const firstLeg = legs[0] || {};
  const lastLeg = legs[legs.length - 1] || firstLeg;

  const airline =
    firstLeg.airline ||
    firstLeg.airline_name ||
    flight.airline ||
    'Partner Carrier';
  const flightNumber =
    firstLeg.flight_number ||
    firstLeg.flightNumber ||
    flight.flight_number ||
    `WJ ${100 + idx}`;

  const departureTime =
    firstLeg.departure_time ||
    firstLeg.departureTime ||
    flight.departure_time ||
    '09:00';
  const arrivalTime =
    lastLeg.arrival_time ||
    lastLeg.arrivalTime ||
    flight.arrival_time ||
    '12:30';

  const durationMinutes =
    Number(flight.total_duration_minutes || flight.duration_minutes || 0) || 180;
  const stops = Math.max(0, legs.length > 0 ? legs.length - 1 : Number(flight.stops || 0));

  const rawPrice =
    typeof flight.price === 'object' ? flight.price?.amount : flight.price;
  const basePrice = Number(String(rawPrice ?? 0).replace(/[^0-9.]/g, '')) || 0;
  const currency = sanitizeCurrency(flight.currency || flight.price?.currency, 'EUR');

  return {
    id: flight.id || `scrappa-fl-${origin}-${destination}-${idx}`,
    airline,
    flightNumber,
    origin: firstLeg.origin || origin,
    destination: lastLeg.destination || destination,
    departureDate: date,
    returnDate: returnDate || null,
    tripType: returnDate ? 'roundtrip' : 'oneway',
    departureTime,
    arrivalTime,
    durationMinutes,
    stops,
    stopLabel: stops === 0 ? 'Direct' : `${stops} Stop${stops > 1 ? 's' : ''}`,
    basePrice,
    currency,
    bookingToken: flight.booking_token || flight.token || '',
    legs: legs.map((leg) => ({
      origin: leg.origin || origin,
      destination: leg.destination || destination,
      airline: leg.airline || leg.airline_name || airline,
      flightNumber: leg.flight_number || flightNumber,
      departureTime: leg.departure_time || departureTime,
      arrivalTime: leg.arrival_time || arrivalTime,
    })),
  };
}

function parseNumericPrice(raw) {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : 0;
  const str = String(raw ?? '').trim();
  if (!str) return 0;
  // Handle "1.250,50" European format vs "1,250.50" US format
  const cleaned = str.replace(/[^0-9.,]/g, '');
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(cleaned)) {
    return Number(cleaned.replace(/\./g, '').replace(',', '.')) || 0;
  }
  return Number(cleaned.replace(/,/g, '')) || 0;
}

function calcNights(checkin, checkout) {
  const start = new Date(`${checkin}T00:00:00Z`).getTime();
  const end = new Date(`${checkout}T00:00:00Z`).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return 1;
  return Math.max(1, Math.round((end - start) / (1000 * 60 * 60 * 24)));
}

function normalizeHotelItem(hotel, idx, city, checkin, checkout, adults, currency) {
  const nights = calcNights(checkin, checkout);

  const allInclusiveTotal = parseNumericPrice(
    hotel.composite_price_breakdown?.all_inclusive_amount?.value ??
    hotel.all_inclusive_price
  );

  const excludedFees = parseNumericPrice(
    hotel.composite_price_breakdown?.excluded_amount?.value ??
    hotel.priceBreakdown?.excludedPrice?.value ??
    hotel.taxes_and_charges
  );

  const explicitPerNight = parseNumericPrice(
    hotel.price_per_night ??
    hotel.composite_price_breakdown?.gross_amount_per_night?.value
  );

  const explicitTotal = parseNumericPrice(
    hotel.min_total_price ??
    hotel.total_price ??
    hotel.composite_price_breakdown?.gross_amount?.value ??
    hotel.priceBreakdown?.grossPrice?.value ??
    hotel.price
  );

  let basePricePerNight = 0;
  let baseTotalPrice = 0;

  if (allInclusiveTotal > 0) {
    baseTotalPrice = Math.round(allInclusiveTotal);
    basePricePerNight = Math.round(allInclusiveTotal / nights);
  } else if (explicitTotal > 0) {
    baseTotalPrice = Math.round(explicitTotal + excludedFees);
    basePricePerNight = Math.round(baseTotalPrice / nights);
  } else if (explicitPerNight > 0) {
    baseTotalPrice = Math.round(explicitPerNight * nights + excludedFees);
    basePricePerNight = Math.round(baseTotalPrice / nights);
  }

  const rawRating = hotel.review_score ?? hotel.rating ?? hotel.score ?? 8.8;
  const rating = Number(rawRating) || 8.8;

  const reviews = Number(hotel.review_nr ?? hotel.reviews_count ?? hotel.reviews ?? 120) || 120;
  const image =
    hotel.main_photo_url ||
    hotel.max_photo_url ||
    hotel.photo ||
    hotel.image ||
    '/assets/images/blog-europe.jpg';

  const detectedCurrency =
    hotel.currency ||
    hotel.composite_price_breakdown?.gross_amount?.currency ||
    hotel.priceBreakdown?.grossPrice?.currency ||
    currency;

  return {
    id: hotel.hotel_id || hotel.id || `scrappa-ht-${idx}`,
    name: hotel.hotel_name || hotel.name || `Luxury Stay ${city}`,
    area: hotel.location || hotel.district || hotel.address || hotel.city || city,
    city,
    checkin,
    checkout,
    nights,
    adults,
    rating: Math.min(10, Math.max(1, Number(rating.toFixed(1)))),
    reviews,
    basePricePerNight,
    baseTotalPrice,
    currency: sanitizeCurrency(detectedCurrency, currency),
    image,
    hotelUrl: hotel.url || hotel.hotel_url || '',
  };
}

function requireApiKey() {
  const apiKey = process.env.SCRAPPA_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error('Live search is not configured yet. Please add SCRAPPA_API_KEY to your Render environment variables.');
    err.status = 503;
    throw err;
  }
  return apiKey;
}

async function fetchOneWayScrappa({ origin, destination, date, apiKey }) {
  const url = new URL('https://scrappa.co/api/flights/one-way');
  url.searchParams.set('origin', origin);
  url.searchParams.set('destination', destination);
  url.searchParams.set('departure_date', date);

  const response = await fetchWithTimeout(url.toString(), {
    method: 'GET',
    headers: {
      'X-API-KEY': apiKey,
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    const error = new Error(`Upstream flight provider returned ${response.status}`);
    error.status = response.status;
    error.details = errText.slice(0, 200);
    throw error;
  }

  const json = await response.json();
  return Array.isArray(json?.data?.flights)
    ? json.data.flights
    : Array.isArray(json?.flights)
      ? json.flights
      : [];
}

export async function searchFlights({ origin, destination, date, returnDate = null, currency = 'EUR' }) {
  const cacheKey = `${origin}:${destination}:${date}:${returnDate || 'oneway'}:${currency}`;
  const cached = flightCache.get(cacheKey);
  if (cached) {
    return { ...cached, cached: true };
  }

  const apiKey = requireApiKey();

  const outboundRaw = await fetchOneWayScrappa({ origin, destination, date, apiKey });
  let returnRaw = [];
  if (returnDate) {
    try {
      returnRaw = await fetchOneWayScrappa({ origin: destination, destination: origin, date: returnDate, apiKey });
    } catch {
      returnRaw = [];
    }
  }

  const flights = outboundRaw.map((f, idx) => {
    const normalized = normalizeFlightItem(f, idx, origin, destination, date, returnDate);
    if (returnDate && returnRaw[idx]) {
      const retNorm = normalizeFlightItem(returnRaw[idx], idx, destination, origin, returnDate);
      normalized.basePrice = Math.round(normalized.basePrice + retNorm.basePrice);
      normalized.returnFlightNumber = retNorm.flightNumber;
      normalized.returnTime = `${retNorm.departureTime} - ${retNorm.arrivalTime}`;
    }
    return normalized;
  });

  const payload = {
    source: 'live',
    cached: false,
    query: { origin, destination, date, returnDate, currency },
    flights,
  };
  flightCache.set(cacheKey, payload);
  return payload;
}

export async function searchHotels({ city, checkin, checkout, adults = 2, currency = 'EUR' }) {
  const effectiveCheckout = checkout || addDaysIso(checkin, 3);
  const cacheKey = `${city.toLowerCase()}:${checkin}:${effectiveCheckout}:${adults}:${currency}`;
  const cached = hotelCache.get(cacheKey);
  if (cached) {
    return { ...cached, cached: true };
  }

  const apiKey = requireApiKey();

  const url = new URL('https://scrappa.co/api/booking/search');
  url.searchParams.set('ss', city);
  url.searchParams.set('checkin', checkin);
  url.searchParams.set('checkout', effectiveCheckout);
  url.searchParams.set('group_adults', String(adults));
  url.searchParams.set('currency', currency);

  const response = await fetchWithTimeout(url.toString(), {
    method: 'GET',
    headers: {
      'x-api-key': apiKey,
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    const error = new Error(`Upstream hotel provider returned ${response.status}`);
    error.status = response.status;
    error.details = errText.slice(0, 200);
    throw error;
  }

  const json = await response.json();
  const rawResults = Array.isArray(json?.data?.results)
    ? json.data.results
    : Array.isArray(json?.results)
      ? json.results
      : [];

  const hotels = rawResults.map((h, idx) =>
    normalizeHotelItem(h, idx, city, checkin, effectiveCheckout, adults, currency)
  );

  const payload = {
    source: 'live',
    cached: false,
    query: { city, checkin, checkout: effectiveCheckout, adults, currency },
    hotels,
  };
  hotelCache.set(cacheKey, payload);
  return payload;
}

const detailsCache = new TtlCache(CACHE_TTL_MS);

export async function getHotelRoomPrices({ hotelId, hotelUrl, checkin, checkout, adults = 2, currency = 'EUR' }) {
  const effectiveCheckout = checkout || addDaysIso(checkin, 3);
  const cacheKey = `ht-rooms:${hotelUrl || hotelId}:${checkin}:${effectiveCheckout}:${adults}:${currency}`;
  const cached = detailsCache.get(cacheKey);
  if (cached) return { ...cached, cached: true };

  if (!hotelUrl) {
    const error = new Error('Booking.com property URL was not available for this hotel. Please message our concierge on WhatsApp.');
    error.status = 400;
    throw error;
  }

  const apiKey = requireApiKey();
  const url = new URL('https://scrappa.co/api/booking/rooms');
  url.searchParams.set('url', hotelUrl);
  url.searchParams.set('checkin', checkin);
  url.searchParams.set('checkout', effectiveCheckout);
  url.searchParams.set('group_adults', String(adults));
  url.searchParams.set('currency', currency);

  const response = await fetchWithTimeout(url.toString(), {
    method: 'GET',
    headers: {
      'x-api-key': apiKey,
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    const error = new Error(`Upstream hotel room prices returned ${response.status}`);
    error.status = response.status;
    throw error;
  }

  const json = await response.json();
  const rawRooms = Array.isArray(json?.data?.rooms)
    ? json.data.rooms
    : Array.isArray(json?.data?.results)
      ? json.data.results
      : Array.isArray(json?.rooms)
        ? json.rooms
        : Array.isArray(json?.results)
          ? json.results
          : [];

  const rooms = rawRooms.map((r, idx) => {
    const rawTotal = parseNumericPrice(
      r.all_inclusive_amount ??
      r.gross_amount ??
      r.total_price ??
      r.price ??
      r.amount
    );
    return {
      id: r.room_id || r.id || `room-${idx}`,
      name: r.room_name || r.name || r.title || `Room Option ${idx + 1}`,
      mealPlan: r.meal_plan || r.board || r.breakfast || 'Standard Board',
      cancellation: r.cancellation_policy || r.refundable || 'See Booking.com policy',
      price: Math.round(rawTotal),
      currency: sanitizeCurrency(r.currency || currency, currency),
    };
  });

  const payload = { source: 'live', cached: false, rooms };
  detailsCache.set(cacheKey, payload);
  return payload;
}

export async function getFlightBookingDetails({ bookingToken, origin, destination, date, currency = 'EUR' }) {
  const cacheKey = `fl-details:${bookingToken || `${origin}-${destination}-${date}`}:${currency}`;
  const cached = detailsCache.get(cacheKey);
  if (cached) return { ...cached, cached: true };

  const apiKey = requireApiKey();
  const url = new URL('https://scrappa.co/api/flights/booking-details');
  if (bookingToken) url.searchParams.set('booking_token', bookingToken);
  if (origin) url.searchParams.set('origin', origin);
  if (destination) url.searchParams.set('destination', destination);
  if (date) url.searchParams.set('departure_date', date);
  url.searchParams.set('currency', currency);

  const response = await fetchWithTimeout(url.toString(), {
    method: 'GET',
    headers: {
      'X-API-KEY': apiKey,
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    const error = new Error(`Upstream flight booking details returned ${response.status}`);
    error.status = response.status;
    throw error;
  }

  const json = await response.json();
  const rawOptions = Array.isArray(json?.data?.booking_options)
    ? json.data.booking_options
    : Array.isArray(json?.booking_options)
      ? json.booking_options
      : Array.isArray(json?.data?.options)
        ? json.data.options
        : [];

  const options = rawOptions.map((opt, idx) => {
    const rawPrice = parseNumericPrice(opt.price ?? opt.total_price ?? opt.together?.price);
    return {
      id: `fare-${idx}`,
      provider: opt.together?.book_with || opt.provider || opt.seller || 'Airline / Partner',
      cabin: opt.cabin_class || opt.fare_class || 'Economy',
      baggage: opt.baggage || opt.together?.baggage_prices?.join(', ') || 'Check baggage with concierge',
      price: Math.round(rawPrice),
      currency: sanitizeCurrency(opt.currency || currency, currency),
    };
  });

  const payload = { source: 'live', cached: false, options };
  detailsCache.set(cacheKey, payload);
  return payload;
}
