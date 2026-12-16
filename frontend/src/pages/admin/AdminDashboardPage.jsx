import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { getDashboardStats, getPendingUsers } from '../../api/adminApi';
import { extractErrorMessage } from '../../api/client';
import AlertBanner from '../../components/AlertBanner';
import LoadingSpinner from '../../components/LoadingSpinner';
import StatusBadge from '../../components/StatusBadge';
import { formatCurrency, formatDateTime } from '../../components/formatters';
import { useAuth } from '../../context/AuthContext';

export default function AdminDashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [pendingPreview, setPendingPreview] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let active = true;

    async function loadAdminOverview() {
      setLoading(true);
      setErrorMessage('');
      try {
        const [dashboardData, pendingList] = await Promise.all([
          getDashboardStats(),
          getPendingUsers(),
        ]);
        if (!active) return;
        setStats(dashboardData);
        setPendingPreview(Array.isArray(pendingList) ? pendingList.slice(0, 5) : []);
      } catch (err) {
        if (!active) return;
        setErrorMessage(extractErrorMessage(err, 'Unable to load administrator statistics.'));
      } finally {
        if (active) setLoading(false);
      }
    }

    loadAdminOverview();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <LoadingSpinner label="Loading administrator dashboard..." />;
  }

  return (
    <div>
      <section className="hero-card" style={{ padding: '2rem' }}>
        <span className="hero-eyebrow" style={{ marginBottom: '0.75rem' }}>
          Operations Control Center
        </span>
        <h1>Administrator Dashboard</h1>
        <p>
          Signed in as <strong>{user?.username}</strong>. Real-time database overview across user
          approvals, flight inventory, and passenger bookings.
        </p>

        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginTop: '1.25rem' }}>
          <Link to="/admin/users" className="btn btn-white">
            Review Pending Users
          </Link>
          <Link to="/admin/flights" className="btn btn-outline">
            Manage Flights
          </Link>
          <Link to="/admin/bookings" className="btn btn-outline">
            View All Bookings
          </Link>
        </div>
      </section>

      <AlertBanner type="error" message={errorMessage} />

      {stats && (
        <section className="grid-3" style={{ marginBottom: '1.5rem' }}>
          <div className="stat-box">
            <div className="stat-box__label">Total Registered Users</div>
            <div className="stat-box__value">{stats.total_users}</div>
          </div>
          <div className="stat-box stat-box--warning">
            <div className="stat-box__label">Pending User Approvals</div>
            <div className="stat-box__value">{stats.pending_users}</div>
          </div>
          <div className="stat-box stat-box--success">
            <div className="stat-box__label">Approved Users</div>
            <div className="stat-box__value">{stats.approved_users}</div>
          </div>
          <div className="stat-box stat-box--accent">
            <div className="stat-box__label">Total Flights</div>
            <div className="stat-box__value">{stats.total_flights}</div>
          </div>
          <div className="stat-box">
            <div className="stat-box__label">Total Bookings ({stats.confirmed_bookings} Confirmed)</div>
            <div className="stat-box__value">{stats.total_bookings}</div>
          </div>
          <div className="stat-box stat-box--success">
            <div className="stat-box__label">Confirmed Revenue (Simulated)</div>
            <div className="stat-box__value">{formatCurrency(stats.total_revenue)}</div>
          </div>
        </section>
      )}

      <div className="grid-2">
        <section className="card">
          <div className="page-header" style={{ marginBottom: '0.75rem' }}>
            <h2 className="card__title" style={{ margin: 0 }}>
              Pending Registrations
            </h2>
            <Link to="/admin/users" className="btn btn-primary btn-sm">
              Manage Users
            </Link>
          </div>
          {pendingPreview.length === 0 ? (
            <p className="muted" style={{ marginBottom: 0 }}>
              No pending user registrations awaiting review.
            </p>
          ) : (
            <div>
              {pendingPreview.map((pendingUser) => (
                <div className="summary-row" key={pendingUser.id}>
                  <div>
                    <strong>{pendingUser.full_name}</strong>{' '}
                    <span className="muted">(@{pendingUser.username})</span>
                    <div className="muted tabular" style={{ fontSize: '0.8rem' }}>
                      {pendingUser.email} • {formatDateTime(pendingUser.date_joined)}
                    </div>
                  </div>
                  <StatusBadge value={pendingUser.approval_status} />
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <h2 className="card__title">Administration Workflows</h2>
          <div className="summary-row">
            <span>Approve or reject pending traveler accounts</span>
            <Link to="/admin/users" className="btn btn-secondary btn-sm">
              User Approvals
            </Link>
          </div>
          <div className="summary-row">
            <span>Create, edit, and update flight status (On-time / Delayed)</span>
            <Link to="/admin/flights" className="btn btn-secondary btn-sm">
              Flight Management
            </Link>
          </div>
          <div className="summary-row">
            <span>Monitor booking records & revenue metrics</span>
            <Link to="/admin/bookings" className="btn btn-secondary btn-sm">
              Booking Records
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
