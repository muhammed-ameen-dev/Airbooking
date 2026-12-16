import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';

import AlertBanner from '../../components/AlertBanner';
import AuthShowcase from '../../components/AuthShowcase';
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
  const [fieldErrors, setFieldErrors] = useState({});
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

    const errors = {};
    if (!identifier.trim()) {
      errors.identifier = 'Email or username is required.';
    }
    if (!password) {
      errors.password = 'Password is required.';
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setErrorMessage('Please enter both your email or username and password.');
      return;
    }

    setFieldErrors({});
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
    <section className="auth-stage" aria-label="Traveler sign in">
      <div className="auth-card-split">
        <AuthShowcase variant="login" />

        <div className="auth-form-panel">
          <div className="auth-form-panel__inner">
            <div className="auth-form-panel__header">
              <h1 className="auth-form-panel__title">Welcome Back</h1>
              <p className="auth-form-panel__subtitle">Sign in to continue your journey.</p>
            </div>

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
                  className={`form-input${fieldErrors.identifier ? ' form-input--error' : ''}`}
                  placeholder="Enter your email or username"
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
                <label className="form-label" htmlFor="login-password">
                  Password
                </label>
                <PasswordInput
                  id="login-password"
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
                {submitting ? 'Signing In...' : 'Login'}
              </button>
            </form>

            <div className="auth-form-panel__footer">
              <span>Don&apos;t have an account?</span>{' '}
              <Link to="/register">Create an account</Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
