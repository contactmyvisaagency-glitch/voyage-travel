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
    demoMode: !process.env.SCRAPPA_API_KEY?.trim(),
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/config', (_req, res) => {
  const hasApiKey = Boolean(process.env.SCRAPPA_API_KEY?.trim());
  const whatsappNumber = (process.env.WHATSAPP_NUMBER || '212600000000').replace(/\D/g, '');
  const defaultCurrency = sanitizeCurrency(process.env.DEFAULT_CURRENCY, 'EUR');
  const rawMarkup = Number(process.env.DEFAULT_MARKUP_PERCENT ?? 10);
  const defaultMarkup = Number.isFinite(rawMarkup) && rawMarkup >= 0 && rawMarkup <= 100 ? rawMarkup : 10;

  res.json({
    demoMode: !hasApiKey,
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
  const forceDemo = req.query.demo === 'true';

  if (!origin || !destination) {
    return res.status(400).json({
      error: 'Invalid origin or destination IATA code. Expected 3-letter airport code (e.g. TNG, CDG).',
    });
  }
  if (!date) {
    return res.status(400).json({
      error: 'Invalid departure date. Expected YYYY-MM-DD format.',
    });
  }

  try {
    const data = await searchFlights({ origin, destination, date, returnDate, currency, forceDemo });
    return res.json(data);
  } catch (err) {
    if (err.name === 'AbortError') {
      return res.status(504).json({ error: 'Flight search timed out. Please try again.' });
    }
    console.error('[Flights API Error]', err.message);
    return res.status(err.status && err.status >= 400 && err.status < 600 ? err.status : 502).json({
      error: 'Unable to fetch live flight availability right now. You can switch to Demo Mode in settings or try again.',
    });
  }
});

app.get('/api/search/hotels', async (req, res) => {
  const city = sanitizeCity(req.query.city);
  const checkin = sanitizeDate(req.query.checkin);
  const requestedCheckout = req.query.checkout ? sanitizeDate(req.query.checkout) : null;
  const adults = sanitizeAdults(req.query.adults);
  const currency = sanitizeCurrency(req.query.currency, process.env.DEFAULT_CURRENCY || 'EUR');
  const forceDemo = req.query.demo === 'true';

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
    const data = await searchHotels({ city, checkin, checkout, adults, currency, forceDemo });
    return res.json(data);
  } catch (err) {
    if (err.name === 'AbortError') {
      return res.status(504).json({ error: 'Hotel search timed out. Please try again.' });
    }
    console.error('[Hotels API Error]', err.message);
    return res.status(err.status && err.status >= 400 && err.status < 600 ? err.status : 502).json({
      error: 'Unable to fetch live hotel availability right now. You can switch to Demo Mode in settings or try again.',
    });
  }
});

app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  const mode = process.env.SCRAPPA_API_KEY?.trim() ? 'LIVE SCRAPPA API' : 'DEMO / FALLBACK MODE';
  console.log(`Voyage — Travel More running at http://localhost:${PORT} (${mode})`);
});
