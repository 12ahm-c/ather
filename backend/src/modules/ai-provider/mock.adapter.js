import { aiProviderError } from '../../shared/errors/app-error.js';

function buildMockConceptAnalysis(input) {
  const experiment = input?.experimentSnapshot ?? {};
  const explanations = Array.isArray(input?.explanationSnapshots) ? input.explanationSnapshots : [];
  const concept = experiment.concept || 'Target concept';
  const objectives =
    Array.isArray(experiment.learningObjectives) && experiment.learningObjectives.length > 0
      ? experiment.learningObjectives
      : [`Understand ${concept}`];
  const prerequisites = Array.isArray(experiment.prerequisites) ? experiment.prerequisites : [];

  return {
    keyIdeas: [
      `Core definition of ${concept}`,
      ...objectives.slice(0, 3).map((obj) => `Operational grasp of: ${obj}`),
    ],
    requiredInformation: [
      `Foundational framing of ${concept} in ${experiment.subject || 'the subject'}`,
      ...prerequisites.slice(0, 3).map((pre) => `Prerequisite link: ${pre}`),
    ],
    targetSkills: objectives.map((obj) => `Demonstrate: ${obj}`),
    relatedConcepts: [
      `${experiment.subject || 'Domain'} fundamentals related to ${concept}`,
      ...prerequisites.slice(0, 2),
    ],
    evaluationCriteria: [
      'Accuracy of conceptual definition',
      'Ability to apply the concept to a novel problem',
      'Distinction from closely related misconceptions',
      'Clarity of reasoning connecting steps',
    ],
    explanationAnalyses: explanations.map((exp) => ({
      explanationId: String(exp.explanationId),
      title: exp.title,
      coreClaims: [
        `Presents "${exp.title}" for ${concept}`,
        ...(Array.isArray(exp.examples) && exp.examples.length > 0
          ? [`Uses ${exp.examples.length} worked example(s)`]
          : ['Relies primarily on narrative exposition']),
      ],
      pedagogicalApproach: exp.teachingMethod || 'Structured explanation',
      potentialFrictionPoints: [
        ...(Array.isArray(exp.examples) && exp.examples.length === 0
          ? ['Limited concrete examples for transfer']
          : []),
        ...(Array.isArray(exp.analogies) && exp.analogies.length === 0
          ? ['No explicit analogy bridging prior intuition']
          : []),
        'Transition from conceptual framing to independent application',
      ],
    })),
  };
}

function buildMockLearnerSimulation(input) {
  const experiment = input?.experimentSnapshot ?? {};
  const explanation = input?.explanationSnapshot ?? {};
  const learner = input?.learnerSnapshot ?? {};
  const analysis = input?.conceptAnalysis ?? {};

  const concept = experiment.concept || 'Target concept';
  const keyIdeas =
    Array.isArray(analysis.keyIdeas) && analysis.keyIdeas.length > 0
      ? analysis.keyIdeas
      : [`Core definition of ${concept}`];

  const hasExamples = Array.isArray(explanation.examples) && explanation.examples.length > 0;
  const hasAnalogies = Array.isArray(explanation.analogies) && explanation.analogies.length > 0;
  const weakness = learner.weaknesses?.[0] || 'Transferring abstract rules to unfamiliar cases';
  const strength = learner.strengths?.[0] || 'Recognizing structured patterns';
  const commonMisconception =
    learner.commonMisconceptions?.[0] || `Overgeneralizing an isolated part of ${concept}`;

  const understoodConcepts = [keyIdeas[0]];
  if (hasExamples || hasAnalogies) {
    understoodConcepts.push(
      `Concrete framing in "${explanation.title}" aligns with learner strength (${strength}).`
    );
  }

  const misunderstoodConcepts = [
    hasExamples
      ? `Generalizing "${explanation.title}" beyond the illustrated case due to: ${weakness}.`
      : `Translating abstract statements in "${explanation.title}" into concrete steps (${weakness}).`,
  ];

  return {
    learningProcess: [
      {
        stage: 'Initial reception',
        observation: `${learner.name} approached "${explanation.title}" from baseline "${learner.initialKnowledge || 'defined baseline'}" using behavior "${learner.learningBehavior || 'standard processing'}".`,
      },
      {
        stage: 'Meaning construction',
        observation: hasAnalogies
          ? `Connected analogies in "${explanation.title}" to familiar cues while testing ${concept}.`
          : `Parsed the explanation text directly with strength in "${strength}".`,
      },
      {
        stage: 'Consolidation & friction',
        observation: `Encountered friction around "${weakness}" when extending ${concept} to novel situations.`,
      },
    ],
    understoodConcepts,
    misunderstoodConcepts,
    misconceptions: [
      {
        concept,
        description: commonMisconception,
        triggerInExplanation: `Interaction between "${explanation.title}" and learner trait "${learner.cognitiveProfile || 'profile baseline'}".`,
      },
    ],
    errorsMade: [
      `Incomplete step justification when moving beyond the stated text of "${explanation.title}".`,
    ],
    keyIdeaUnderstanding: keyIdeas.slice(0, 4).map((idea, idx) => ({
      idea,
      level: idx === 0 ? 'strong' : hasExamples || hasAnalogies ? 'partial' : 'weak',
      evidence: `Grounded in "${explanation.title}" and learner profile "${learner.cognitiveProfile || learner.name}".`,
    })),
    ideaConnections: hasAnalogies
      ? `Linked ${concept} to analogies provided in "${explanation.title}", though abstract transfer remains partial.`
      : `Formed local links between definitions in "${explanation.title}" without broad cross-context bridges.`,
    theoryToApplicationTransition: hasExamples
      ? `Moderate transition supported by explicit examples in "${explanation.title}", limited by "${weakness}".`
      : `Constrained transition from theory to application because "${explanation.title}" offers limited worked practice.`,
    groundedRationale: `Synthetic mock simulation for ${learner.name} on "${explanation.title}" (${concept}): grounded solely in this explanation snapshot, defined objectives, and fixed learner baseline without cross-explanation carryover.`,
  };
}

function buildMockAssessmentGeneration(input) {
  const experiment = input?.experimentSnapshot ?? {};
  const explanations = Array.isArray(input?.explanationSnapshots) ? input.explanationSnapshots : [];
  const conceptAnalysis = input?.conceptAnalysis ?? {};

  const concept = experiment.concept || 'Target concept';
  const objectives =
    Array.isArray(experiment.learningObjectives) && experiment.learningObjectives.length > 0
      ? experiment.learningObjectives
      : [`Understand and apply ${concept}`];
  const evaluationCriteria =
    Array.isArray(conceptAnalysis.evaluationCriteria) &&
    conceptAnalysis.evaluationCriteria.length > 0
      ? conceptAnalysis.evaluationCriteria
      : [
          'Answer correctness',
          'Conceptual understanding',
          'Correctness of application',
          'Quality of reasoning',
          'Ability to distinguish between concepts',
        ];

  const blueprintSpecs = [
    {
      suffix: 'q1',
      type: 'concept_understanding',
      difficulty: 'foundational',
      frame: (variant) =>
        `[Variant ${variant}] Explain in your own words the core mechanism behind ${concept}.`,
      focus: `Core conceptual meaning of ${concept}`,
    },
    {
      suffix: 'q2',
      type: 'recall_comprehension',
      difficulty: 'foundational',
      frame: (variant) =>
        `[Variant ${variant}] Identify the key conditions required for ${concept} to occur.`,
      focus: `Key components and conditions of ${concept}`,
    },
    {
      suffix: 'q3',
      type: 'concept_distinction',
      difficulty: 'intermediate',
      frame: (variant) =>
        `[Variant ${variant}] Distinguish ${concept} from a closely related concept students commonly confuse with it.`,
      focus: `Clear boundary between ${concept} and related concepts`,
    },
    {
      suffix: 'q4',
      type: 'error_detection_correction',
      difficulty: 'intermediate',
      frame: (variant) =>
        `[Variant ${variant}] A student claims an oversimplified rule for ${concept}. Spot the error and correct it.`,
      focus: `Detecting and correcting misconceptions about ${concept}`,
    },
    {
      suffix: 'q5',
      type: 'application_new_context',
      difficulty: 'transfer',
      frame: (variant) =>
        `[Variant ${variant}] Apply ${concept} to an unfamiliar real-world scenario and predict the outcome.`,
      focus: `Transfer of ${concept} to a novel scenario`,
    },
    {
      suffix: 'q6',
      type: 'reasoning_connection',
      difficulty: 'transfer',
      frame: (variant) =>
        `[Variant ${variant}] Justify step by step how the principles of ${concept} connect to solve a multi-step problem.`,
      focus: `Structured reasoning linking causes and outcomes in ${concept}`,
    },
  ];

  return {
    sharedObjectives: objectives,
    evaluationCriteria,
    setsByExplanation: explanations.map((exp, expIdx) => {
      const variantLabel = String.fromCharCode(65 + (expIdx % 26));
      return {
        explanationId: String(exp.explanationId),
        questions: blueprintSpecs.map((spec, qIdx) => ({
          questionId: `${spec.suffix}-${variantLabel}`,
          type: spec.type,
          objective: objectives[qIdx % objectives.length],
          difficulty: spec.difficulty,
          prompt: spec.frame(variantLabel),
          expectedFocus: spec.focus,
        })),
      };
    }),
  };
}

function buildMockLearnerAnswers(input) {
  const learner = input?.learnerSnapshot ?? {};
  const simulation = input?.simulation ?? {};
  const questions = Array.isArray(input?.questions) ? input.questions : [];

  const understood = Array.isArray(simulation.understoodConcepts)
    ? simulation.understoodConcepts
    : [];
  const misunderstood = Array.isArray(simulation.misunderstoodConcepts)
    ? simulation.misunderstoodConcepts
    : [];
  const misconceptions = Array.isArray(simulation.misconceptions)
    ? simulation.misconceptions
    : [];
  const keyIdeaRatings = Array.isArray(simulation.simulationOutput?.keyIdeaUnderstanding)
    ? simulation.simulationOutput.keyIdeaUnderstanding
    : [];

  const strongOrPartialCount = keyIdeaRatings.filter(
    (item) => item.level === 'strong' || item.level === 'partial'
  ).length;
  const hasStrongGrasp = understood.length >= 2 && strongOrPartialCount >= 2;
  const primaryMisconception =
    misconceptions[0]?.description ||
    misunderstood[0] ||
    'Uncertain boundary when generalizing beyond the provided framing.';

  return {
    answers: questions.map((question) => {
      const isFoundational = question.difficulty === 'foundational';
      const isTransfer = question.difficulty === 'transfer';

      if (isFoundational) {
        return {
          questionId: question.questionId,
          responseText: `Based on what I learned (${understood[0] || 'the core definition'}), ${learner.name} explains: ${question.expectedFocus || question.objective}.`,
          groundedKnowledgeUsed: understood.slice(0, 2),
          reflectsMisconception: false,
          confidenceLevel: hasStrongGrasp ? 'high' : 'medium',
        };
      }

      if (isTransfer && !hasStrongGrasp) {
        return {
          questionId: question.questionId,
          responseText: `${learner.name} attempts to apply the idea but falls back on a partial assumption: ${primaryMisconception}`,
          groundedKnowledgeUsed: understood.slice(0, 1),
          reflectsMisconception: true,
          confidenceLevel: 'low',
        };
      }

      return {
        questionId: question.questionId,
        responseText: hasStrongGrasp
          ? `${learner.name} connects "${understood.join('; ')}" to address "${question.objective}", with minor hesitation around "${misunderstood[0] || 'edge cases'}".`
          : `${learner.name} partially addresses "${question.objective}" while showing confusion tied to: ${primaryMisconception}`,
        groundedKnowledgeUsed: understood.slice(0, 2),
        reflectsMisconception: !hasStrongGrasp,
        confidenceLevel: hasStrongGrasp ? 'medium' : 'low',
      };
    }),
  };
}

function buildMockAssessmentGrading(input) {
  const questions = Array.isArray(input?.questions) ? input.questions : [];
  const answers = Array.isArray(input?.answers) ? input.answers : [];
  const answerById = new Map(answers.map((a) => [a.questionId, a]));

  const perQuestion = questions.map((q) => {
    const ans = answerById.get(q.questionId);
    const reflectsMisconception = Boolean(ans?.reflectsMisconception);
    const confidence = ans?.confidenceLevel ?? 'medium';

    let score = 70;
    let correctness = 'partial';
    if (!reflectsMisconception && confidence === 'high') {
      score = 92;
      correctness = 'correct';
    } else if (!reflectsMisconception && confidence === 'medium') {
      score = 78;
      correctness = 'partial';
    } else if (reflectsMisconception && confidence === 'low') {
      score = 42;
      correctness = 'incorrect';
    } else {
      score = 55;
      correctness = 'partial';
    }

    return {
      questionId: q.questionId,
      score,
      correctness,
      rationale: reflectsMisconception
        ? `Answer reflected a simulated misconception on ${q.type} (${q.difficulty}).`
        : `Answer demonstrated grounded recall/understanding on ${q.type} (${q.difficulty}).`,
    };
  });

  const avgOf = (predicate, fallback) => {
    const subset = questions
      .filter(predicate)
      .map((q) => perQuestion.find((p) => p.questionId === q.questionId)?.score)
      .filter((s) => typeof s === 'number');
    if (subset.length === 0) return fallback;
    return Math.round(subset.reduce((sum, val) => sum + val, 0) / subset.length);
  };

  const overall =
    perQuestion.length > 0
      ? Math.round(perQuestion.reduce((sum, item) => sum + item.score, 0) / perQuestion.length)
      : 0;

  const conceptualUnderstanding = avgOf(
    (q) => q.type === 'concept_understanding' || q.type === 'recall_comprehension',
    overall
  );
  const applicationCorrectness = avgOf(
    (q) => q.type === 'application_new_context',
    overall
  );
  const conceptDistinction = avgOf(
    (q) => q.type === 'concept_distinction' || q.type === 'error_detection_correction',
    overall
  );
  const reasoningQuality = avgOf(
    (q) => q.type === 'reasoning_connection',
    overall
  );
  const transferScore = avgOf((q) => q.difficulty === 'transfer', applicationCorrectness);
  const answerCorrectness = overall;

  const misconceptionItems = answers.filter((a) => a.reflectsMisconception);

  return {
    scores: {
      overall,
      answerCorrectness,
      conceptualUnderstanding,
      applicationCorrectness,
      reasoningQuality,
      conceptDistinction,
      transferScore,
      perQuestion,
    },
    feedback: {
      summary: `Graded ${perQuestion.length} standardized assessment items with an overall rubric score of ${overall}/100.`,
      strengths: [
        `Strongest performance on foundational understanding (${conceptualUnderstanding}/100).`,
      ],
      weaknesses: [
        `Greatest opportunity for improvement on transfer/application (${transferScore}/100).`,
      ],
      misconceptionNotes:
        misconceptionItems.length > 0
          ? [
              `${misconceptionItems.length} item(s) reflected misconceptions retained from the simulated learning state.`,
            ]
          : ['No active misconceptions surfaced in the graded answers.'],
      groundedRationale:
        'Scores are derived strictly from the standardized five-criterion rubric applied to the constrained learner answers.',
    },
  };
}

function buildMockReportAnalysis(input) {
  const experiment = input?.experimentSnapshot ?? {};
  const comparisons = Array.isArray(input?.explanationComparisons)
    ? input.explanationComparisons
    : [];
  const learnerSummaries = Array.isArray(input?.learnerComparisons)
    ? input.learnerComparisons
    : [];
  const overall = input?.overallResults ?? {};

  const best = comparisons.find(
    (c) => String(c.explanationId) === String(overall.bestExplanationId)
  ) ?? comparisons[0];

  const keyFindings = [
    best
      ? `"${best.title}" achieved the highest overall simulated performance (${best.overallPerformance}/100) across ${overall.learnersParticipated ?? learnerSummaries.length} virtual learner profile(s).`
      : `Analyzed ${comparisons.length} explanation(s) across ${learnerSummaries.length} virtual learner profile(s).`,
    `Average understanding score reached ${overall.averageUnderstandingScore ?? 0}/100 while average application score reached ${overall.averageApplicationScore ?? 0}/100.`,
  ];

  const insights = comparisons.map(
    (comp) =>
      `"${comp.title}" scored ${comp.understandingScore}/100 in understanding and ${comp.transferScore}/100 in transfer, reflecting how its structure and examples interacted with learner profiles.`
  );

  const explanationAnalyses = comparisons.map((comp) => {
    const benefited = learnerSummaries
      .filter((l) => String(l.bestExplanationId) === String(comp.explanationId))
      .map((l) => `${l.learnerName} (${l.cognitiveProfile || 'profile'})`);
    const struggling = learnerSummaries
      .filter((l) => {
        const outcome = (l.outcomesByExplanation ?? []).find(
          (o) => String(o.explanationId) === String(comp.explanationId)
        );
        return outcome && outcome.overallScore < 70;
      })
      .map((l) => `${l.learnerName} (${l.cognitiveProfile || 'profile'})`);

    return {
      explanationId: String(comp.explanationId),
      strengths: [
        `Achieved ${comp.understandingScore}/100 conceptual understanding on "${experiment.concept || 'the concept'}".`,
      ],
      weaknesses: [
        comp.transferScore < 75
          ? `Lower knowledge transfer (${comp.transferScore}/100) when learners faced unfamiliar application scenarios.`
          : `Minor reasoning gaps remained on multi-step boundary cases.`,
      ],
      supportingElements: [
        `Clear framing of core definitions in "${comp.title}".`,
      ],
      difficultyElements: [
        `Transition from initial concept exposure to independent novel-context application.`,
      ],
      resultingMisconceptions: [
        `Residual boundary confusion observed in simulated learner assessment items.`,
      ],
      benefitedLearnerProfiles:
        benefited.length > 0 ? benefited : learnerSummaries.slice(0, 1).map((l) => l.learnerName),
      strugglingLearnerProfiles: struggling,
    };
  });

  const learnerDifferenceExplanations = learnerSummaries.map((learner) => ({
    learnerId: String(learner.learnerId),
    differenceExplanation: learner.bestExplanationTitle
      ? `${learner.learnerName} (${learner.cognitiveProfile || 'defined profile'}) performed best with "${learner.bestExplanationTitle}" (${learner.bestOverallScore}/100) because its presentation aligned more closely with their cognitive strengths while reducing friction on their weaknesses.`
      : `${learner.learnerName}'s outcomes reflect how each explanation addressed their baseline weaknesses and misconceptions.`,
  }));

  const recommendations = comparisons.map((comp) => ({
    explanationId: String(comp.explanationId),
    title: `Strengthen applied transfer in "${comp.title}"`,
    action:
      'Add a concrete real-world example before formal definitions, clarify boundaries with commonly confused concepts, and include a guided novel-context practice step.',
    rationale: `Grounded in simulated transfer score (${comp.transferScore}/100) and concept distinction score (${comp.conceptDistinctionScore}/100) for "${comp.title}".`,
    targetLearnerProfiles: learnerSummaries.map((l) => l.learnerName),
    priority: comp.overallPerformance < 75 ? 'high' : 'medium',
  }));

  return {
    keyFindings,
    strengths: [
      `Consistent foundational comprehension across tested explanations of ${experiment.concept || 'the concept'}.`,
    ],
    weaknesses: [
      `Transfer and concept distinction lagged behind recall/foundational understanding for struggling profiles.`,
    ],
    insights,
    explanationAnalyses,
    learnerDifferenceExplanations,
    recommendations,
  };
}

function buildMockSuggestExplanation(input) {
  const experiment = input?.experiment ?? {};
  const objectives = Array.isArray(input?.learningObjectives)
    ? input.learningObjectives
    : experiment.learningObjectives ?? [];
  const instruction = input?.instruction ? ` Guided by teacher note: ${input.instruction}.` : '';

  return {
    title: `Stepwise Applied Approach — ${experiment.concept || 'Concept'}`,
    content: [
      `Begin with an intuitive everyday observation of ${experiment.concept || 'the concept'} before introducing formal terminology.`,
      `Address each learning objective step by step: ${objectives.join('; ')}.`,
      `Explicitly contrast ${experiment.concept || 'the concept'} with closely related ideas to prevent common misconceptions, then walk through a novel application.${instruction}`,
    ].join('\n\n'),
    examples: [
      `Worked step-by-step example demonstrating ${experiment.concept || 'the concept'} in an everyday context.`,
      `Transfer scenario applying ${experiment.concept || 'the concept'} to an unfamiliar case with explicit reasoning.`,
    ],
    analogies: [
      `Everyday physical analogy linking prior intuition to the mechanism of ${experiment.concept || 'the concept'}.`,
    ],
  };
}

function buildMockImproveExplanation(input) {
  const explanation = input?.explanation ?? {};
  const experiment = input?.experiment ?? {};
  const instruction = input?.instruction ? ` Teacher guidance incorporated: ${input.instruction}.` : '';

  return {
    title: `${explanation.title || 'Explanation'} (Proposed Revision)`,
    content: [
      `${explanation.content || ''}`,
      `--- Proposed pedagogical enhancement for ${experiment.concept || 'the concept'} ---`,
      `1. Introduce a concrete real-world example before the formal rule.`,
      `2. Highlight the exact boundary between ${experiment.concept || 'the concept'} and commonly confused concepts.`,
      `3. Close with a guided transfer check connecting theory to a new scenario.${instruction}`,
    ]
      .filter(Boolean)
      .join('\n\n'),
    examples: [
      ...(Array.isArray(explanation.examples) ? explanation.examples : []),
      `Guided bridge example connecting "${explanation.title || 'this explanation'}" to a novel problem.`,
    ],
    analogies: [
      ...(Array.isArray(explanation.analogies) ? explanation.analogies : []),
      `Intuitive everyday analogy clarifying the step where learners commonly hesitate.`,
    ],
  };
}

export function createMockAdapter({ model = 'mock-deterministic-v1' } = {}) {
  return {
    providerName: 'mock',
    modelName: model,
    async generateJson({ operation, mockInput, temperature = 0.2, maxTokens = 2048 }) {
      let data;
      if (operation === 'concept_analysis') {
        data = buildMockConceptAnalysis(mockInput);
      } else if (operation === 'learner_simulation') {
        data = buildMockLearnerSimulation(mockInput);
      } else if (operation === 'assessment_generation') {
        data = buildMockAssessmentGeneration(mockInput);
      } else if (operation === 'learner_answer_simulation') {
        data = buildMockLearnerAnswers(mockInput);
      } else if (operation === 'assessment_grading') {
        data = buildMockAssessmentGrading(mockInput);
      } else if (operation === 'report_analysis') {
        data = buildMockReportAnalysis(mockInput);
      } else if (operation === 'suggest_explanation') {
        data = buildMockSuggestExplanation(mockInput);
      } else if (operation === 'improve_explanation') {
        data = buildMockImproveExplanation(mockInput);
      } else {
        throw aiProviderError(`Unsupported AI operation: ${operation}`);
      }

      return {
        data,
        metadata: {
          provider: 'mock',
          model,
          generationSettings: {
            temperature,
            maxOutputTokens: maxTokens,
          },
          usage: {
            promptTokens: null,
            completionTokens: null,
            totalTokens: null,
          },
        },
      };
    },
  };
}
