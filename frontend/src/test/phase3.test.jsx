import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../App.jsx';
import { AuthProvider } from '../auth/AuthContext.jsx';
import { LocaleProvider } from '../i18n/LocaleContext.jsx';
import { authApi } from '../api/auth.api.js';
import { experimentsApi } from '../api/experiments.api.js';
import { explanationsApi } from '../api/explanations.api.js';
import { learnersApi } from '../api/learners.api.js';
import { runsApi } from '../api/runs.api.js';
import { ApiError } from '../api/client.js';
import { setStoredCredential } from '../auth/token-storage.js';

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
  },
}));

const MOCK_TEACHER = {
  id: '675c1234567890abcdef1234',
  fullName: 'Dr. Layla Mansour',
  email: 'layla@example.test',
  subject: 'Physics',
  specialization: 'Secondary Science',
  educationLevel: 'High School',
  createdAt: '2026-12-13T10:00:00.000Z',
  updatedAt: '2026-12-13T10:00:00.000Z',
};

const MOCK_EXPERIMENT = {
  id: '675c00000000000000000001',
  title: 'Synthetic Optics Lab',
  subject: 'Physics',
  educationLevel: 'High School',
  concept: 'Refraction',
  description: 'Comparing explanations.',
  learningObjectives: ['Explain refraction'],
  prerequisites: [],
  selectedLearners: [],
  status: 'Draft',
  explanationCount: 1,
  createdAt: '2026-12-13T10:00:00.000Z',
  updatedAt: '2026-12-13T10:00:00.000Z',
  lastRunAt: null,
};

const SYNTHETIC_LEARNER_1 = {
  id: '675c00000000000000000201',
  name: 'Synthetic Learner Alpha',
  avatar: '',
  description: 'Synthetic test profile for UI rendering.',
  cognitiveProfile: 'Stepwise reasoner',
  initialKnowledge: 'Foundational',
  strengths: ['Clear definitions'],
  weaknesses: ['Fast transitions'],
  commonMisconceptions: ['Confuses angle of incidence'],
  learningBehavior: 'Gradual progression',
  responsePatterns: 'Prefers worked steps',
};

const MOCK_EXPLANATION = {
  id: '675c00000000000000000101',
  experimentId: MOCK_EXPERIMENT.id,
  title: 'Analogy Explanation',
  content: 'Light bends like a marching band crossing mud.',
  examples: [],
  analogies: [],
  teachingMethod: 'Analogy',
  sequence: 0,
  version: 1,
  createdAt: '2026-12-13T10:05:00.000Z',
  updatedAt: '2026-12-13T10:05:00.000Z',
};

function renderAuthenticated({ initialEntries, locale = 'en' }) {
  setStoredCredential('active-token');
  authApi.me.mockResolvedValue(MOCK_TEACHER);
  return render(
    <LocaleProvider initialLocale={locale}>
      <AuthProvider>
        <MemoryRouter initialEntries={initialEntries}>
          <AppRoutes />
        </MemoryRouter>
      </AuthProvider>
    </LocaleProvider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('Phase 3 Frontend — Learner Selection (P3-TEST-03)', () => {
  it('displays honest empty-catalogue state without fabricating profiles', async () => {
    experimentsApi.getById.mockResolvedValueOnce(MOCK_EXPERIMENT);
    learnersApi.list.mockResolvedValueOnce({
      items: [],
      meta: { page: 1, limit: 100, total: 0 },
    });

    renderAuthenticated({ initialEntries: [`/experiments/${MOCK_EXPERIMENT.id}/learners`] });

    expect(
      await screen.findByText('No virtual learner profiles available yet')
    ).toBeInTheDocument();
  });

  it('inspects a learner profile, applies suggested group, and saves selection to experiment', async () => {
    const user = userEvent.setup();
    experimentsApi.getById.mockResolvedValueOnce(MOCK_EXPERIMENT);
    learnersApi.list.mockResolvedValueOnce({
      items: [SYNTHETIC_LEARNER_1],
      meta: { page: 1, limit: 100, total: 1 },
    });
    learnersApi.getById.mockResolvedValueOnce(SYNTHETIC_LEARNER_1);
    learnersApi.getSuggestedGroup.mockResolvedValueOnce([SYNTHETIC_LEARNER_1]);
    experimentsApi.update.mockResolvedValueOnce({
      ...MOCK_EXPERIMENT,
      selectedLearners: [SYNTHETIC_LEARNER_1.id],
    });

    renderAuthenticated({ initialEntries: [`/experiments/${MOCK_EXPERIMENT.id}/learners`] });

    expect(await screen.findByText(SYNTHETIC_LEARNER_1.name)).toBeInTheDocument();

    // Inspect read-only profile details dialog
    await user.click(screen.getByRole('button', { name: 'Inspect profile' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Confuses angle of incidence')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close details' }));

    // Apply suggested group (draft only until saved)
    await user.click(screen.getByRole('button', { name: 'Use suggested group' }));
    expect(
      await screen.findByText(/Suggested group applied to your draft selection/)
    ).toBeInTheDocument();
    expect(experimentsApi.update).not.toHaveBeenCalled();

    // Persist selection via PUT /experiments/:id
    await user.click(screen.getByRole('button', { name: 'Save selection' }));
    expect(await screen.findByText('Selected virtual learner group saved.')).toBeInTheDocument();
    expect(experimentsApi.update).toHaveBeenCalledWith(MOCK_EXPERIMENT.id, {
      selectedLearners: [SYNTHETIC_LEARNER_1.id],
    });
  });
});

describe('Phase 3 Frontend — Experiment Review & Run Status (P3-TEST-03)', () => {
  it('shows persisted review summary, surfaces 409 duplicate run error, and navigates on 202 Accepted to Run Status without fake percentages', async () => {
    const user = userEvent.setup();
    const configuredExperiment = {
      ...MOCK_EXPERIMENT,
      selectedLearners: [SYNTHETIC_LEARNER_1.id],
    };
    const acceptedRun = {
      id: '675c00000000000000000301',
      experimentId: MOCK_EXPERIMENT.id,
      runNumber: 1,
      status: 'Ready',
      currentStage: 'Ready',
      explanationCount: 1,
      learnerCount: 1,
      startedAt: '2026-12-13T15:00:00.000Z',
      completedAt: null,
      error: null,
    };

    experimentsApi.getById.mockResolvedValueOnce(configuredExperiment);
    explanationsApi.listByExperiment.mockResolvedValueOnce({
      items: [MOCK_EXPLANATION],
      meta: { page: 1, limit: 100, total: 1 },
    });
    learnersApi.getById.mockResolvedValueOnce(SYNTHETIC_LEARNER_1);

    // First attempt returns 409 DUPLICATE_RUN_REQUEST
    runsApi.startRun.mockRejectedValueOnce(
      new ApiError({
        status: 409,
        code: 'DUPLICATE_RUN_REQUEST',
        message: 'Active run exists.',
      })
    );
    // Second attempt succeeds (202 Accepted)
    runsApi.startRun.mockResolvedValueOnce(acceptedRun);
    runsApi.getStatus.mockResolvedValueOnce(acceptedRun);

    renderAuthenticated({ initialEntries: [`/experiments/${MOCK_EXPERIMENT.id}/review`] });

    expect(await screen.findByText(MOCK_EXPLANATION.title)).toBeInTheDocument();
    expect(screen.getByText(SYNTHETIC_LEARNER_1.name)).toBeInTheDocument();

    const startBtn = screen.getByRole('button', { name: 'Start experiment run' });
    await user.click(startBtn);
    expect(
      await screen.findByText(/An active run already exists for this experiment/)
    ).toBeInTheDocument();

    await user.click(startBtn);
    expect(
      await screen.findByRole('heading', { name: 'Experiment run status' })
    ).toBeInTheDocument();
    expect(await screen.findByText('Run number: #1')).toBeInTheDocument();
    expect(screen.queryByText(/%/)).not.toBeInTheDocument();
  });
});
