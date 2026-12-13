import { httpClient } from './client.js';

export const experimentsApi = {
  async list(params = {}) {
    const res = await httpClient.get('/experiments', { params });
    return {
      items: res.data.data ?? [],
      meta: res.data.meta ?? { page: 1, limit: 20, total: 0 },
    };
  },

  async create(payload) {
    const res = await httpClient.post('/experiments', payload);
    return res.data.data;
  },

  async getById(experimentId) {
    const res = await httpClient.get(`/experiments/${experimentId}`);
    return res.data.data;
  },

  async update(experimentId, payload) {
    const res = await httpClient.put(`/experiments/${experimentId}`, payload);
    return res.data.data;
  },

  async remove(experimentId) {
    await httpClient.delete(`/experiments/${experimentId}`);
  },

  async copy(experimentId) {
    const res = await httpClient.post(`/experiments/${experimentId}/copy`);
    return res.data.data;
  },
};
