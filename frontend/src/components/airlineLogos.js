/**
 * Centralized airline logo registry mapped by normalized airline name and IATA code.
 * All logo assets live locally under /images/airlines/ with no external hotlinking.
 */

const LOGO_ASSETS = {
  indigo: {
    src: '/images/airlines/indigo.svg',
    alt: 'IndiGo logo',
    name: 'IndiGo',
    code: '6E',
  },
  airIndia: {
    src: '/images/airlines/air-india.svg',
    alt: 'Air India logo',
    name: 'Air India',
    code: 'AI',
  },
  vistara: {
    src: '/images/airlines/vistara.svg',
    alt: 'Vistara logo',
    name: 'Vistara',
    code: 'UK',
  },
  akasaAir: {
    src: '/images/airlines/akasa-air.svg',
    alt: 'Akasa Air logo',
    name: 'Akasa Air',
    code: 'QP',
  },
  spiceJet: {
    src: '/images/airlines/spicejet.png',
    alt: 'SpiceJet logo',
    name: 'SpiceJet',
    code: 'SG',
  },
};

const NAME_TO_LOGO = {
  indigo: LOGO_ASSETS.indigo,
  'indigo airlines': LOGO_ASSETS.indigo,
  'interglobe aviation': LOGO_ASSETS.indigo,
  'air india': LOGO_ASSETS.airIndia,
  airindia: LOGO_ASSETS.airIndia,
  vistara: LOGO_ASSETS.vistara,
  'tata sia airlines': LOGO_ASSETS.vistara,
  'akasa air': LOGO_ASSETS.akasaAir,
  akasa: LOGO_ASSETS.akasaAir,
  spicejet: LOGO_ASSETS.spiceJet,
  'spice jet': LOGO_ASSETS.spiceJet,
};

const CODE_TO_LOGO = {
  '6E': LOGO_ASSETS.indigo,
  AI: LOGO_ASSETS.airIndia,
  UK: LOGO_ASSETS.vistara,
  QP: LOGO_ASSETS.akasaAir,
  SG: LOGO_ASSETS.spiceJet,
};

function normalizeAirlineName(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function extractAirlineCode({ airlineCode, flightNumber } = {}) {
  const explicit = String(airlineCode || '')
    .trim()
    .toUpperCase();
  if (explicit) return explicit;

  const flight = String(flightNumber || '')
    .trim()
    .toUpperCase();
  const match = flight.match(/^([0-9][A-Z]|[A-Z]{2})/);
  return match ? match[1] : '';
}

export function resolveAirlineLogo({ airlineName, airlineCode, flightNumber } = {}) {
  const normalizedName = normalizeAirlineName(airlineName);
  if (normalizedName && NAME_TO_LOGO[normalizedName]) {
    return NAME_TO_LOGO[normalizedName];
  }

  const code = extractAirlineCode({ airlineCode, flightNumber });
  if (code && CODE_TO_LOGO[code]) {
    return CODE_TO_LOGO[code];
  }

  return null;
}

export function getAirlineInitials({ airlineName, airlineCode } = {}) {
  const explicit = String(airlineCode || '')
    .trim()
    .toUpperCase();
  if (explicit && explicit.length <= 3) {
    return explicit;
  }

  const words = String(airlineName || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return 'AB';
}
