import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  addDaysIso,
  getFlightBookingDetails,
  getHotelRoomPrices,
  sanitizeAdults,
  sanitizeCity,
  sanitizeCurrency,
  sanitizeDate,
  sanitizeIata,
  searchFlights,
  searchHotels,
} from './src/scrappa.js';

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
  res.json({
    ok: true,
    hasApiKey: Boolean(process.env.SCRAPPA_API_KEY?.trim()),
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/config', (_req, res) => {
  const hasApiKey = Boolean(process.env.SCRAPPA_API_KEY?.trim());
  const whatsappNumber = (process.env.WHATSAPP_NUMBER || '212600000000').replace(/\D/g, '');
  const defaultCurrency = sanitizeCurrency(process.env.DEFAULT_CURRENCY, 'EUR');
  const rawMarkup = Number(process.env.DEFAULT_MARKUP_PERCENT ?? 0);
  const defaultMarkup = Number.isFinite(rawMarkup) && rawMarkup >= 0 && rawMarkup <= 100 ? rawMarkup : 0;

  res.json({
    hasApiKey,
    whatsappNumber,
    defaultCurrency,
    defaultMarkup,
  });
});

app.get('/api/search/flights', async (req, res) => {
  const origin = sanitizeIata(req.query.origin, 'TNG');
  const destination = sanitizeIata(req.query.destination, 'CDG');
  const date = sanitizeDate(req.query.date);
  const returnDate = req.query.returnDate ? sanitizeDate(req.query.returnDate) : null;
  const currency = sanitizeCurrency(req.query.currency, process.env.DEFAULT_CURRENCY || 'EUR');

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
    const data = await searchFlights({ origin, destination, date, returnDate, currency });
    return res.json(data);
  } catch (err) {
    if (err.name === 'AbortError') {
      return res.status(504).json({ error: 'Flight search timed out. Please try again.' });
    }
    console.error('[Flights API Error]', err.message);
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
    const data = await searchHotels({ city, checkin, checkout, adults, currency });
    return res.json(data);
  } catch (err) {
    if (err.name === 'AbortError') {
      return res.status(504).json({ error: 'Hotel search timed out. Please try again.' });
    }
    console.error('[Hotels API Error]', err.message);
    return res.status(err.status && err.status >= 400 && err.status < 600 ? err.status : 502).json({
      error: err.message || 'Unable to fetch live hotel availability right now.',
    });
  }
});

app.get('/api/details/hotel', async (req, res) => {
  const hotelId = String(req.query.hotelId || '').trim().slice(0, 80);
  const hotelUrl = String(req.query.hotelUrl || '').trim().slice(0, 400);
  const checkin = sanitizeDate(req.query.checkin);
  const checkout = req.query.checkout ? sanitizeDate(req.query.checkout) : null;
  const adults = sanitizeAdults(req.query.adults);
  const currency = sanitizeCurrency(req.query.currency, process.env.DEFAULT_CURRENCY || 'EUR');

  if (!hotelId && !hotelUrl) {
    return res.status(400).json({ error: 'Missing hotelId or hotelUrl.' });
  }
  if (!checkin) {
    return res.status(400).json({ error: 'Invalid check-in date.' });
  }

  try {
    const data = await getHotelRoomPrices({
      hotelId,
      hotelUrl: hotelUrl.startsWith('https://') ? hotelUrl : '',
      checkin,
      checkout: checkout && checkout > checkin ? checkout : addDaysIso(checkin, 3),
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
  const bookingToken = String(req.query.bookingToken || '').trim().slice(0, 600);
  const origin = sanitizeIata(req.query.origin, 'CMN');
  const destination = sanitizeIata(req.query.destination, 'CDG');
  const date = sanitizeDate(req.query.date);
  const currency = sanitizeCurrency(req.query.currency, process.env.DEFAULT_CURRENCY || 'EUR');

  if (!bookingToken && (!origin || !destination || !date)) {
    return res.status(400).json({ error: 'Missing bookingToken or flight route parameters.' });
  }

  try {
    const data = await getFlightBookingDetails({ bookingToken, origin, destination, date, currency });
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
  const mode = process.env.SCRAPPA_API_KEY?.trim() ? 'LIVE SCRAPPA API' : 'AWAITING SCRAPPA_API_KEY';
  console.log(`Wijhati — Travel More running at http://localhost:${PORT} (${mode})`);
});
