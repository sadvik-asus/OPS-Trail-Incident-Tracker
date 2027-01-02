import axios from 'axios';

export const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
});

export function unwrap(response) {
  return response.data.data;
}

export function getApiError(error) {
  return error.response?.data?.error?.message || error.message || 'Request failed';
}
