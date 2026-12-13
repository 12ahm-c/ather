import { httpClient } from './client.js';

export const usersApi = {
  async getProfile() {
    const res = await httpClient.get('/users/profile');
    return res.data.data;
  },

  async updateProfile(payload) {
    const res = await httpClient.put('/users/profile', payload);
    return res.data.data;
  },
};
