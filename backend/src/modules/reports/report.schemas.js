import { z } from 'zod';

const nonEmptyTrimmedString = z.string().trim().min(1).max(2000);

export const explanationAnalysisSynthesisSchema = z.object({
  explanationId: z.string().trim().min(1),
  strengths: z.array(nonEmptyTrimmedString).min(1).max(12),
  weaknesses: z.array(nonEmptyTrimmedString).max(12).default([]),
  supportingElements: z.array(nonEmptyTrimmedString).max(12).default([]),
  difficultyElements: z.array(nonEmptyTrimmedString).max(12).default([]),
  resultingMisconceptions: z.array(nonEmptyTrimmedString).max(12).default([]),
  benefitedLearnerProfiles: z.array(nonEmptyTrimmedString).max(12).default([]),
  strugglingLearnerProfiles: z.array(nonEmptyTrimmedString).max(12).default([]),
});

export const learnerDifferenceSynthesisSchema = z.object({
  learnerId: z.string().trim().min(1),
  differenceExplanation: nonEmptyTrimmedString,
});

export const recommendationSynthesisSchema = z.object({
  explanationId: z.string().trim().min(1).nullable().default(null),
  title: nonEmptyTrimmedString,
  action: nonEmptyTrimmedString,
  rationale: nonEmptyTrimmedString,
  targetLearnerProfiles: z.array(nonEmptyTrimmedString).max(12).default([]),
  priority: z.enum(['high', 'medium', 'low']).default('medium'),
});

export const reportSynthesisOutputSchema = z.object({
  keyFindings: z.array(nonEmptyTrimmedString).min(1).max(15),
  strengths: z.array(nonEmptyTrimmedString).min(1).max(15),
  weaknesses: z.array(nonEmptyTrimmedString).max(15).default([]),
  insights: z.array(nonEmptyTrimmedString).min(1).max(15),
  explanationAnalyses: z.array(explanationAnalysisSynthesisSchema).min(1),
  learnerDifferenceExplanations: z.array(learnerDifferenceSynthesisSchema).min(1),
  recommendations: z.array(recommendationSynthesisSchema).min(1).max(20),
});
