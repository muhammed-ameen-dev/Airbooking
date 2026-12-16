import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';

import AlertBanner from '../../components/AlertBanner';
import PasswordInput from '../../components/PasswordInput';
import { useAuth } from '../../context/AuthContext';

export default function AdminLoginPage() {
  const { isAuthenticated, isAdmin, login, logout, extractErrorMessage } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTarget = location.state?.from?.pathname || '/admin/dashboard';

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated && isAdmin) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (!identifier.trim() || !password) {
      setErrorMessage('Please enter your administrator username or email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const loggedInUser = await login({ identifier: identifier.trim(), password });
      if (!loggedInUser?.is_staff) {
        logout();
        setErrorMessage(
          'Access denied. Administrator (staff) privileges are required for the Admin Portal.'
        );
        return;
      }
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      setErrorMessage(extractErrorMessage(err, 'Administrator authentication failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="app-shell">
      <header className="topbar topbar--admin">
        <div className="topbar__inner">
          <nav className="nav-cluster" aria-label="Admin entry navigation">
            <Link to="/" className="nav-link">
              Traveler Portal
            </Link>
            <Link to="/login" className="nav-link">
              Traveler Sign In
            </Link>
          </nav>

          <Link to="/admin/login" className="brand-pill">
            <span className="brand-pill__icon" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" />
              </svg>
            </span>
            <span>AirBooking</span>
            <span className="brand__badge">Admin</span>
          </Link>

          <div className="nav-cluster" />
        </div>
      </header>

      <main className="page-container">
        <div className="auth-split">
          <aside className="auth-split__aside">
            <div>
              <span className="hero-eyebrow" style={{ marginBottom: '0.9rem' }}>
                Operations Console
              </span>
              <h2>AirBooking Administration</h2>
              <p>
                Authorized staff portal for approving traveler accounts, managing flight inventory
                and live statuses, and monitoring bookings.
              </p>

              <ul className="auth-checklist">
                <li>
                  <span>✓</span>
                  <span>Strict Django staff permission enforcement on every admin API</span>
                </li>
                <li>
                  <span>✓</span>
                  <span>Approve or reject registrations with activation email dispatch</span>
                </li>
                <li>
                  <span>✓</span>
                  <span>Real-time database counts, flight schedules, and booking revenue</span>
                </li>
              </ul>
            </div>

            <p style={{ fontSize: '0.84rem', opacity: 0.8 }}>
              Looking to book a flight?{' '}
              <Link to="/login" style={{ color: '#93c5fd', fontWeight: 600 }}>
                Traveler Sign In →
              </Link>
            </p>
          </aside>

          <div className="auth-split__body">
            <h1 className="page-title" style={{ fontSize: '1.55rem' }}>
              Administrator Sign In
            </h1>
            <p className="page-subtitle" style={{ marginBottom: '1.25rem' }}>
              Staff credentials required. Non-staff accounts are rejected.
            </p>

            <AlertBanner type="error" message={errorMessage} />

            <form onSubmit={handleSubmit} noValidate>
              <div className="form-group">
                <label className="form-label" htmlFor="admin-identifier">
                  Admin Username or Email
                </label>
                <input
                  id="admin-identifier"
                  type="text"
                  className="form-input"
                  placeholder="Enter admin username or email"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  disabled={submitting}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="admin-password">
                  Password
                </label>
                <PasswordInput
                  id="admin-password"
                  name="password"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={submitting}
                  autoComplete="current-password"
                />
              </div>

              <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
                {submitting ? 'Verifying Credentials...' : 'Sign In to Admin Portal'}
              </button>
            </form>
          </div>
        </div>
      </main>

      <footer className="ref-footer">
        <div className="ref-footer__bottom" style={{ paddingTop: 0 }}>
          <span>AirBooking Administrator Console</span>
          <span>Authorized Staff Access Only</span>
        </div>
      </footer>
    </div>
  );
}
