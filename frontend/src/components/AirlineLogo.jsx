import { useEffect, useState } from 'react';

import { getAirlineInitials, resolveAirlineLogo } from './airlineLogos';

const FALLBACK_TONES = [
  { bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' },
  { bg: '#f0fdf4', color: '#15803d', border: '#bbf7d0' },
  { bg: '#f5f3ff', color: '#6d28d9', border: '#ddd6fe' },
  { bg: '#fff7ed', color: '#c2410c', border: '#fed7aa' },
  { bg: '#f8fafc', color: '#0f2547', border: '#cbd5e1' },
];

function getFallbackTone(name) {
  const str = String(name || 'AirBooking');
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) % FALLBACK_TONES.length;
  }
  return FALLBACK_TONES[Math.abs(hash) % FALLBACK_TONES.length];
}

export default function AirlineLogo({
  airlineName = 'AirBooking',
  airlineCode = '',
  flightNumber = '',
  size = 'md',
}) {
  const logo = resolveAirlineLogo({ airlineName, airlineCode, flightNumber });
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [logo?.src]);

  const sizeSuffix = size === 'sm' ? 'sm' : size === 'lg' ? 'lg' : 'md';

  if (logo && !imgError) {
    return (
      <span className={`airline-logo-box airline-logo-box--${sizeSuffix}`}>
        <img
          src={logo.src}
          alt={logo.alt}
          className="airline-logo-box__img"
          loading="lazy"
          onError={() => setImgError(true)}
        />
      </span>
    );
  }

  const initials = getAirlineInitials({ airlineName, airlineCode });
  const tone = getFallbackTone(airlineName);

  return (
    <span
      className={`airline-emblem airline-emblem--${sizeSuffix}`}
      role="img"
      aria-label={`${airlineName} badge`}
      style={{
        backgroundColor: tone.bg,
        color: tone.color,
        borderColor: tone.border,
      }}
    >
      <span className="airline-emblem__initials">{initials}</span>
    </span>
  );
}
