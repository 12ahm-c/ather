// Fictional learner archetypes based on cahier_charge.md §5.5.
// Product owner authorized these catalogue records on 2026-12-14.
export const learnerCatalogueSeed = [
  {
    name: 'Maya', avatar: 'triangle', description: 'Learns through analogies',
    cognitiveProfile: 'Connects new ideas to familiar real-world experiences.',
    initialKnowledge: 'Recognizes familiar examples; needs support with abstract definitions.',
    strengths: ['Connects ideas to experience', 'Explains concepts in her own words'],
    weaknesses: ['May overextend an analogy', 'Needs support transferring from concrete examples to abstractions'],
    commonMisconceptions: ['Assumes an analogy matches the concept in every detail'],
    learningBehavior: 'Engages with relatable examples and asks how ideas connect to everyday situations.',
    responsePatterns: 'Understands familiar contexts and may need prompting to transfer ideas to a new context.', isActive: true,
  },
  {
    name: 'Omar', avatar: 'layers', description: 'Needs step-by-step guidance',
    cognitiveProfile: 'Builds understanding through clearly ordered stages.',
    initialKnowledge: 'Follows procedures when each prerequisite is made explicit.',
    strengths: ['Follows worked examples', 'Notices the order of a process'],
    weaknesses: ['Loses track when many steps arrive at once', 'Needs practice choosing a method independently'],
    commonMisconceptions: ['Treats one demonstrated step order as the only valid order'],
    learningBehavior: 'Benefits from one explained step at a time and gradual release of support.',
    responsePatterns: 'Performs reliably on scaffolded tasks and less consistently when steps are omitted or rearranged.', isActive: true,
  },
  {
    name: 'Lian', avatar: 'sphere', description: 'Strong recall, weaker transfer',
    cognitiveProfile: 'Recalls definitions and practiced procedures more readily than applying them in new settings.',
    initialKnowledge: 'Can recall key terms and reproduce familiar examples.',
    strengths: ['Remembers terminology', 'Retrieves recently practiced facts'],
    weaknesses: ['Has difficulty adapting knowledge to unfamiliar problems', 'May confuse recall with deep understanding'],
    commonMisconceptions: ['Assumes a memorized rule applies unchanged in every situation'],
    learningBehavior: 'Responds quickly to recall prompts and benefits from follow-up questions about reasons and applications.',
    responsePatterns: 'Answers familiar questions accurately but may struggle to explain reasoning or solve a novel task.', isActive: true,
  },
];
