export function toExplanationDto(explanation) {
  return {
    id: String(explanation._id ?? explanation.id),
    experimentId: String(explanation.experimentId),
    title: explanation.title,
    content: explanation.content,
    examples: Array.isArray(explanation.examples) ? explanation.examples : [],
    analogies: Array.isArray(explanation.analogies) ? explanation.analogies : [],
    teachingMethod: explanation.teachingMethod ?? '',
    sequence: typeof explanation.sequence === 'number' ? explanation.sequence : 0,
    version: typeof explanation.version === 'number' ? explanation.version : 1,
    createdAt: new Date(explanation.createdAt).toISOString(),
    updatedAt: new Date(explanation.updatedAt).toISOString(),
  };
}
