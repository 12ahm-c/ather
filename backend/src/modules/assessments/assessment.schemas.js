import { z } from 'zod';
import { aiProviderError } from '../../shared/errors/app-error.js';
import {
  ASSESSMENT_DIFFICULTY_LEVELS,
  ASSESSMENT_QUESTION_TYPES,
} from './assessment.model.js';

const nonEmptyTrimmedString = z.string().trim().min(1).max(2000);
const optionalTrimmedString = z.string().trim().max(2000).default('');
const normalizedScore = z.number().min(0).max(100);

export const assessmentQuestionItemSchema = z.object({
  questionId: z.string().trim().min(1).max(100),
  type: z.enum(ASSESSMENT_QUESTION_TYPES),
  objective: nonEmptyTrimmedString,
  difficulty: z.enum(ASSESSMENT_DIFFICULTY_LEVELS),
  prompt: nonEmptyTrimmedString,
  expectedFocus: optionalTrimmedString,
});

export const assessmentExplanationSetSchema = z.object({
  explanationId: z.string().trim().min(1),
  questions: z.array(assessmentQuestionItemSchema).min(6).max(12),
});

export const assessmentGenerationOutputSchema = z.object({
  sharedObjectives: z.array(nonEmptyTrimmedString).min(1).max(25),
  evaluationCriteria: z.array(nonEmptyTrimmedString).min(1).max(20),
  setsByExplanation: z.array(assessmentExplanationSetSchema).min(1),
});

export const learnerAnswerItemSchema = z.object({
  questionId: z.string().trim().min(1).max(100),
  responseText: nonEmptyTrimmedString,
  groundedKnowledgeUsed: z.array(nonEmptyTrimmedString).max(15).default([]),
  reflectsMisconception: z.boolean().default(false),
  confidenceLevel: z.enum(['low', 'medium', 'high']).default('medium'),
});

export const learnerAnswersOutputSchema = z.object({
  answers: z.array(learnerAnswerItemSchema).min(1).max(20),
});

export const perQuestionGradeSchema = z.object({
  questionId: z.string().trim().min(1).max(100),
  score: normalizedScore,
  correctness: z.enum(['correct', 'partial', 'incorrect']),
  rationale: optionalTrimmedString,
});

export const assessmentGradingOutputSchema = z.object({
  scores: z.object({
    overall: normalizedScore,
    answerCorrectness: normalizedScore,
    conceptualUnderstanding: normalizedScore,
    applicationCorrectness: normalizedScore,
    reasoningQuality: normalizedScore,
    conceptDistinction: normalizedScore,
    transferScore: normalizedScore,
    perQuestion: z.array(perQuestionGradeSchema).min(1).max(20),
  }),
  feedback: z.object({
    summary: nonEmptyTrimmedString,
    strengths: z.array(nonEmptyTrimmedString).max(15).default([]),
    weaknesses: z.array(nonEmptyTrimmedString).max(15).default([]),
    misconceptionNotes: z.array(nonEmptyTrimmedString).max(15).default([]),
    groundedRationale: nonEmptyTrimmedString,
  }),
});

// Constrain generation on providers supporting strict JSON Schema.
// Zod remains authoritative for bounds and non-empty strings.
function requiredObject(properties) {
  return { type: 'object', properties, required: Object.keys(properties), additionalProperties: false };
}

const text = { type: 'string' };
const strings = { type: 'array', items: text };
export const gradingJsonSchema = requiredObject({
  scores: requiredObject({
    ...Object.fromEntries(Object.keys(assessmentGradingOutputSchema.shape.scores.shape)
      .filter(name => name !== 'perQuestion').map(name => [name, { type: 'number' }])),
    perQuestion: {
      type: 'array',
      items: requiredObject({
        questionId: text,
        score: { type: 'number' },
        correctness: { type: 'string', enum: perQuestionGradeSchema.shape.correctness.options },
        rationale: text,
      }),
    },
  }),
  feedback: requiredObject({
    summary: text, strengths: strings, weaknesses: strings, misconceptionNotes: strings, groundedRationale: text,
  }),
});

export function computeDifficultyDistribution(questions) {
  const counts = { foundational: 0, intermediate: 0, transfer: 0 };
  for (const q of questions) {
    if (counts[q.difficulty] !== undefined) {
      counts[q.difficulty] += 1;
    }
  }
  return counts;
}

/**
 * Verifies Stage 4 comparability invariants across all explanation question sets:
 * - Every explanation snapshot has a set
 * - Every set has identical question count & difficulty distribution
 * - Every set covers all 6 specified assessment types and unique questionIds
 */
export function assertComparableAssessmentSets(data, explanationSnapshots) {
  const byId = new Map(data.setsByExplanation.map((s) => [String(s.explanationId), s]));

  let referenceCount = null;
  let referenceDifficulty = null;

  const orderedSets = explanationSnapshots.map((snapshot) => {
    const idStr = String(snapshot.explanationId);
    const set = byId.get(idStr);
    if (!set) {
      throw aiProviderError('Assessment generation missed an explanation snapshot.');
    }

    const questionIds = new Set(set.questions.map((q) => q.questionId));
    if (questionIds.size !== set.questions.length) {
      throw aiProviderError('Assessment generation produced duplicate question IDs.');
    }

    const coveredTypes = new Set(set.questions.map((q) => q.type));
    for (const requiredType of ASSESSMENT_QUESTION_TYPES) {
      if (!coveredTypes.has(requiredType)) {
        throw aiProviderError('Assessment generation missed a required assessment type.');
      }
    }

    const distribution = computeDifficultyDistribution(set.questions);
    if (referenceCount === null) {
      referenceCount = set.questions.length;
      referenceDifficulty = distribution;
    } else if (
      set.questions.length !== referenceCount ||
      distribution.foundational !== referenceDifficulty.foundational ||
      distribution.intermediate !== referenceDifficulty.intermediate ||
      distribution.transfer !== referenceDifficulty.transfer
    ) {
      throw aiProviderError(
        'Assessment generation produced non-comparable difficulty distributions across explanations.'
      );
    }

    return {
      explanationId: idStr,
      questions: set.questions,
    };
  });

  return {
    orderedSets,
    difficultyDistribution: referenceDifficulty ?? {
      foundational: 0,
      intermediate: 0,
      transfer: 0,
    },
  };
}
