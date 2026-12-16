import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';

import { useAuth } from '../context/AuthContext';

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/admin/login');
  };

  const initials = (user?.full_name || user?.username || 'A').slice(0, 2);

  return (
    <div className="app-shell">
      <header className="topbar topbar--admin">
        <div className="topbar__inner">
          <nav className="nav-cluster" aria-label="Admin sections">
            <NavLink to="/admin/dashboard" className="nav-link">
              Dashboard
            </NavLink>
            <NavLink to="/admin/users" className="nav-link">
              Pending Users
            </NavLink>
            <NavLink to="/admin/flights" className="nav-link">
              Flights
            </NavLink>
            <NavLink to="/admin/bookings" className="nav-link">
              Bookings
            </NavLink>
          </nav>

          <NavLink to="/admin/dashboard" className="brand-pill">
            <span className="brand-pill__icon" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" />
              </svg>
            </span>
            <span>AirBooking</span>
            <span className="brand__badge">Admin</span>
          </NavLink>

          <nav className="nav-cluster" aria-label="Admin account">
            <Link to="/" className="nav-link">
              Traveler Site
            </Link>
            {user && (
              <span className="nav-user-chip">
                <span className="nav-user-avatar">{initials}</span>
                <span>{user.username}</span>
              </span>
            )}
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
              Logout
            </button>
          </nav>
        </div>
      </header>

      <main className="page-container">
        <Outlet />
      </main>

      <footer className="ref-footer">
        <div className="ref-footer__grid">
          <div>
            <div style={{ fontSize: '1.2rem', fontWeight: 800 }}>AirBooking Operations</div>
            <p style={{ margin: '0.35rem 0 0', opacity: 0.86, fontSize: '0.88rem' }}>
              Protected administrator workspace for user approvals, flight inventory, and bookings.
            </p>
          </div>
          <div className="ref-footer__links">
            <Link to="/admin/dashboard">Dashboard</Link>
            <Link to="/admin/users">User Approvals</Link>
            <Link to="/admin/flights">Flight Management</Link>
            <Link to="/admin/bookings">Bookings</Link>
          </div>
        </div>
        <div className="ref-footer__bottom">
          <span>AirBooking Administrator Portal</span>
          <span>Staff Role Verified on Backend</span>
        </div>
      </footer>
    </div>
  );
}
