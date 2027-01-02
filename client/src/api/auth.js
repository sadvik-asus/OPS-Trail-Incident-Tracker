import { api, unwrap } from './http.js';

export async function fetchCurrentUser() {
  return unwrap(await api.get('/auth/me'));
}

export async function signup(credentials) {
  return unwrap(await api.post('/auth/signup', credentials));
}

export async function signin(credentials) {
  return unwrap(await api.post('/auth/signin', credentials));
}

export async function startDemoSession() {
  return unwrap(await api.post('/auth/guest'));
}

export async function signout() {
  return unwrap(await api.post('/auth/signout'));
}
