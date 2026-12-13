import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../App.jsx';
import { AuthProvider } from '../auth/AuthContext.jsx';
import { LocaleProvider } from '../i18n/LocaleContext.jsx';
import { setStoredCredential, clearStoredCredential } from '../auth/token-storage.js';
import { authApi } from '../api/auth.api.js';
import { usersApi } from '../api/users.api.js';
import { experimentsApi } from '../api/experiments.api.js';
import { explanationsApi } from '../api/explanations.api.js';
import { learnersApi } from '../api/learners.api.js';
import { runsApi } from '../api/runs.api.js';
import { reportsApi } from '../api/reports.api.js';

vi.mock('../api/auth.api.js', () => ({
  authApi: {
    register: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
    me: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
  },
}));

vi.mock('../api/users.api.js', () => ({
  usersApi: {
    getProfile: vi.fn(),
    updateProfile: vi.fn(),
  },
}));

vi.mock('../api/experiments.api.js', () => ({
  experimentsApi: {
    list: vi.fn(),
    create: vi.fn(),
    getById: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    copy: vi.fn(),
  },
}));

vi.mock('../api/explanations.api.js', () => ({
  explanationsApi: {
    listByExperiment: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    duplicate: vi.fn(),
  },
}));

vi.mock('../api/learners.api.js', () => ({
  learnersApi: {
    list: vi.fn(),
    getById: vi.fn(),
    getSuggestedGroup: vi.fn(),
  },
}));

vi.mock('../api/runs.api.js', () => ({
  runsApi: {
    startRun: vi.fn(),
    getStatus: vi.fn(),
    retryRun: vi.fn(),
  },
}));

vi.mock('../api/reports.api.js', () => ({
  reportsApi: {
    getReport: vi.fn(),
    getRunResults: vi.fn(),
  },
}));

const TEACHER = {
  id: '675c1234567890abcdef1234',
  fullName: 'Dr. Layla Mansour',
  email: 'layla@example.test',
  subject: 'Physics',
  specialization: 'Optics',
  educationLevel: 'High School',
  createdAt: '2026-12-13T10:00:00.000Z',
  updatedAt: '2026-12-13T10:00:00.000Z',
};

const EXP_ID = '675c00000000000000000001';
const RUN_ID = '675c00000000000000000601';
const LEARNER_ID = '675c00000000000000000201';

const EXPERIMENT = {
  id: EXP_ID,
  title: 'Optics Verification Lab',
  subject: 'Physics',
  educationLevel: 'High School',
  concept: 'Refraction',
  description: 'Testing all 16 pages.',
  learningObjectives: ['Explain refraction'],
  prerequisites: [],
  selectedLearners: [],
  status: 'Completed',
  explanationCount: 1,
  createdAt: '2026-12-13T10:00:00.000Z',
  updatedAt: '2026-12-13T10:00:00.000Z',
  lastRunAt: '2026-12-13T12:00:00.000Z',
  latestRunId: RUN_ID,
  latestCompletedRunId: RUN_ID,
};

const REPORT = {
  id: '675c00000000000000000701',
  runId: RUN_ID,
  experimentId: EXP_ID,
  runNumber: 1,
  experimentTitle: 'Optics Verification Lab',
  concept: 'Refraction',
  subject: 'Physics',
  educationLevel: 'High School',
  overallResults: {
    explanationsTested: 1,
    learnersParticipated: 1,
    bestExplanationId: '675c00000000000000000101',
    bestExplanationTitle: 'Analogy Explanation',
    bestExplanationOverallScore: 85,
    averageUnderstandingScore: 88,
    averageApplicationScore: 82,
    averageConceptDistinctionScore: 84,
    averageTransferScore: 80,
    averageOverallScore: 85,
    keyFindings: ['Analogy Explanation achieved 85/100 overall.'],
  },
  explanationComparisons: [
    {
      explanationId: '675c00000000000000000101',
      title: 'Analogy Explanation',
      sequence: 1,
      version: 1,
      understandingScore: 88,
      applicationScore: 82,
      conceptDistinctionScore: 84,
      transferScore: 80,
      reasoningQualityScore: 84,
      answerCorrectnessScore: 85,
      overallPerformance: 85,
    },
  ],
  explanationAnalyses: [
    {
      explanationId: '675c00000000000000000101',
      title: 'Analogy Explanation',
      strengths: ['Clear real-world framing'],
      weaknesses: [],
      supportingElements: ['Mud-wheel analogy'],
      difficultyElements: [],
      resultingMisconceptions: [],
      benefitedLearnerProfiles: ['Synthetic Alpha'],
      strugglingLearnerProfiles: [],
    },
  ],
  learnerComparisons: [
    {
      learnerId: LEARNER_ID,
      learnerName: 'Synthetic Alpha',
      cognitiveProfile: 'Stepwise',
      bestExplanationId: '675c00000000000000000101',
      bestExplanationTitle: 'Analogy Explanation',
      bestOverallScore: 85,
      outcomesByExplanation: [
        {
          explanationId: '675c00000000000000000101',
          explanationTitle: 'Analogy Explanation',
          understandingLevel: 88,
          applicationLevel: 82,
          conceptDistinctionLevel: 84,
          transferLevel: 80,
          overallScore: 85,
        },
      ],
      understoodConcepts: ['Speed changes across media'],
      misunderstoodConcepts: [],
      errorsMade: [],
      differenceExplanation: 'Responded well to gradual analogy progression.',
    },
  ],
  strengths: ['High foundational clarity'],
  weaknesses: [],
  insights: ['Analogies improved conceptual reception.'],
  recommendations: [
    {
      explanationId: '675c00000000000000000101',
      explanationTitle: 'Analogy Explanation',
      title: 'Add transfer practice',
      action: 'Include a second medium transition exercise.',
      rationale: 'Supports transfer beyond water.',
      targetLearnerProfiles: ['Synthetic Alpha'],
      priority: 'medium',
    },
  ],
  scientificCaveat: 'AI-supported educational simulations, not conclusive evidence about real students.',
  generatedAt: '2026-12-13T16:00:00.000Z',
};

function renderRoute(path, { authenticated = true, locale = 'ar' } = {}) {
  if (authenticated) {
    setStoredCredential('active-jwt-token');
  } else {
    clearStoredCredential();
  }
  return render(
    <LocaleProvider initialLocale={locale}>
      <AuthProvider>
        <MemoryRouter initialEntries={[path]}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    </LocaleProvider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  authApi.me.mockResolvedValue(TEACHER);
  usersApi.getProfile.mockResolvedValue(TEACHER);
  experimentsApi.list.mockResolvedValue({
    items: [EXPERIMENT],
    meta: { page: 1, limit: 10, total: 1 },
  });
  experimentsApi.getById.mockResolvedValue(EXPERIMENT);
  explanationsApi.listByExperiment.mockResolvedValue({
    items: [],
    meta: { page: 1, limit: 100, total: 0 },
  });
  learnersApi.list.mockResolvedValue({
    items: [],
    meta: { page: 1, limit: 20, total: 0 },
  });
  runsApi.getStatus.mockResolvedValue({
    id: RUN_ID,
    experimentId: EXP_ID,
    runNumber: 1,
    status: 'Completed',
    currentStage: 'Completed',
    explanationCount: 1,
    learnerCount: 1,
    startedAt: '2026-12-13T15:00:00.000Z',
    completedAt: '2026-12-13T15:05:00.000Z',
    error: null,
  });
  reportsApi.getReport.mockResolvedValue(REPORT);
});

describe('Phase 7 Frontend — All 16 Named Pages Reachability, RTL/LTR & Route Protection (P7-TEST-02)', () => {
  const sixteenPages = [
    ['1. Landing Page', '/', false, /مختبر تعليمي افتراضي/],
    ['2. Register', '/register', false, /إنشاء حساب معلم/],
    ['3. Login', '/login', false, /تسجيل الدخول/],
    ['4. Dashboard', '/dashboard', true, /مرحباً، Dr\. Layla Mansour/],
    ['5. Create Experiment', '/experiments/new', true, /إنشاء تجربة تعليمية جديدة/],
    ['6. Experiment Details', `/experiments/${EXP_ID}`, true, /Optics Verification Lab/],
    ['7. Explanation Editor', `/experiments/${EXP_ID}/explanations`, true, /محرر الشروحات/],
    ['8. Learner Selection', `/experiments/${EXP_ID}/learners`, true, /اختيار المتعلمين الافتراضيين/],
    ['9. Experiment Review', `/experiments/${EXP_ID}/review`, true, /مراجعة التجربة قبل التشغيل/],
    ['10. Simulation Processing', `/runs/${RUN_ID}`, true, /حالة تشغيل التجربة/],
    ['11. Results Dashboard', `/runs/${RUN_ID}/results`, true, /الاستنتاجات الرئيسية/],
    ['12. Learner Analysis', `/runs/${RUN_ID}/learners/${LEARNER_ID}`, true, /Synthetic Alpha/],
    ['13. Explanation Comparison', `/runs/${RUN_ID}/comparison`, true, /تحليل تفصيلي لكل شرح/],
    ['14. Recommendations', `/runs/${RUN_ID}/recommendations`, true, /توصيات تحسين الشروحات/],
    ['15. Experiment History', '/history', true, /سجل التجارب/],
    ['16. Profile Settings', '/profile', true, /إعدادات الملف الشخصي/],
  ];

  it.each(sixteenPages)(
    'mounts and renders %s cleanly in Arabic RTL (%s)',
    async (_name, routePath, authenticated, expectedPattern) => {
      renderRoute(routePath, { authenticated, locale: 'ar' });
      const matches = await screen.findAllByText(expectedPattern);
      expect(matches.length).toBeGreaterThan(0);
      expect(document.documentElement.getAttribute('dir')).toBe('rtl');
    }
  );

  it('redirects unauthenticated visitors away from protected pages to Login in English LTR', async () => {
    renderRoute(`/runs/${RUN_ID}/results`, { authenticated: false, locale: 'en' });
    expect(await screen.findByRole('heading', { name: 'Sign in to Ather' })).toBeInTheDocument();
    expect(document.documentElement.getAttribute('dir')).toBe('ltr');
  });
});
