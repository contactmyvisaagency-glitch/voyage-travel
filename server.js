import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  addDaysIso,
  sanitizeAdults,
  sanitizeCity,
  sanitizeCurrency,
  sanitizeDate,
  sanitizeIata,
} from './src/scrappa.js';
import {
  getDuffelHotelRates,
  getDuffelOfferDetails,
  searchDuffelFlights,
  searchDuffelHotels,
  searchDuffelPlaces,
} from './src/duffel.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(express.static(path.join(__dirname, 'public'), {
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.html') || filePath.endsWith('.js') || filePath.endsWith('.css')) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    } else {
      res.setHeader('Cache-Control', 'public, max-age=86400');
    }
  },
}));

app.get('/api/health', (_req, res) => {
  const token = process.env.DUFFEL_API_TOKEN?.trim() || '';
  const duffelMode = !token
    ? 'missing'
    : token.startsWith('duffel_live_')
    ? 'live'
    : token.startsWith('duffel_test_')
    ? 'test'
    : 'unknown';
  res.json({
    ok: true,
    provider: 'duffel',
    hasDuffelToken: Boolean(token),
    duffelMode,
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/config', (_req, res) => {
  const hasDuffelToken = Boolean(process.env.DUFFEL_API_TOKEN?.trim());
  const whatsappNumber = (process.env.WHATSAPP_NUMBER || '212600000000').replace(/\D/g, '');
  const defaultCurrency = sanitizeCurrency(process.env.DEFAULT_CURRENCY, 'EUR');
  const rawMarkup = Number(process.env.DEFAULT_MARKUP_PERCENT ?? 0);
  const defaultMarkup = Number.isFinite(rawMarkup) && rawMarkup >= 0 && rawMarkup <= 100 ? rawMarkup : 0;

  res.json({
    hasDuffelToken,
    whatsappNumber,
    defaultCurrency,
    defaultMarkup,
  });
});

app.get('/api/places', async (req, res) => {
  const query = String(req.query.query || '').trim().slice(0, 60);
  if (query.length < 2) {
    return res.json({ places: [] });
  }
  try {
    const places = await searchDuffelPlaces(query);
    return res.json({ places });
  } catch (err) {
    console.error('[Duffel Places Error]', err.message);
    return res.status(err.status && err.status >= 400 && err.status < 600 ? err.status : 502).json({
      places: [],
      error: err.message || 'Unable to search global airports.',
    });
  }
});

app.get('/api/search/flights', async (req, res) => {
  const origin = sanitizeIata(req.query.origin, 'CMN');
  const destination = sanitizeIata(req.query.destination, 'CDG');
  const date = sanitizeDate(req.query.date);
  const returnDate = req.query.returnDate ? sanitizeDate(req.query.returnDate) : null;
  const adults = sanitizeAdults(req.query.adults || '1');
  const children = Math.min(Math.max(Number.parseInt(req.query.children || '0', 10) || 0, 0), 6);

  if (!origin || !destination) {
    return res.status(400).json({
      error: 'Invalid origin or destination IATA code. Expected 3-letter airport code (e.g. CMN, CDG).',
    });
  }
  if (!date) {
    return res.status(400).json({
      error: 'Invalid departure date. Expected YYYY-MM-DD format.',
    });
  }

  try {
    const data = await searchDuffelFlights({ origin, destination, date, returnDate, adults, children });
    return res.json(data);
  } catch (err) {
    if (err.name === 'AbortError') {
      return res.status(504).json({ error: 'Flight search timed out. Please try again.' });
    }
    console.error('[Duffel Flights Error]', err.message);
    return res.status(err.status && err.status >= 400 && err.status < 600 ? err.status : 502).json({
      error: err.message || 'Unable to fetch live flight availability right now.',
    });
  }
});

app.get('/api/search/hotels', async (req, res) => {
  const city = sanitizeCity(req.query.city);
  const checkin = sanitizeDate(req.query.checkin);
  const requestedCheckout = req.query.checkout ? sanitizeDate(req.query.checkout) : null;
  const adults = sanitizeAdults(req.query.adults);
  const children = Math.min(Math.max(Number.parseInt(req.query.children || '0', 10) || 0, 0), 6);
  const rooms = Math.min(Math.max(Number.parseInt(req.query.rooms || '1', 10) || 1, 1), 5);
  const currency = sanitizeCurrency(req.query.currency, process.env.DEFAULT_CURRENCY || 'EUR');

  if (!city) {
    return res.status(400).json({
      error: 'Invalid city name. Please enter at least 2 characters.',
    });
  }
  if (!checkin) {
    return res.status(400).json({
      error: 'Invalid check-in date. Expected YYYY-MM-DD format.',
    });
  }

  const checkout =
    requestedCheckout && requestedCheckout > checkin
      ? requestedCheckout
      : addDaysIso(checkin, 3);

  try {
    const data = await searchDuffelHotels({ city, checkin, checkout, adults, children, rooms, currency });
    return res.json(data);
  } catch (err) {
    if (err.name === 'AbortError') {
      return res.status(504).json({ error: 'Hotel search timed out. Please try again.' });
    }
    console.error('[Duffel Hotels Error]', err.message);
    return res.status(err.status && err.status >= 400 && err.status < 600 ? err.status : 502).json({
      error: err.message || 'Unable to fetch live hotel availability right now.',
    });
  }
});

app.get('/api/details/hotel', async (req, res) => {
  const searchResultId = String(req.query.searchResultId || '').trim().slice(0, 120);
  const hotelId = String(req.query.hotelId || '').trim().slice(0, 80);
  const hotelUrl = String(req.query.hotelUrl || '').trim().slice(0, 400);
  const checkin = sanitizeDate(req.query.checkin);
  const checkout = req.query.checkout ? sanitizeDate(req.query.checkout) : null;
  const adults = sanitizeAdults(req.query.adults);
  const currency = sanitizeCurrency(req.query.currency, process.env.DEFAULT_CURRENCY || 'EUR');

  if (!searchResultId && !hotelId && !hotelUrl) {
    return res.status(400).json({ error: 'Missing hotel identifier.' });
  }

  try {
    const data = await getDuffelHotelRates({
      searchResultId,
      hotelId,
      hotelUrl: hotelUrl.startsWith('https://') ? hotelUrl : '',
      checkin,
      checkout: checkin && checkout && checkout > checkin ? checkout : checkin ? addDaysIso(checkin, 3) : null,
      adults,
      currency,
    });
    return res.json(data);
  } catch (err) {
    return res.status(err.status && err.status >= 400 && err.status < 600 ? err.status : 502).json({
      error: err.message || 'Unable to fetch room prices right now.',
    });
  }
});

app.get('/api/details/flight', async (req, res) => {
  const offerId = String(req.query.offerId || '').trim().slice(0, 120);

  if (!offerId) {
    return res.status(400).json({ error: 'Missing Duffel offerId.' });
  }

  try {
    const data = await getDuffelOfferDetails({ offerId });
    return res.json(data);
  } catch (err) {
    return res.status(err.status && err.status >= 400 && err.status < 600 ? err.status : 502).json({
      error: err.message || 'Unable to fetch flight fare details right now.',
    });
  }
});

app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  const mode = process.env.DUFFEL_API_TOKEN?.trim() ? 'LIVE DUFFEL API' : 'AWAITING DUFFEL_API_TOKEN';
  console.log(`Wijhati — Travel More running at http://localhost:${PORT} (${mode})`);
});
