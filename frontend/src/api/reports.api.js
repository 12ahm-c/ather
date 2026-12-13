import { httpClient } from './client.js';

export const reportsApi = {
  async getReport(runId) {
    // docs/api-contract.md §7.5: Saved report read (zero AI calls on read)
    const res = await httpClient.get(`/reports/${runId}`);
    return res.data.data;
  },

  async getRunResults(runId) {
    // docs/api-contract.md §7.4: Detailed completed results read (zero AI calls on read)
    const res = await httpClient.get(`/runs/${runId}/results`);
    return res.data.data;
  },
};
