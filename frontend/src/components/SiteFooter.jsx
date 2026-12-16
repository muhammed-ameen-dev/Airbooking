import { Link } from 'react-router-dom';

import { useAuth } from '../context/AuthContext';

export default function SiteFooter() {
  const { isAuthenticated, isAdmin } = useAuth();

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="site-footer site-footer--minimal" aria-label="Site footer">
      <div className="site-footer__inner">
        <div className="site-footer__grid site-footer__grid--three">
          <div className="site-footer__col site-footer__col--brand">
            <Link to="/" className="site-footer__brand" onClick={scrollToTop}>
              <span className="site-footer__logo-mark" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" />
                </svg>
              </span>
              <span>AirBooking</span>
            </Link>
            <p className="site-footer__desc">
              Your journey begins here. Discover flights and book your next trip with ease.
            </p>
          </div>

          <div className="site-footer__col">
            <h3 className="site-footer__heading">Quick Links</h3>
            <ul className="site-footer__list">
              <li>
                <Link to="/" onClick={scrollToTop}>
                  Home
                </Link>
              </li>
              <li>
                <Link to="/flights/search">Flight Search</Link>
              </li>
              <li>
                <Link to="/my-trips">My Trips</Link>
              </li>
              <li>
                <Link to="/login">Login</Link>
              </li>
              <li>
                <Link to="/register">Register</Link>
              </li>
              <li>
                <Link to={isAdmin ? '/admin/dashboard' : '/admin/login'}>Admin Portal</Link>
              </li>
            </ul>
          </div>

          <div className="site-footer__col">
            <h3 className="site-footer__heading">Support</h3>
            <ul className="site-footer__list">
              <li>
                <a href="mailto:support@airbooking.com">Contact Us</a>
              </li>
              <li>
                <Link to={isAuthenticated ? '/dashboard' : '/login'}>Help Centre</Link>
              </li>
              <li>
                <Link to="/my-trips">Booking Assistance</Link>
              </li>
            </ul>

            <a
              href="mailto:support@airbooking.com"
              className="site-footer__email-row site-footer__email-row--spaced"
              aria-label="Email AirBooking Support at support@airbooking.com"
            >
              <span className="site-footer__contact-icon" aria-hidden="true">
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <rect x="2" y="4" width="20" height="16" rx="2" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
              </span>
              <span>support@airbooking.com</span>
            </a>
          </div>
        </div>

        <div className="site-footer__bottom">
          <span>&copy; 2026 AirBooking. All rights reserved.</span>
        </div>
      </div>
    </footer>
  );
}
