export function toVirtualLearnerDto(learner) {
  return {
    id: String(learner._id ?? learner.id),
    name: learner.name,
    avatar: learner.avatar ?? '',
    description: learner.description ?? '',
    cognitiveProfile: learner.cognitiveProfile ?? '',
    initialKnowledge: learner.initialKnowledge ?? '',
    strengths: Array.isArray(learner.strengths) ? [...learner.strengths] : [],
    weaknesses: Array.isArray(learner.weaknesses) ? [...learner.weaknesses] : [],
    commonMisconceptions: Array.isArray(learner.commonMisconceptions)
      ? [...learner.commonMisconceptions]
      : [],
    learningBehavior: learner.learningBehavior ?? '',
    responsePatterns: learner.responsePatterns ?? '',
  };
}
