import apiClient from './client';

export async function searchFlights(params = {}) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, val]) => val !== '' && val !== null && val !== undefined)
  );
  const response = await apiClient.get('/flights/search/', { params: cleanParams });
  return response.data;
}

export async function getFlightDetails(flightId) {
  const response = await apiClient.get(`/flights/${flightId}/`);
  return response.data;
}

export async function getFlightSeats(flightId) {
  const response = await apiClient.get(`/flights/${flightId}/seats/`);
  return response.data;
}

export async function getFlightStatus(flightId) {
  const response = await apiClient.get(`/flights/${flightId}/status/`);
  return response.data;
}
