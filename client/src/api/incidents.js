import axios from 'axios';

const api = axios.create({ baseURL: '/api' });

function unwrap(response) {
  return response.data.data;
}

export async function fetchIncidents(params = {}) {
  return unwrap(await api.get('/incidents', { params }));
}

export async function fetchIncident(id) {
  return unwrap(await api.get(`/incidents/${id}`));
}

export async function createIncident(incident) {
  return unwrap(await api.post('/incidents', incident));
}

export async function updateIncident(id, changes) {
  return unwrap(await api.patch(`/incidents/${id}`, changes));
}

export async function deleteIncident(id) {
  return unwrap(await api.delete(`/incidents/${id}`));
}

export async function addTimelineNote(id, note) {
  return unwrap(await api.post(`/incidents/${id}/timeline`, { note }));
}

export async function fetchIncidentStats() {
  return unwrap(await api.get('/incidents/stats'));
}

export function getApiError(error) {
  return error.response?.data?.error?.message || error.message || 'Request failed';
}
