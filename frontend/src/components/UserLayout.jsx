import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';

import { useAuth } from '../context/AuthContext';
import SiteFooter from './SiteFooter';

export default function UserLayout() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const initials = (user?.full_name || user?.username || 'U').slice(0, 2);

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar__inner">
          <nav className="nav-cluster" aria-label="Primary navigation">
            <NavLink to="/" end className="nav-link">
              Home
            </NavLink>
            <NavLink to="/flights/search" className="nav-link">
              Flight Search
            </NavLink>
            {isAuthenticated && (
              <>
                <NavLink to="/dashboard" className="nav-link">
                  Dashboard
                </NavLink>
                <NavLink to="/my-trips" className="nav-link">
                  My Trips
                </NavLink>
              </>
            )}
          </nav>

          <NavLink to={isAuthenticated ? '/dashboard' : '/'} className="brand-pill">
            <span className="brand-pill__icon" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z" />
              </svg>
            </span>
            <span>AirBooking</span>
          </NavLink>

          <nav className="nav-cluster" aria-label="Account navigation">
            {isAuthenticated ? (
              <>
                {isAdmin && (
                  <NavLink to="/admin/dashboard" className="nav-link">
                    Admin Portal
                  </NavLink>
                )}
                <span className="nav-user-chip">
                  <span className="nav-user-avatar">{initials}</span>
                  <span>{user?.username}</span>
                </span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
                  Logout
                </button>
              </>
            ) : (
              <>
                <NavLink to="/admin/login" className="nav-link">
                  Admin Portal
                </NavLink>
                <NavLink to="/register" className="nav-link">
                  Register
                </NavLink>
                <NavLink to="/login" className="btn btn-primary btn-sm">
                  Login
                </NavLink>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="page-container">
        <Outlet />
      </main>

      <SiteFooter />
    </div>
  );
}
