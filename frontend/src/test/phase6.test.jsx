import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { LocaleProvider } from '../i18n/LocaleContext.jsx';
import { ResultsDashboardPage } from '../pages/ResultsDashboardPage.jsx';
import { reportsApi } from '../api/reports.api.js';
import { aiApi } from '../api/ai.api.js';
import { explanationsApi } from '../api/explanations.api.js';
import { ApiError } from '../api/client.js';

vi.mock('../api/reports.api.js', () => ({
  reportsApi: {
    getReport: vi.fn(),
    getRunResults: vi.fn(),
  },
}));

vi.mock('../api/ai.api.js', () => ({
  aiApi: {
    suggestExplanation: vi.fn(),
    improveExplanation: vi.fn(),
  },
}));

vi.mock('../api/explanations.api.js', () => ({
  explanationsApi: {
    update: vi.fn(),
  },
}));

const RUN_ID = '675c00000000000000000601';
const EXPERIMENT_ID = '675c00000000000000000001';
const EXP_1_ID = '675c00000000000000000101';
const EXP_2_ID = '675c00000000000000000102';
const LEARNER_1_ID = '675c00000000000000000201';
const LEARNER_2_ID = '675c00000000000000000202';

const MOCK_REPORT = {
  id: '675c00000000000000000701',
  runId: RUN_ID,
  experimentId: EXPERIMENT_ID,
  runNumber: 1,
  experimentTitle: 'Refraction Full Lab',
  concept: 'Refraction of light',
  subject: 'Physics',
  educationLevel: 'High School',
  overallResults: {
    explanationsTested: 2,
    learnersParticipated: 2,
    bestExplanationId: EXP_1_ID,
    bestExplanationTitle: 'Analogy Explanation',
    bestExplanationOverallScore: 84,
    averageUnderstandingScore: 81,
    averageApplicationScore: 73,
    averageConceptDistinctionScore: 76,
    averageTransferScore: 71,
    averageOverallScore: 78,
    keyFindings: ['Analogy Explanation outperformed Formal Law on transfer items.'],
  },
  explanationComparisons: [
    {
      explanationId: EXP_1_ID,
      title: 'Analogy Explanation',
      sequence: 1,
      version: 1,
      understandingScore: 88,
      applicationScore: 80,
      conceptDistinctionScore: 82,
      transferScore: 79,
      reasoningQualityScore: 81,
      answerCorrectnessScore: 84,
      overallPerformance: 84,
    },
    {
      explanationId: EXP_2_ID,
      title: 'Formal Law Explanation',
      sequence: 2,
      version: 1,
      understandingScore: 74,
      applicationScore: 66,
      conceptDistinctionScore: 70,
      transferScore: 63,
      reasoningQualityScore: 72,
      answerCorrectnessScore: 72,
      overallPerformance: 72,
    },
  ],
  explanationAnalyses: [
    {
      explanationId: EXP_1_ID,
      title: 'Analogy Explanation',
      strengths: ['Real-world car-wheel analogy clarified speed change.'],
      weaknesses: ['Could strengthen formal angle-calculation practice.'],
      supportingElements: ['Concrete mud-wheel analogy'],
      difficultyElements: ['Abstract symbolic transfer'],
      resultingMisconceptions: ['Minor confusion with total internal reflection'],
      benefitedLearnerProfiles: ['Synthetic Learner Beta (Analogy learner)'],
      strugglingLearnerProfiles: [],
    },
  ],
  learnerComparisons: [
    {
      learnerId: LEARNER_1_ID,
      learnerName: 'Synthetic Learner Alpha',
      cognitiveProfile: 'Stepwise reasoner',
      bestExplanationId: EXP_1_ID,
      bestExplanationTitle: 'Analogy Explanation',
      bestOverallScore: 82,
      outcomesByExplanation: [
        {
          explanationId: EXP_1_ID,
          explanationTitle: 'Analogy Explanation',
          understandingLevel: 86,
          applicationLevel: 78,
          conceptDistinctionLevel: 80,
          transferLevel: 76,
          overallScore: 82,
        },
        {
          explanationId: EXP_2_ID,
          explanationTitle: 'Formal Law Explanation',
          understandingLevel: 75,
          applicationLevel: 68,
          conceptDistinctionLevel: 71,
          transferLevel: 64,
          overallScore: 73,
        },
      ],
      understoodConcepts: ['Speed changes across media'],
      misunderstoodConcepts: ['Normal line reference angle'],
      errorsMade: ['Measured angle from surface instead of normal'],
      differenceExplanation:
        'Alpha scored higher with Analogy Explanation because gradual intuition preceded formulas.',
    },
    {
      learnerId: LEARNER_2_ID,
      learnerName: 'Synthetic Learner Beta',
      cognitiveProfile: 'Analogy learner',
      bestExplanationId: EXP_1_ID,
      bestExplanationTitle: 'Analogy Explanation',
      bestOverallScore: 86,
      outcomesByExplanation: [
        {
          explanationId: EXP_1_ID,
          explanationTitle: 'Analogy Explanation',
          understandingLevel: 90,
          applicationLevel: 82,
          conceptDistinctionLevel: 84,
          transferLevel: 82,
          overallScore: 86,
        },
      ],
      understoodConcepts: ['Analogical bending direction'],
      misunderstoodConcepts: ['Symbolic sine ratio'],
      errorsMade: ['Omitted refractive index ratio'],
      differenceExplanation:
        'Beta strongly responded to concrete analogies before abstract formulas.',
    },
  ],
  strengths: ['Strong foundational comprehension across explanations.'],
  weaknesses: ['Transfer lagged behind recall on formal-only framing.'],
  insights: ['Real-world analogies lowered cognitive friction before formulas.'],
  recommendations: [
    {
      explanationId: EXP_2_ID,
      explanationTitle: 'Formal Law Explanation',
      title: 'Add a concrete example before Snell law',
      action: 'Introduce a bent-straw observation before writing the trigonometric equation.',
      rationale: 'Transfer score was 63/100 without concrete framing.',
      targetLearnerProfiles: ['Synthetic Learner Beta'],
      priority: 'high',
    },
  ],
  scientificCaveat:
    "Ather's results represent AI-supported educational simulations designed to support teaching decisions.",
  generatedAt: '2026-12-13T15:50:00.000Z',
};

function renderReportRoute(initialPath, locale = 'en') {
  return render(
    <LocaleProvider initialLocale={locale}>
      <MemoryRouter initialEntries={[initialPath]}>
        <Routes>
          <Route path="/runs/:runId/results" element={<ResultsDashboardPage />} />
          <Route path="/runs/:runId/comparison" element={<ResultsDashboardPage section="comparison" />} />
          <Route path="/runs/:runId/learners/:learnerId" element={<ResultsDashboardPage section="learners" />} />
          <Route path="/runs/:runId/recommendations" element={<ResultsDashboardPage section="recommendations" />} />
        </Routes>
      </MemoryRouter>
    </LocaleProvider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('Phase 6 Frontend — Results Dashboard, Comparison, Learner Analysis & Teacher-Controlled Recommendations (P6-TEST-03)', () => {
  it('renders Results Dashboard with summary metrics, accessible chart + table, grounded insights, and scientific caveat', async () => {
    reportsApi.getReport.mockResolvedValueOnce(MOCK_REPORT);
    renderReportRoute(`/runs/${RUN_ID}/results`, 'en');

    expect(await screen.findByText('Refraction Full Lab')).toBeInTheDocument();
    expect(screen.getByText('81/100')).toBeInTheDocument();
    expect(screen.getByText('73/100')).toBeInTheDocument();
    expect(
      screen.getByText('Analogy Explanation outperformed Formal Law on transfer items.')
    ).toBeInTheDocument();
    const chart = screen.getByRole('table', { name: 'Explanation comparison table' });
    expect(chart).toHaveTextContent('84%');
    await userEvent.setup().selectOptions(screen.getByRole('combobox', { name: 'Metric' }), 'transferScore');
    expect(chart).toHaveTextContent('79%');
    expect(chart).toHaveTextContent('63%');
    expect(reportsApi.getReport).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Scientific caveat/i)).toBeInTheDocument();
  });

  it('withholds report cleanly on 409 RUN_NOT_COMPLETE and links back to processing', async () => {
    reportsApi.getReport.mockRejectedValueOnce(
      new ApiError({
        status: 409,
        code: 'RUN_NOT_COMPLETE',
        message: 'Not complete yet.',
      })
    );
    renderReportRoute(`/runs/${RUN_ID}/results`, 'en');

    expect(await screen.findByText('Report not ready yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to run processing' })).toHaveAttribute(
      'href',
      `/runs/${RUN_ID}`
    );
  });

  it('renders Explanation Comparison and interactive Learner Analysis views', async () => {
    const user = userEvent.setup();
    reportsApi.getReport.mockResolvedValue(MOCK_REPORT);

    renderReportRoute(`/runs/${RUN_ID}/comparison`, 'en');
    expect(await screen.findByText('Detailed analysis by explanation')).toBeInTheDocument();
    expect(screen.getByText('Real-world car-wheel analogy clarified speed change.')).toBeInTheDocument();

    // Reveal learner evidence without loading another page.
    await user.click(screen.getByRole('link', { name: 'Learner analysis' }));
    expect(
      await screen.findByText(
        /Alpha scored higher with Analogy Explanation because gradual intuition preceded formulas/i
      )
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Synthetic Learner Beta' }));
    expect(reportsApi.getReport).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByText(/Beta strongly responded to concrete analogies before abstract formulas/i)
    ).toBeInTheDocument();
  });

  it('requires explicit teacher approval before saving an AI improvement proposal and supports Arabic RTL', async () => {
    const user = userEvent.setup();
    reportsApi.getReport.mockResolvedValueOnce(MOCK_REPORT);
    aiApi.improveExplanation.mockResolvedValueOnce({
      title: 'Formal Law Explanation (Proposed Revision)',
      content: 'Start with a bent straw in water before introducing Snell law.',
      examples: ['Bent straw in glass'],
      analogies: ['Wheels hitting mud'],
    });
    explanationsApi.update.mockResolvedValueOnce({ id: EXP_2_ID, version: 2 });

    renderReportRoute(`/runs/${RUN_ID}/recommendations`, 'ar');

    expect(await screen.findByText('توصيات تحسين الشروحات')).toBeInTheDocument();
    expect(document.documentElement.getAttribute('dir')).toBe('rtl');

    // Request AI proposal -> preview renders, NO mutation yet!
    await user.click(
      screen.getByRole('button', { name: 'اقتراح نسخة محسّنة بالذكاء الاصطناعي' })
    );
    expect(
      await screen.findByText('Formal Law Explanation (Proposed Revision)')
    ).toBeInTheDocument();
    expect(explanationsApi.update).not.toHaveBeenCalled();

    // Teacher explicitly approves & saves -> PUT /explanations/:id executes
    await user.click(screen.getByRole('button', { name: 'اعتماد وحفظ التعديل' }));
    expect(explanationsApi.update).toHaveBeenCalledWith(EXP_2_ID, {
      title: 'Formal Law Explanation (Proposed Revision)',
      content: 'Start with a bent straw in water before introducing Snell law.',
      examples: ['Bent straw in glass'],
      analogies: ['Wheels hitting mud'],
    });
    expect(
      await screen.findByText(/تم حفظ التعديل المعتمد كإصدار جديد/)
    ).toBeInTheDocument();
  });
});
