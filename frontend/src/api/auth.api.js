import { httpClient } from './client.js';

export const authApi = {
  async register(payload) {
    const res = await httpClient.post('/auth/register', payload, { skipAuth: true });
    return res.data.data;
  },

  async login(payload) {
    const res = await httpClient.post('/auth/login', payload, { skipAuth: true });
    return res.data.data;
  },

  async logout() {
    await httpClient.post('/auth/logout');
  },

  async me() {
    const res = await httpClient.get('/auth/me');
    return res.data.data;
  },

  async forgotPassword(payload) {
    const res = await httpClient.post('/auth/password/forgot', payload, { skipAuth: true });
    return res.data.data;
  },

  async resetPassword(payload) {
    const res = await httpClient.post('/auth/password/reset', payload, { skipAuth: true });
    return res.data.data;
  },
};
