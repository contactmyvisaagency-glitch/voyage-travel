const CITY_CATALOG = {
  CDG: { city: 'Paris', country: 'France', image: '/assets/images/dest-paris.jpg' },
  PAR: { city: 'Paris', country: 'France', image: '/assets/images/dest-paris.jpg' },
  JTR: { city: 'Santorini', country: 'Greece', image: '/assets/images/dest-santorini.jpg' },
  DXB: { city: 'Dubai', country: 'UAE', image: '/assets/images/dest-dubai.jpg' },
  IST: { city: 'Istanbul', country: 'Turkey', image: '/assets/images/dest-istanbul.jpg' },
  MAD: { city: 'Madrid', country: 'Spain', image: '/assets/images/dest-madrid.jpg' },
  RAK: { city: 'Marrakech', country: 'Morocco', image: '/assets/images/dest-marrakech.jpg' },
};

const CURRENCY_RATES = {
  EUR: 1,
  USD: 1.09,
  MAD: 10.85,
};

function convertPrice(eurAmount, currency = 'EUR') {
  const rate = CURRENCY_RATES[currency] || 1;
  return Math.round(eurAmount * rate);
}

export function getDemoFlights({ origin, destination, date, returnDate = null, currency = 'EUR' }) {
  const destMeta = CITY_CATALOG[destination] || { city: destination, country: '' };
  const routeSeed = `${origin}-${destination}-${date}`;
  const isRoundTrip = Boolean(returnDate);
  const templates = [
    {
      airline: 'Air France',
      flightNumber: 'AF 1497',
      depTime: '08:15',
      arrTime: '11:35',
      durationMinutes: 200,
      stops: 0,
      baseEur: 189,
    },
    {
      airline: 'Royal Air Maroc',
      flightNumber: 'AT 764',
      depTime: '13:40',
      arrTime: '17:10',
      durationMinutes: 210,
      stops: 0,
      baseEur: 215,
    },
    {
      airline: 'Iberia',
      flightNumber: 'IB 3412',
      depTime: '10:25',
      arrTime: '15:50',
      durationMinutes: 325,
      stops: 1,
      stopCity: 'Madrid (MAD)',
      baseEur: 148,
    },
    {
      airline: 'Turkish Airlines',
      flightNumber: 'TK 1828',
      depTime: '16:50',
      arrTime: '22:15',
      durationMinutes: 325,
      stops: 1,
      stopCity: 'Istanbul (IST)',
      baseEur: 162,
    },
    {
      airline: 'Emirates',
      flightNumber: 'EK 752',
      depTime: '21:10',
      arrTime: '00:45+1',
      durationMinutes: 215,
      stops: 0,
      baseEur: 294,
    },
  ];

  // Tailor primary airline order by destination for realism
  if (destination === 'DXB') {
    templates[0] = { ...templates[4], depTime: '09:30', arrTime: '18:15', durationMinutes: 405, baseEur: 420 };
  } else if (destination === 'IST') {
    templates[0] = { ...templates[3], depTime: '11:20', arrTime: '17:40', durationMinutes: 260, stops: 0, stopCity: undefined, baseEur: 210 };
  } else if (destination === 'MAD') {
    templates[0] = { ...templates[2], depTime: '09:05', arrTime: '11:25', durationMinutes: 140, stops: 0, stopCity: undefined, baseEur: 118 };
  } else if (destination === 'RAK') {
    templates[0] = { airline: 'Royal Air Maroc', flightNumber: 'AT 401', depTime: '07:50', arrTime: '09:10', durationMinutes: 80, stops: 0, baseEur: 88 };
  }

  return templates.map((t, idx) => {
    const tripMultiplier = isRoundTrip ? 1.85 : 1;
    return {
      id: `demo-fl-${routeSeed}-${idx}`,
      airline: t.airline,
      flightNumber: t.flightNumber,
      origin,
      destination,
      destinationCity: destMeta.city,
      departureDate: date,
      returnDate: isRoundTrip ? returnDate : null,
      tripType: isRoundTrip ? 'roundtrip' : 'oneway',
      departureTime: t.depTime,
      arrivalTime: t.arrTime,
      durationMinutes: t.durationMinutes,
      stops: t.stops,
      stopLabel: t.stops === 0 ? 'Direct' : `${t.stops} Stop${t.stopCity ? ` · ${t.stopCity}` : ''}`,
      basePrice: convertPrice(Math.round(t.baseEur * tripMultiplier), currency),
      currency,
      legs: [
        {
          origin,
          destination,
          airline: t.airline,
          flightNumber: t.flightNumber,
          departureTime: t.depTime,
          arrivalTime: t.arrTime,
        },
      ],
    };
  });
}

const HOTEL_CATALOG = {
  paris: [
    {
      name: 'Hôtel Le Narcisse Blanc & Spa',
      area: '7th Arr. · Invalides',
      rating: 9.4,
      reviews: 642,
      baseEur: 340,
      image: '/assets/images/dest-paris.jpg',
    },
    {
      name: 'Maison Souquet, Hotel & Spa',
      area: 'Montmartre · Pigalle',
      rating: 9.2,
      reviews: 418,
      baseEur: 285,
      image: '/assets/images/blog-europe.jpg',
    },
    {
      name: 'Hôtel Dame des Arts',
      area: '6th Arr. · Saint-Germain',
      rating: 8.9,
      reviews: 910,
      baseEur: 235,
      image: '/assets/images/dest-paris.jpg',
    },
    {
      name: 'Grand Powers Paris',
      area: '8th Arr. · Champs-Élysées',
      rating: 9.1,
      reviews: 530,
      baseEur: 395,
      image: '/assets/images/blog-europe.jpg',
    },
  ],
  santorini: [
    {
      name: 'Canaves Oia Epitome',
      area: 'Oia · Caldera Cliffside',
      rating: 9.6,
      reviews: 488,
      baseEur: 490,
      image: '/assets/images/dest-santorini.jpg',
    },
    {
      name: 'Mystique, a Luxury Collection Hotel',
      area: 'Oia · Aegean Overlook',
      rating: 9.4,
      reviews: 712,
      baseEur: 430,
      image: '/assets/images/hero-santorini.jpg',
    },
    {
      name: 'Athina Luxury Suites',
      area: 'Fira · Caldera Promenade',
      rating: 9.1,
      reviews: 625,
      baseEur: 265,
      image: '/assets/images/dest-santorini.jpg',
    },
    {
      name: 'Andronis Boutique Hotel',
      area: 'Oia · Sunset Terrace',
      rating: 9.3,
      reviews: 390,
      baseEur: 380,
      image: '/assets/images/hero-santorini.jpg',
    },
  ],
  dubai: [
    {
      name: 'Armani Hotel Dubai',
      area: 'Downtown · Burj Khalifa',
      rating: 9.3,
      reviews: 1240,
      baseEur: 460,
      image: '/assets/images/dest-dubai.jpg',
    },
    {
      name: 'Jumeirah Al Naseem',
      area: 'Umm Suqeim · Private Beach',
      rating: 9.5,
      reviews: 980,
      baseEur: 520,
      image: '/assets/images/blog-maldives.jpg',
    },
    {
      name: 'Address Downtown',
      area: 'Downtown · Fountain View',
      rating: 9.0,
      reviews: 1510,
      baseEur: 310,
      image: '/assets/images/dest-dubai.jpg',
    },
  ],
  istanbul: [
    {
      name: 'Four Seasons Hotel Bosphorus',
      area: 'Beşiktaş · Waterfront',
      rating: 9.5,
      reviews: 820,
      baseEur: 390,
      image: '/assets/images/dest-istanbul.jpg',
    },
    {
      name: 'Soho House Istanbul',
      area: 'Beyoğlu · Palazzo Corpi',
      rating: 9.1,
      reviews: 540,
      baseEur: 245,
      image: '/assets/images/dest-istanbul.jpg',
    },
    {
      name: 'The Bank Hotel Istanbul',
      area: 'Karaköy · Old Town',
      rating: 9.2,
      reviews: 690,
      baseEur: 195,
      image: '/assets/images/blog-europe.jpg',
    },
  ],
  madrid: [
    {
      name: 'Four Seasons Hotel Madrid',
      area: 'Centro · Puerta del Sol',
      rating: 9.4,
      reviews: 760,
      baseEur: 410,
      image: '/assets/images/dest-madrid.jpg',
    },
    {
      name: 'The Principal Madrid',
      area: 'Gran Vía · Retiro',
      rating: 9.1,
      reviews: 615,
      baseEur: 255,
      image: '/assets/images/dest-madrid.jpg',
    },
    {
      name: 'Only YOU Boutique Hotel',
      area: 'Salesas · Chueca',
      rating: 9.0,
      reviews: 890,
      baseEur: 205,
      image: '/assets/images/blog-europe.jpg',
    },
  ],
  marrakech: [
    {
      name: 'La Mamounia',
      area: 'Hivernage · Royal Gardens',
      rating: 9.6,
      reviews: 1120,
      baseEur: 480,
      image: '/assets/images/dest-marrakech.jpg',
    },
    {
      name: 'Riad El Fenn',
      area: 'Medina · Koutoubia',
      rating: 9.4,
      reviews: 530,
      baseEur: 290,
      image: '/assets/images/dest-marrakech.jpg',
    },
    {
      name: 'Royal Mansour Marrakech',
      area: 'Medina · Private Riads',
      rating: 9.8,
      reviews: 410,
      baseEur: 620,
      image: '/assets/images/dest-marrakech.jpg',
    },
  ],
};

export function getDemoHotels({ city, checkin, checkout, adults = 2, currency = 'EUR' }) {
  const normalized = city.trim().toLowerCase();
  const matchedKey = Object.keys(HOTEL_CATALOG).find((k) => normalized.includes(k));
  const list = matchedKey
    ? HOTEL_CATALOG[matchedKey]
    : [
        {
          name: `Grand ${city} Sanctuary`,
          area: `${city} · City Center`,
          rating: 9.2,
          reviews: 480,
          baseEur: 240,
          image: '/assets/images/blog-europe.jpg',
        },
        {
          name: `Maison ${city} Boutique`,
          area: `${city} · Historic Quarter`,
          rating: 8.9,
          reviews: 315,
          baseEur: 185,
          image: '/assets/images/blog-alps.jpg',
        },
        {
          name: `The ${city} Residence`,
          area: `${city} · Promenade`,
          rating: 9.4,
          reviews: 610,
          baseEur: 320,
          image: '/assets/images/blog-maldives.jpg',
        },
      ];

  return list.map((h, idx) => ({
    id: `demo-ht-${normalized}-${idx}`,
    name: h.name,
    area: h.area,
    city,
    checkin,
    checkout,
    adults,
    rating: h.rating,
    reviews: h.reviews,
    basePricePerNight: convertPrice(h.baseEur, currency),
    currency,
    image: h.image,
  }));
}
