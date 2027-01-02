import { api, unwrap } from './http.js';

export async function fetchUsers() {
  return unwrap(await api.get('/users'));
}
