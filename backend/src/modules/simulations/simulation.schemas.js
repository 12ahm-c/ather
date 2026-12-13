import { z } from 'zod';

const nonEmptyTrimmedString = z.string().trim().min(1).max(2000);
const optionalTrimmedString = z.string().trim().max(2000).default('');

export const explanationAnalysisItemSchema = z.object({
  explanationId: z.string().trim().min(1),
  title: nonEmptyTrimmedString,
  coreClaims: z.array(nonEmptyTrimmedString).min(1).max(20),
  pedagogicalApproach: optionalTrimmedString,
  potentialFrictionPoints: z.array(nonEmptyTrimmedString).max(20).default([]),
});

export const conceptAnalysisOutputSchema = z.object({
  keyIdeas: z.array(nonEmptyTrimmedString).min(1).max(25),
  requiredInformation: z.array(nonEmptyTrimmedString).max(25).default([]),
  targetSkills: z.array(nonEmptyTrimmedString).max(25).default([]),
  relatedConcepts: z.array(nonEmptyTrimmedString).max(25).default([]),
  evaluationCriteria: z.array(nonEmptyTrimmedString).min(1).max(20),
  explanationAnalyses: z.array(explanationAnalysisItemSchema).min(1),
});

export const learningStepOutputSchema = z.object({
  stage: nonEmptyTrimmedString,
  observation: nonEmptyTrimmedString,
});

export const misconceptionOutputSchema = z.object({
  concept: nonEmptyTrimmedString,
  description: nonEmptyTrimmedString,
  triggerInExplanation: optionalTrimmedString,
});

export const keyIdeaUnderstandingOutputSchema = z.object({
  idea: nonEmptyTrimmedString,
  level: z.enum(['strong', 'partial', 'weak', 'none']),
  evidence: optionalTrimmedString,
});

export const learnerSimulationOutputSchema = z.object({
  learningProcess: z.array(learningStepOutputSchema).min(1).max(15),
  understoodConcepts: z.array(nonEmptyTrimmedString).max(30).default([]),
  misunderstoodConcepts: z.array(nonEmptyTrimmedString).max(30).default([]),
  misconceptions: z.array(misconceptionOutputSchema).max(20).default([]),
  errorsMade: z.array(nonEmptyTrimmedString).max(25).default([]),
  keyIdeaUnderstanding: z.array(keyIdeaUnderstandingOutputSchema).min(1).max(25),
  ideaConnections: nonEmptyTrimmedString,
  theoryToApplicationTransition: nonEmptyTrimmedString,
  groundedRationale: nonEmptyTrimmedString,
});
