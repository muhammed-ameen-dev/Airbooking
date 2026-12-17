import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';

import AlertBanner from '../../components/AlertBanner';
import AuthShowcase from '../../components/AuthShowcase';
import PasswordInput from '../../components/PasswordInput';
import { useAuth } from '../../context/AuthContext';

export default function RegisterPage() {
  const { isAuthenticated, isApproved, register, extractErrorMessage } = useAuth();
  const [formData, setFormData] = useState({
    full_name: '',
    username: '',
    email: '',
    password: '',
    confirm_password: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [registeredPending, setRegisteredPending] = useState(false);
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
    if (!formData.full_name.trim()) {
      errors.full_name = 'Full name is required.';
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
    setRegisteredPending(false);

    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSubmitting(true);
    try {
      const response = await register({
        full_name: formData.full_name.trim(),
        username: formData.username.trim(),
        email: formData.email.trim(),
        password: formData.password,
        confirm_password: formData.confirm_password,
      });
      setRegisteredPending(true);
      setSuccessMessage(
        response?.message ||
        'Registration successful. Your account is pending administrator approval and cannot be used to log in until approved.'
      );
      setFormData({
        full_name: '',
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
    <section className="auth-stage" aria-label="Traveler registration">
      <div className="auth-card-split">
        <AuthShowcase variant="register" />

        <div className="auth-form-panel">
          <div className="auth-form-panel__inner">
            <div className="auth-form-panel__header">
              <h1 className="auth-form-panel__title">Create Your Account</h1>
              <p className="auth-form-panel__subtitle">
                Join AirBooking and start planning your next trip.
              </p>
            </div>

            <AlertBanner type="error" message={submitError} />

            {registeredPending && successMessage && (
              <div className="auth-pending-notice" role="status">
                <div className="auth-pending-notice__title">Account Created — Pending Approval</div>
                <p className="auth-pending-notice__text">{successMessage}</p>
                <Link to="/login" className="btn btn-secondary btn-sm">
                  Go to Sign In
                </Link>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate>
              <div className="auth-form-row-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="register-full-name">
                    Full Name
                  </label>
                  <input
                    id="register-full-name"
                    name="full_name"
                    type="text"
                    className={`form-input${fieldErrors.full_name ? ' form-input--error' : ''}`}
                    placeholder="e.g. Muhammed Ameen"
                    value={formData.full_name}
                    onChange={handleChange}
                    disabled={submitting}
                    autoComplete="name"
                    aria-invalid={fieldErrors.full_name ? 'true' : undefined}
                  />
                  {fieldErrors.full_name && (
                    <span className="field-error">{fieldErrors.full_name}</span>
                  )}
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="register-username">
                    Username
                  </label>
                  <input
                    id="register-username"
                    name="username"
                    type="text"
                    className={`form-input${fieldErrors.username ? ' form-input--error' : ''}`}
                    placeholder="Choose a username"
                    value={formData.username}
                    onChange={handleChange}
                    disabled={submitting}
                    autoComplete="username"
                    aria-invalid={fieldErrors.username ? 'true' : undefined}
                  />
                  {fieldErrors.username && (
                    <span className="field-error">{fieldErrors.username}</span>
                  )}
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="register-email">
                  Email Address
                </label>
                <input
                  id="register-email"
                  name="email"
                  type="email"
                  className={`form-input${fieldErrors.email ? ' form-input--error' : ''}`}
                  placeholder="you@example.com"
                  value={formData.email}
                  onChange={handleChange}
                  disabled={submitting}
                  autoComplete="email"
                  aria-invalid={fieldErrors.email ? 'true' : undefined}
                />
                {fieldErrors.email && <span className="field-error">{fieldErrors.email}</span>}
              </div>

              <div className="auth-form-row-2">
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
                    hasError={Boolean(fieldErrors.password)}
                  />
                  {fieldErrors.password ? (
                    <span className="field-error">{fieldErrors.password}</span>
                  ) : (
                    <span className="auth-field-hint">Use at least 8 characters.</span>
                  )}
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="register-confirm-password">
                    Confirm Password
                  </label>
                  <PasswordInput
                    id="register-confirm-password"
                    name="confirm_password"
                    placeholder="Re-enter password"
                    value={formData.confirm_password}
                    onChange={handleChange}
                    disabled={submitting}
                    autoComplete="new-password"
                    hasError={Boolean(fieldErrors.confirm_password)}
                  />
                  {fieldErrors.confirm_password && (
                    <span className="field-error">{fieldErrors.confirm_password}</span>
                  )}
                </div>
              </div>

              <button
                type="submit"
                className="btn auth-submit-btn btn-full"
                disabled={submitting}
              >
                {submitting ? 'Creating Account...' : 'Register'}
              </button>
            </form>

            <div className="auth-form-panel__footer">
              <span>Already have an account?</span>{' '}
              <Link to="/login">Sign in</Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
