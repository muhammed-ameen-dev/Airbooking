import apiClient from './client';

export async function getDashboardStats() {
  const response = await apiClient.get('/admin/dashboard/');
  return response.data;
}

export async function getPendingUsers() {
  const response = await apiClient.get('/admin/users/pending/');
  return response.data;
}

export async function getAllUsers(approvalStatus = '') {
  const params = approvalStatus ? { approval_status: approvalStatus } : {};
  const response = await apiClient.get('/admin/users/', { params });
  return response.data;
}

export async function approveUser(userId) {
  const response = await apiClient.post(`/admin/users/${userId}/approve/`);
  return response.data;
}

export async function rejectUser(userId) {
  const response = await apiClient.post(`/admin/users/${userId}/reject/`);
  return response.data;
}

export async function getAdminFlights(params = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, val]) => val !== '' && val !== null && val !== undefined)
  );
  const response = await apiClient.get('/admin/flights/', { params: cleanParams });
  return response.data;
}

export async function createFlight(payload) {
  const response = await apiClient.post('/admin/flights/', payload);
  return response.data;
}

export async function updateFlight(flightId, payload) {
  const response = await apiClient.put(`/admin/flights/${flightId}/`, payload);
  return response.data;
}

export async function deleteFlight(flightId) {
  await apiClient.delete(`/admin/flights/${flightId}/`);
}

export async function updateFlightStatus(flightId, flightStatus) {
  const response = await apiClient.put(`/admin/flights/${flightId}/status/`, {
    flight_status: flightStatus,
  });
  return response.data;
}

export async function getAdminBookings(params = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, val]) => val !== '' && val !== null && val !== undefined)
  );
  const response = await apiClient.get('/admin/bookings/', { params: cleanParams });
  return response.data;
}
