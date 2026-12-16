import apiClient from './client';

export async function createBooking(payload) {
  const response = await apiClient.post('/bookings/', payload);
  return response.data;
}

export async function processSimulatedPayment(bookingId, payload = {}) {
  const response = await apiClient.post(`/bookings/${bookingId}/payment/`, payload);
  return response.data;
}

export async function getMyBookings() {
  const response = await apiClient.get('/bookings/');
  return response.data;
}

export async function getBookingDetails(bookingId) {
  const response = await apiClient.get(`/bookings/${bookingId}/`);
  return response.data;
}

export async function cancelBooking(bookingId) {
  const response = await apiClient.post(`/bookings/${bookingId}/cancel/`);
  return response.data;
}
