import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';

import AlertBanner from '../../components/AlertBanner';
import PasswordInput from '../../components/PasswordInput';
import { useAuth } from '../../context/AuthContext';

export default function LoginPage() {
  const { isAuthenticated, isApproved, login, extractErrorMessage } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTarget = location.state?.from?.pathname
    ? `${location.state.from.pathname}${location.state.from.search || ''}`
    : '/dashboard';
  const searchNotice = location.state?.searchNotice || '';

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [alertType, setAlertType] = useState('error');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated && isApproved) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setAlertType('error');

    if (!identifier.trim() || !password) {
      setErrorMessage('Please enter both your email or username and password.');
      return;
    }

    setSubmitting(true);
    try {
      await login({ identifier: identifier.trim(), password });
      navigate(redirectTarget, { replace: true });
    } catch (err) {
      const msg = extractErrorMessage(
        err,
        'Login failed. Please check your credentials and approval status.'
      );
      if (err?.response?.status === 403 && msg.toLowerCase().includes('pending')) {
        setAlertType('warning');
      } else {
        setAlertType('error');
      }
      setErrorMessage(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-split">
      <aside className="auth-split__aside auth-split__aside--traveler">
        <div className="auth-aside__content">
          <span className="hero-eyebrow auth-aside__eyebrow">Traveler Access</span>
          <h2 className="auth-aside__title">Welcome back to AirBooking</h2>
          <p className="auth-aside__subtitle">Your journey starts here.</p>

          <ul className="auth-benefits" aria-label="Traveler benefits">
            <li>
              <span className="auth-benefits__icon" aria-hidden="true">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </span>
              <span>Secure and easy sign-in</span>
            </li>
            <li>
              <span className="auth-benefits__icon" aria-hidden="true">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </span>
              <span>Manage your flight bookings</span>
            </li>
            <li>
              <span className="auth-benefits__icon" aria-hidden="true">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </span>
              <span>Track your trips and flight status</span>
            </li>
          </ul>
        </div>

        <div className="auth-aside__footer">
          <span>Staff member?</span>{' '}
          <Link to="/admin/login">Sign in at the Admin Portal →</Link>
        </div>
      </aside>

      <div className="auth-split__body">
        <h1 className="page-title" style={{ fontSize: '1.55rem' }}>
          Traveler Sign In
        </h1>
        <p className="page-subtitle" style={{ marginBottom: '1.25rem' }}>
          Enter your credentials below to continue.
        </p>

        {searchNotice && !errorMessage && <AlertBanner type="info" message={searchNotice} />}
        <AlertBanner type={alertType} message={errorMessage} />

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label className="form-label" htmlFor="login-identifier">
              Email or Username
            </label>
            <input
              id="login-identifier"
              name="identifier"
              type="text"
              className="form-input"
              placeholder="Enter email or username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              disabled={submitting}
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="login-password">
              Password
            </label>
            <PasswordInput
              id="login-password"
              name="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={submitting}
              autoComplete="current-password"
            />
          </div>

          <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
            {submitting ? 'Signing In...' : 'Login'}
          </button>
        </form>

        <p className="muted" style={{ marginTop: '1.25rem', marginBottom: 0, textAlign: 'center' }}>
          Need an account? <Link to="/register">Register here</Link>
        </p>
      </div>
    </div>
  );
}
