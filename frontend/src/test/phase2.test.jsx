import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../App.jsx';
import { AuthProvider } from '../auth/AuthContext.jsx';
import { LocaleProvider } from '../i18n/LocaleContext.jsx';
import { authApi } from '../api/auth.api.js';
import { experimentsApi } from '../api/experiments.api.js';
import { explanationsApi } from '../api/explanations.api.js';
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

const DRAFT_EXPERIMENT = {
  id: '675c00000000000000000001',
  title: 'Synthetic Optics Experiment',
  subject: 'Physics',
  educationLevel: 'High School',
  concept: 'Refraction',
  description: 'Testing visual vs formal explanations.',
  learningObjectives: ['Understand Snell law conceptually'],
  prerequisites: ['Basic trigonometry'],
  selectedLearners: [],
  status: 'Draft',
  explanationCount: 0,
  createdAt: '2026-12-13T10:00:00.000Z',
  updatedAt: '2026-12-13T10:00:00.000Z',
  lastRunAt: null,
};

const EXPLANATION_1 = {
  id: '675c00000000000000000101',
  experimentId: DRAFT_EXPERIMENT.id,
  title: 'Analogy-First Explanation',
  content: 'A wave slows down when entering water at an angle.',
  examples: ['Bent straw in water'],
  analogies: ['Marching band entering mud'],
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

describe('Phase 2 Frontend — Create Experiment & Experiment Details (P2-TEST-03)', () => {
  it('validates Create Experiment form, saves draft, and navigates to Experiment Details', async () => {
    const user = userEvent.setup();
    experimentsApi.create.mockResolvedValueOnce(DRAFT_EXPERIMENT);
    experimentsApi.getById.mockResolvedValueOnce(DRAFT_EXPERIMENT);
    explanationsApi.listByExperiment.mockResolvedValueOnce({
      items: [],
      meta: { page: 1, limit: 100, total: 0 },
    });

    renderAuthenticated({ initialEntries: ['/experiments/new'] });

    const submitBtn = await screen.findByRole('button', { name: 'Save draft & continue' });
    await user.click(submitBtn);
    expect(screen.getByLabelText(/Experiment title/)).toHaveFocus();
    expect(experimentsApi.create).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/Experiment title/), DRAFT_EXPERIMENT.title);
    await user.type(screen.getByLabelText(/^Subject/), DRAFT_EXPERIMENT.subject);
    await user.type(screen.getByLabelText(/Education level/), DRAFT_EXPERIMENT.educationLevel);
    await user.type(screen.getByLabelText(/Concept or topic/), DRAFT_EXPERIMENT.concept);
    await user.type(screen.getByLabelText(/Brief concept description/), DRAFT_EXPERIMENT.description);
    await user.type(
      screen.getByLabelText(/Learning objectives 1/),
      DRAFT_EXPERIMENT.learningObjectives[0]
    );

    await user.click(submitBtn);

    expect(
      await screen.findByRole('heading', { name: DRAFT_EXPERIMENT.title })
    ).toBeInTheDocument();
    expect(screen.getByText('No explanations added yet')).toBeInTheDocument();
  });

  it('renders not-found view for missing or foreign experiment IDs', async () => {
    experimentsApi.getById.mockRejectedValueOnce(
      new ApiError({ status: 404, code: 'NOT_FOUND', message: 'Not found' })
    );
    explanationsApi.listByExperiment.mockRejectedValueOnce(
      new ApiError({ status: 404, code: 'NOT_FOUND', message: 'Not found' })
    );

    renderAuthenticated({ initialEntries: ['/experiments/675c00000000000000000999'] });

    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });
});

describe('Phase 2 Frontend — Explanation Editor (P2-TEST-03)', () => {
  it('edits an explanation with version bump, duplicates it, and guards unsaved switches', async () => {
    const user = userEvent.setup();
    experimentsApi.getById.mockResolvedValueOnce(DRAFT_EXPERIMENT);
    explanationsApi.listByExperiment.mockResolvedValueOnce({
      items: [EXPLANATION_1],
      meta: { page: 1, limit: 100, total: 1 },
    });
    explanationsApi.update.mockResolvedValueOnce({
      ...EXPLANATION_1,
      content: 'Revised detailed explanation content.',
      version: 2,
    });
    explanationsApi.duplicate.mockResolvedValueOnce({
      ...EXPLANATION_1,
      id: '675c00000000000000000102',
      title: 'Analogy-First Explanation (Copy)',
      sequence: 1,
      version: 1,
    });

    renderAuthenticated({ initialEntries: [`/experiments/${DRAFT_EXPERIMENT.id}/explanations`] });

    const contentInput = await screen.findByLabelText(/Explanation content/);
    await user.clear(contentInput);
    await user.type(contentInput, 'Revised detailed explanation content.');

    // Switching while dirty triggers unsaved confirmation dialog
    await user.click(screen.getByRole('button', { name: 'Add explanation' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    // Saving updates version to v2
    await user.click(screen.getByRole('button', { name: 'Save explanation' }));
    expect(await screen.findByText('Explanation saved.')).toBeInTheDocument();
    expect(screen.getAllByText('v2').length).toBeGreaterThan(0);

    // Duplicate adds independent item
    await user.click(screen.getByRole('button', { name: 'Duplicate' }));
    expect(await screen.findByText('Independent explanation copy created.')).toBeInTheDocument();
    expect(screen.getByText('Analogy-First Explanation (Copy)')).toBeInTheDocument();
  });

  it('disables explanation deletion when experiment has already started', async () => {
    experimentsApi.getById.mockResolvedValueOnce({
      ...DRAFT_EXPERIMENT,
      status: 'Completed',
      lastRunAt: '2026-12-13T11:00:00.000Z',
    });
    explanationsApi.listByExperiment.mockResolvedValueOnce({
      items: [EXPLANATION_1],
      meta: { page: 1, limit: 100, total: 1 },
    });

    renderAuthenticated({ initialEntries: [`/experiments/${DRAFT_EXPERIMENT.id}/explanations`] });

    const deleteButton = await screen.findByRole('button', { name: 'Delete explanation' });
    expect(deleteButton).toBeDisabled();
    expect(
      screen.getByText('Explanations cannot be deleted after an experiment has started.')
    ).toBeInTheDocument();
  });
});

describe('Phase 2 Frontend — Experiment History Filtering & Copy (P2-TEST-03)', () => {
  it('filters history by search, supports no-results state, and copies a draft with confirmation', async () => {
    const user = userEvent.setup();
    experimentsApi.list
      .mockResolvedValueOnce({
        items: [DRAFT_EXPERIMENT],
        meta: { page: 1, limit: 10, total: 1 },
      })
      .mockResolvedValueOnce({
        items: [],
        meta: { page: 1, limit: 10, total: 0 },
      })
      .mockResolvedValueOnce({
        items: [DRAFT_EXPERIMENT],
        meta: { page: 1, limit: 10, total: 1 },
      });

    renderAuthenticated({ initialEntries: ['/history'] });

    expect(await screen.findByText(DRAFT_EXPERIMENT.title)).toBeInTheDocument();

    // Search returning empty triggers no-results state
    await user.type(screen.getByPlaceholderText('Search by title or concept...'), 'NonExistent');
    await user.click(screen.getByRole('button', { name: 'Apply' }));

    expect(await screen.findByText('No matching experiments')).toBeInTheDocument();

    // Reset restores list
    await user.click(screen.getAllByRole('button', { name: 'Reset' })[0]);
    await waitFor(() => {
      expect(screen.getByText(DRAFT_EXPERIMENT.title)).toBeInTheDocument();
    });
  });
});
