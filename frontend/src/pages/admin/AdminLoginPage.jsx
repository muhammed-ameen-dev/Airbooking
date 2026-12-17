import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';

import AlertBanner from '../../components/AlertBanner';
import AuthShowcase from '../../components/AuthShowcase';
import PasswordInput from '../../components/PasswordInput';
import { useAuth } from '../../context/AuthContext';

export default function AdminLoginPage() {
  const { isAuthenticated, isAdmin, login, logout, extractErrorMessage } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTarget = location.state?.from?.pathname || '/admin/dashboard';

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorMessage, setErrorMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated && isAdmin) {
    return <Navigate to="/admin/dashboard" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    const errors = {};
    if (!identifier.trim()) {
      errors.identifier = 'Administrator username or email is required.';
    }
    if (!password) {
      errors.password = 'Password is required.';
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setErrorMessage('Please enter your administrator username or email and password.');
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const loggedInUser = await login({ identifier: identifier.trim(), password });
      if (!loggedInUser?.is_staff) {
        logout();
        setErrorMessage(
          'Access denied. Administrator privileges are required to access the Admin Portal.'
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
        <section className="auth-stage" aria-label="Administrator sign in">
          <div className="auth-card-split">
            <AuthShowcase variant="admin" />

            <div className="auth-form-panel">
              <div className="auth-form-panel__inner">
                <div className="auth-form-panel__header">
                  <span className="auth-admin-pill">Staff Access</span>
                  <h1 className="auth-form-panel__title">Administrator Sign In</h1>
                  <p className="auth-form-panel__subtitle">
                    Sign in with your authorized administrator credentials.
                  </p>
                </div>

                <AlertBanner type="error" message={errorMessage} />

                <form onSubmit={handleSubmit} noValidate>
                  <div className="form-group">
                    <label className="form-label" htmlFor="admin-identifier">
                      Username or Email
                    </label>
                    <input
                      id="admin-identifier"
                      name="identifier"
                      type="text"
                      className={`form-input${fieldErrors.identifier ? ' form-input--error' : ''}`}
                      placeholder="Enter admin username or email"
                      value={identifier}
                      onChange={(e) => {
                        setIdentifier(e.target.value);
                        setFieldErrors((prev) => ({ ...prev, identifier: '' }));
                      }}
                      disabled={submitting}
                      autoComplete="username"
                      aria-invalid={fieldErrors.identifier ? 'true' : undefined}
                    />
                    {fieldErrors.identifier && (
                      <span className="field-error">{fieldErrors.identifier}</span>
                    )}
                  </div>

                  <div className="form-group">
                    <label className="form-label" htmlFor="admin-password">
                      Password
                    </label>
                    <PasswordInput
                      id="admin-password"
                      name="password"
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setFieldErrors((prev) => ({ ...prev, password: '' }));
                      }}
                      disabled={submitting}
                      autoComplete="current-password"
                      hasError={Boolean(fieldErrors.password)}
                    />
                    {fieldErrors.password && (
                      <span className="field-error">{fieldErrors.password}</span>
                    )}
                  </div>

                  <button
                    type="submit"
                    className="btn auth-submit-btn btn-full"
                    disabled={submitting}
                  >
                    {submitting ? 'Verifying Credentials...' : 'Sign In to Admin Portal'}
                  </button>
                </form>

                <div className="auth-form-panel__footer">
                  <span>Need the traveler site?</span>{' '}
                  <Link to="/">Return to AirBooking Home</Link>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="admin-minimal-footer">
        <span>&copy; 2026 AirBooking Administrator Portal</span>
        <span>Authorized Staff Only</span>
      </footer>
    </div>
  );
}
