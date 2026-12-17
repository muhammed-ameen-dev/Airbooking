import { Link } from 'react-router-dom';

function TravelIllustration({ variant }) {
  if (variant === 'admin') {
    return (
      <svg
        className="auth-illustration__svg"
        viewBox="0 0 360 210"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Flight operations control and schedule overview illustration"
      >
        <defs>
          <linearGradient id="adminPanelGrad" x1="0" y1="0" x2="360" y2="210" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2563EB" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#60A5FA" stopOpacity="0.06" />
          </linearGradient>
        </defs>

        <rect x="8" y="8" width="344" height="194" rx="18" fill="url(#adminPanelGrad)" stroke="rgba(255,255,255,0.16)" />

        {/* Radar / Route network grid */}
        <circle cx="98" cy="112" r="56" stroke="rgba(147, 197, 253, 0.22)" strokeDasharray="4 5" />
        <circle cx="98" cy="112" r="34" stroke="rgba(147, 197, 253, 0.32)" />
        <circle cx="98" cy="112" r="5" fill="#60A5FA" />

        <path d="M56 142C80 100 112 82 146 76" stroke="#93C5FD" strokeWidth="2" strokeLinecap="round" strokeDasharray="4 5" />
        <circle cx="146" cy="76" r="4" fill="#FFFFFF" />

        {/* Aircraft icon */}
        <g transform="translate(86 80) rotate(-18)">
          <path d="M2 12L26 8L37 3C41 2 44 4 42 7L32 12L38 19L33 20L24 15L13 17L9 23L6 22L8 15L2 14Z" fill="#FFFFFF" />
        </g>

        {/* Clean operations card */}
        <g transform="translate(172 44)">
          <rect width="154" height="122" rx="12" fill="rgba(16, 42, 80, 0.78)" stroke="rgba(191, 219, 254, 0.28)" />
          <rect x="14" y="16" width="56" height="7" rx="3.5" fill="#93C5FD" fillOpacity="0.85" />
          <rect x="116" y="15" width="24" height="10" rx="5" fill="#10B981" fillOpacity="0.28" />
          <circle cx="128" cy="20" r="2.5" fill="#34D399" />

          {/* Metric rows */}
          <rect x="14" y="38" width="126" height="20" rx="6" fill="rgba(255,255,255,0.08)" />
          <circle cx="26" cy="48" r="3.5" fill="#34D399" />
          <rect x="36" y="45" width="58" height="6" rx="3" fill="#E2E8F0" fillOpacity="0.85" />
          <rect x="110" y="45" width="20" height="6" rx="3" fill="#60A5FA" />

          <rect x="14" y="66" width="126" height="20" rx="6" fill="rgba(255,255,255,0.08)" />
          <circle cx="26" cy="76" r="3.5" fill="#60A5FA" />
          <rect x="36" y="73" width="66" height="6" rx="3" fill="#E2E8F0" fillOpacity="0.85" />
          <rect x="110" y="73" width="20" height="6" rx="3" fill="#93C5FD" />

          <rect x="14" y="94" width="126" height="16" rx="6" fill="#2563EB" fillOpacity="0.65" />
          <rect x="46" y="99" width="62" height="6" rx="3" fill="#FFFFFF" fillOpacity="0.9" />
        </g>
      </svg>
    );
  }

  if (variant === 'register') {
    return (
      <svg
        className="auth-illustration__svg"
        viewBox="0 0 360 210"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Travel boarding pass, luggage, and route illustration"
      >
        <defs>
          <linearGradient id="regSky" x1="0" y1="0" x2="360" y2="210" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#2563EB" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#60A5FA" stopOpacity="0.06" />
          </linearGradient>
          <linearGradient id="regPlane" x1="190" y1="36" x2="295" y2="90" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#DBEAFE" />
          </linearGradient>
        </defs>

        <rect x="8" y="8" width="344" height="194" rx="18" fill="url(#regSky)" stroke="rgba(255,255,255,0.16)" />

        {/* Dotted flight route arc */}
        <path
          d="M52 146C106 86 184 54 274 62"
          stroke="rgba(191, 219, 254, 0.65)"
          strokeWidth="2.2"
          strokeDasharray="5 6"
          strokeLinecap="round"
        />
        <circle cx="52" cy="146" r="5" fill="#93C5FD" />
        <circle cx="52" cy="146" r="10" stroke="#93C5FD" strokeOpacity="0.35" />

        {/* Boarding pass card */}
        <g transform="translate(88 86)">
          <rect width="166" height="92" rx="12" fill="#FFFFFF" fillOpacity="0.96" />
          <rect x="0" y="0" width="166" height="24" rx="12" fill="#2563EB" />
          <rect x="0" y="14" width="166" height="10" fill="#2563EB" />
          <rect x="14" y="8" width="46" height="6" rx="3" fill="#DBEAFE" />
          <circle cx="148" cy="12" r="4" fill="#93C5FD" />
          <text x="16" y="47" fill="#102A50" fontSize="14" fontWeight="800" fontFamily="sans-serif">
            DEL
          </text>
          <path d="M55 42H96" stroke="#CBD5E1" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="75" cy="42" r="3" fill="#2563EB" />
          <text x="106" y="47" fill="#102A50" fontSize="14" fontWeight="800" fontFamily="sans-serif">
            BOM
          </text>
          <rect x="16" y="60" width="52" height="6" rx="3" fill="#E5EAF2" />
          <rect x="16" y="72" width="38" height="6" rx="3" fill="#CBD5E1" />
          <rect x="104" y="60" width="46" height="18" rx="6" fill="#EFF6FF" />
          <text x="114" y="72" fill="#2563EB" fontSize="9" fontWeight="700" fontFamily="sans-serif">
            14A
          </text>
        </g>

        {/* Carry-on luggage */}
        <g transform="translate(268 102)">
          <rect x="12" y="0" width="18" height="18" rx="4" stroke="#E2E8F0" strokeWidth="2.4" />
          <rect x="2" y="14" width="38" height="54" rx="8" fill="#1E40AF" stroke="#93C5FD" strokeWidth="1.5" />
          <line x1="11" y1="24" x2="11" y2="58" stroke="#60A5FA" strokeWidth="2" strokeLinecap="round" />
          <line x1="21" y1="24" x2="21" y2="58" stroke="#60A5FA" strokeWidth="2" strokeLinecap="round" />
          <line x1="31" y1="24" x2="31" y2="58" stroke="#60A5FA" strokeWidth="2" strokeLinecap="round" />
          <circle cx="10" cy="72" r="3.5" fill="#CBD5E1" />
          <circle cx="32" cy="72" r="3.5" fill="#CBD5E1" />
        </g>

        {/* Ascending jetliner */}
        <g transform="translate(226 30) rotate(-14)">
          <path
            d="M4 18L42 12L58 4C64 3 68 6 65 10L50 18L60 28L53 30L39 22L22 25L16 34L11 33L14 23L4 22Z"
            fill="url(#regPlane)"
          />
          <path d="M24 14L35 2L42 3L35 13Z" fill="#93C5FD" />
        </g>
      </svg>
    );
  }

  return (
    <svg
      className="auth-illustration__svg"
      viewBox="0 0 360 210"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Modern jetliner ascending above airport departure horizon"
    >
      <defs>
        <linearGradient id="loginSky" x1="0" y1="0" x2="360" y2="210" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#2563EB" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#93C5FD" stopOpacity="0.06" />
        </linearGradient>
        <linearGradient id="fuselageGrad" x1="90" y1="54" x2="290" y2="128" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#DBEAFE" />
        </linearGradient>
      </defs>

      <rect x="8" y="8" width="344" height="194" rx="18" fill="url(#loginSky)" stroke="rgba(255,255,255,0.16)" />

      {/* Soft clouds */}
      <path
        d="M36 164C36 156.8 41.8 151 49 151C51 144.8 56.8 140.4 63.6 140.4C71.9 140.4 78.7 146.9 79.2 155.1C84.7 156 89 160.7 89 166.5C89 172.8 83.8 178 77.5 178H48C41.4 178 36 171.8 36 164Z"
        fill="rgba(255,255,255,0.12)"
      />
      <path
        d="M248 156C248 150.2 252.7 145.5 258.5 145.5C260.4 140.2 265.4 136.4 271.4 136.4C278.7 136.4 284.7 142.1 285.1 149.4C289.7 150.3 293.2 154.3 293.2 159.1C293.2 164.6 288.7 169 283.2 169H258C252.5 169 248 163.2 248 156Z"
        fill="rgba(255,255,255,0.14)"
      />

      {/* Route path */}
      <path
        d="M42 156C110 140 165 112 225 76"
        stroke="rgba(147, 197, 253, 0.55)"
        strokeWidth="2.2"
        strokeDasharray="5 6"
        strokeLinecap="round"
      />
      <circle cx="42" cy="156" r="4.5" fill="#93C5FD" />
      <circle cx="308" cy="52" r="4.5" fill="#FFFFFF" />
      <circle cx="308" cy="52" r="10" stroke="rgba(255,255,255,0.35)" />

      {/* Sleek AirBooking aircraft */}
      <g transform="translate(88 58) rotate(-12)">
        {/* Tail fin */}
        <path d="M18 32L4 6L24 10L34 30Z" fill="#2563EB" />
        {/* Far wing */}
        <path d="M84 28L108 8L120 10L102 30Z" fill="#93C5FD" />
        {/* Main fuselage */}
        <path
          d="M18 34C20 26 30 22 46 22H142C162 22 178 27 183 34C178 41 162 45 140 45H40C26 45 17 40 18 34Z"
          fill="url(#fuselageGrad)"
        />
        {/* Cockpit windshield */}
        <path d="M155 26C165 26 173 29 177 33H155V26Z" fill="#102A50" />
        {/* Cabin windows */}
        <circle cx="58" cy="32" r="2.2" fill="#2563EB" fillOpacity="0.65" />
        <circle cx="70" cy="32" r="2.2" fill="#2563EB" fillOpacity="0.65" />
        <circle cx="82" cy="32" r="2.2" fill="#2563EB" fillOpacity="0.65" />
        <circle cx="94" cy="32" r="2.2" fill="#2563EB" fillOpacity="0.65" />
        <circle cx="106" cy="32" r="2.2" fill="#2563EB" fillOpacity="0.65" />
        <circle cx="118" cy="32" r="2.2" fill="#2563EB" fillOpacity="0.65" />
        <circle cx="130" cy="32" r="2.2" fill="#2563EB" fillOpacity="0.65" />
        {/* Near wing */}
        <path d="M74 37L112 37L82 64L66 62Z" fill="#60A5FA" />
        {/* Engine pod */}
        <rect x="78" y="45" width="20" height="8" rx="4" fill="#102A50" />
      </g>

      {/* Subtle destination badge */}
      <g transform="translate(116 148)">
        <rect width="128" height="32" rx="10" fill="rgba(16, 42, 80, 0.72)" stroke="rgba(191, 219, 254, 0.3)" />
        <circle cx="18" cy="16" r="4" fill="#34D399" />
        <text x="30" y="20" fill="#EFF6FF" fontSize="10.5" fontWeight="700" fontFamily="sans-serif">
          FLIGHT READY
        </text>
      </g>
    </svg>
  );
}

const SHOWCASE_COPY = {
  login: {
    heading: 'Your journey starts here.',
    supporting:
      'Sign in to search routes, reserve preferred aircraft seats, and keep every trip organized.',
    benefits: [
      'Secure and easy sign-in',
      'Manage your flight bookings',
      'Track your trips and flight status',
    ],
    footerText: 'Staff member?',
    footerLinkLabel: 'Sign in at the Admin Portal →',
    footerLinkTo: '/admin/login',
  },
  register: {
    heading: 'Every journey begins somewhere.',
    supporting:
      'Create an AirBooking traveler profile to browse scheduled flights and manage seat reservations.',
    benefits: [
      'Discover available flights',
      'Manage your reservations',
      'Keep your travel plans organized',
    ],
    footerText: 'Already have an account?',
    footerLinkLabel: 'Sign in here →',
    footerLinkTo: '/login',
  },
  admin: {
    badge: 'ADMIN',
    heading: 'Operations Control',
    supporting:
      'Centralized workspace for managing traveler approvals, flight schedules, and booking activity.',
    benefits: [
      'Review & approve traveler accounts',
      'Manage flights & status updates',
      'Monitor bookings & capacity',
    ],
    footerText: 'Looking to book a flight?',
    footerLinkLabel: 'Traveler Sign In →',
    footerLinkTo: '/login',
  },
};

export default function AuthShowcase({ variant = 'login' }) {
  const copy = SHOWCASE_COPY[variant] || SHOWCASE_COPY.login;

  return (
    <aside className="auth-showcase">
      <div className="auth-showcase__top">
        <div className="auth-brand">
          <span className="auth-brand__icon" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
              <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" />
            </svg>
          </span>
          <span className="auth-brand__name">AirBooking</span>
          {copy.badge && <span className="auth-brand__badge">{copy.badge}</span>}
        </div>

        <div className="auth-illustration">
          <TravelIllustration variant={variant} />
        </div>

        <h2 className="auth-showcase__title">{copy.heading}</h2>
        <p className="auth-showcase__subtitle">{copy.supporting}</p>

        <ul className="auth-showcase__benefits" aria-label="Platform highlights">
          {copy.benefits.map((benefit) => (
            <li key={benefit}>
              <span className="auth-showcase__check" aria-hidden="true">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </span>
              <span>{benefit}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="auth-showcase__footer">
        <span>{copy.footerText}</span>{' '}
        <Link to={copy.footerLinkTo}>{copy.footerLinkLabel}</Link>
      </div>
    </aside>
  );
}
