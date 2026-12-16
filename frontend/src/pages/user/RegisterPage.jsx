import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';

import AlertBanner from '../../components/AlertBanner';
import PasswordInput from '../../components/PasswordInput';
import { useAuth } from '../../context/AuthContext';

export default function RegisterPage() {
  const { isAuthenticated, isApproved, register, extractErrorMessage } = useAuth();
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    username: '',
    email: '',
    password: '',
    confirm_password: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated && isApproved) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const validateForm = () => {
    const errors = {};
    if (!formData.first_name.trim()) {
      errors.first_name = 'First name is required.';
    }
    if (!formData.last_name.trim()) {
      errors.last_name = 'Last name is required.';
    }
    if (!formData.username.trim()) {
      errors.username = 'Username is required.';
    } else if (formData.username.trim().length < 3) {
      errors.username = 'Username must be at least 3 characters.';
    }
    if (!formData.email.trim()) {
      errors.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      errors.email = 'Enter a valid email address.';
    }
    if (!formData.password) {
      errors.password = 'Password is required.';
    } else if (formData.password.length < 8) {
      errors.password = 'Password must be at least 8 characters.';
    }
    if (!formData.confirm_password) {
      errors.confirm_password = 'Please confirm your password.';
    } else if (formData.password !== formData.confirm_password) {
      errors.confirm_password = 'Passwords do not match.';
    }
    return errors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    setSuccessMessage('');

    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    try {
      const response = await register({
        first_name: formData.first_name.trim(),
        last_name: formData.last_name.trim(),
        username: formData.username.trim(),
        email: formData.email.trim(),
        password: formData.password,
        confirm_password: formData.confirm_password,
      });
      setSuccessMessage(
        response?.message ||
          'Registration successful. Administrator approval is required before you can log in.'
      );
      setFormData({
        first_name: '',
        last_name: '',
        username: '',
        email: '',
        password: '',
        confirm_password: '',
      });
    } catch (err) {
      setSubmitError(extractErrorMessage(err, 'Unable to complete registration.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-split">
      <aside className="auth-split__aside">
        <div>
          <span className="hero-eyebrow" style={{ marginBottom: '0.9rem' }}>
            New Traveler Registration
          </span>
          <h2>Join AirBooking</h2>
          <p>
            Create your traveler profile to search Indian routes, reserve seats, and manage bookings
            in My Trips.
          </p>

          <ul className="auth-checklist">
            <li>
              <span>1.</span>
              <span>Submit your details — account starts in Pending status</span>
            </li>
            <li>
              <span>2.</span>
              <span>Simple 8+ character password — no complex symbol rules</span>
            </li>
            <li>
              <span>3.</span>
              <span>Administrator reviews and approves your account</span>
            </li>
          </ul>
        </div>

        <p style={{ fontSize: '0.84rem', opacity: 0.85 }}>
          Already approved?{' '}
          <Link to="/login" style={{ color: '#93c5fd', fontWeight: 700 }}>
            Sign in here →
          </Link>
        </p>
      </aside>

      <div className="auth-split__body">
        <h1 className="page-title" style={{ fontSize: '1.55rem' }}>
          Create Traveler Account
        </h1>
        <p className="page-subtitle" style={{ marginBottom: '1.25rem' }}>
          Administrator approval is required before first login.
        </p>

        <AlertBanner type="error" message={submitError} />
        <AlertBanner type="success" message={successMessage} />

        <form onSubmit={handleSubmit} noValidate>
          <div className="name-row-2">
            <div className="form-group">
              <label className="form-label" htmlFor="register-first-name">
                First Name
              </label>
              <input
                id="register-first-name"
                name="first_name"
                type="text"
                className="form-input"
                placeholder="e.g. Aarav"
                value={formData.first_name}
                onChange={handleChange}
                disabled={submitting}
              />
              {fieldErrors.first_name && (
                <span className="field-error">{fieldErrors.first_name}</span>
              )}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="register-last-name">
                Last Name
              </label>
              <input
                id="register-last-name"
                name="last_name"
                type="text"
                className="form-input"
                placeholder="e.g. Sharma"
                value={formData.last_name}
                onChange={handleChange}
                disabled={submitting}
              />
              {fieldErrors.last_name && (
                <span className="field-error">{fieldErrors.last_name}</span>
              )}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="register-username">
              Username
            </label>
            <input
              id="register-username"
              name="username"
              type="text"
              className="form-input"
              placeholder="Choose a username"
              value={formData.username}
              onChange={handleChange}
              disabled={submitting}
            />
            {fieldErrors.username && <span className="field-error">{fieldErrors.username}</span>}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="register-email">
              Email Address
            </label>
            <input
              id="register-email"
              name="email"
              type="email"
              className="form-input"
              placeholder="you@example.com"
              value={formData.email}
              onChange={handleChange}
              disabled={submitting}
            />
            {fieldErrors.email && <span className="field-error">{fieldErrors.email}</span>}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="register-password">
              Password
            </label>
            <PasswordInput
              id="register-password"
              name="password"
              placeholder="Minimum 8 characters"
              value={formData.password}
              onChange={handleChange}
              disabled={submitting}
              autoComplete="new-password"
            />
            <span className="muted" style={{ fontSize: '0.8rem' }}>
              Minimum 8 characters. Avoid common or numeric-only passwords.
            </span>
            {fieldErrors.password && <span className="field-error">{fieldErrors.password}</span>}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="register-confirm-password">
              Confirm Password
            </label>
            <PasswordInput
              id="register-confirm-password"
              name="confirm_password"
              placeholder="Re-enter your password"
              value={formData.confirm_password}
              onChange={handleChange}
              disabled={submitting}
              autoComplete="new-password"
            />
            {fieldErrors.confirm_password && (
              <span className="field-error">{fieldErrors.confirm_password}</span>
            )}
          </div>

          <button type="submit" className="btn btn-primary btn-full" disabled={submitting}>
            {submitting ? 'Submitting Registration...' : 'Register'}
          </button>
        </form>
      </div>
    </div>
  );
}
