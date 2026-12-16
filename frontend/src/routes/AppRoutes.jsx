import { Navigate, Route, Routes } from 'react-router-dom';

import AdminLayout from '../components/AdminLayout';
import UserLayout from '../components/UserLayout';
import AdminBookingsPage from '../pages/admin/AdminBookingsPage';
import AdminDashboardPage from '../pages/admin/AdminDashboardPage';
import AdminFlightsPage from '../pages/admin/AdminFlightsPage';
import AdminLoginPage from '../pages/admin/AdminLoginPage';
import AdminUsersPage from '../pages/admin/AdminUsersPage';
import BookingConfirmationPage from '../pages/user/BookingConfirmationPage';
import BookingPaymentPage from '../pages/user/BookingPaymentPage';
import FlightDetailsPage from '../pages/user/FlightDetailsPage';
import FlightSearchPage from '../pages/user/FlightSearchPage';
import HomePage from '../pages/user/HomePage';
import LoginPage from '../pages/user/LoginPage';
import MyTripsPage from '../pages/user/MyTripsPage';
import RegisterPage from '../pages/user/RegisterPage';
import SeatSelectionPage from '../pages/user/SeatSelectionPage';
import UserDashboardPage from '../pages/user/UserDashboardPage';
import AdminRoute from './AdminRoute';
import ProtectedRoute from './ProtectedRoute';

export default function AppRoutes() {
  return (
    <Routes>
      {/* Public & User Layout Routes */}
      <Route element={<UserLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<UserDashboardPage />} />
          <Route path="/flights/search" element={<FlightSearchPage />} />
          <Route path="/flights/:id" element={<FlightDetailsPage />} />
          <Route path="/flights/:id/seats" element={<SeatSelectionPage />} />
          <Route path="/bookings/:bookingId/payment" element={<BookingPaymentPage />} />
          <Route path="/bookings/new/:flightId" element={<SeatSelectionPage />} />
          <Route path="/bookings/confirmation/:bookingId" element={<BookingConfirmationPage />} />
          <Route path="/my-trips" element={<MyTripsPage />} />
        </Route>
      </Route>

      {/* Public Admin Login */}
      <Route path="/admin/login" element={<AdminLoginPage />} />

      {/* Protected Admin Layout Routes */}
      <Route element={<AdminRoute />}>
        <Route element={<AdminLayout />}>
          <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
          <Route path="/admin/users" element={<AdminUsersPage />} />
          <Route path="/admin/flights" element={<AdminFlightsPage />} />
          <Route path="/admin/bookings" element={<AdminBookingsPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
