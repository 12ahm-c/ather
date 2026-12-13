import { httpClient } from './client.js';

export const aiApi = {
  async suggestExplanation({ experimentId, learningObjectives, instruction }) {
    // docs/api-contract.md §8.1: Proposal-only, does not mutate DB
    const payload = { experimentId, learningObjectives };
    if (instruction && instruction.trim()) {
      payload.instruction = instruction.trim();
    }
    const res = await httpClient.post('/ai/suggest-explanation', payload);
    return res.data.data.proposal;
  },

  async improveExplanation({ explanationId, instruction }) {
    // docs/api-contract.md §8.2: Proposal-only, does not mutate DB
    const payload = { explanationId };
    if (instruction && instruction.trim()) {
      payload.instruction = instruction.trim();
    }
    const res = await httpClient.post('/ai/improve-explanation', payload);
    return res.data.data.proposal;
  },
};
