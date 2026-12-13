import { httpClient } from './client.js';

export const learnersApi = {
  async list(params = {}) {
    const res = await httpClient.get('/learners', { params });
    return {
      items: res.data.data ?? [],
      meta: res.data.meta ?? { page: 1, limit: 20, total: 0 },
    };
  },

  async getById(learnerId) {
    const res = await httpClient.get(`/learners/${learnerId}`);
    return res.data.data;
  },

  async getSuggestedGroup(context) {
    const res = await httpClient.post('/learners/suggested-group', context);
    return res.data.data?.learners ?? [];
  },
};
