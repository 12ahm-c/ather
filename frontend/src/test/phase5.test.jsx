import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { LocaleProvider } from '../i18n/LocaleContext.jsx';
import { RunStatusPage } from '../pages/RunStatusPage.jsx';
import { experimentsApi } from '../api/experiments.api.js';
import { runsApi } from '../api/runs.api.js';

vi.mock('../api/experiments.api.js', () => ({
  experimentsApi: {
    getById: vi.fn(),
  },
}));

vi.mock('../api/runs.api.js', () => ({
  runsApi: {
    startRun: vi.fn(),
    getStatus: vi.fn(),
    retryRun: vi.fn(),
  },
}));

const RUN_ID = '675c00000000000000000501';
const EXPERIMENT_ID = '675c00000000000000000001';

const BASE_RUN = {
  id: RUN_ID,
  experimentId: EXPERIMENT_ID,
  runNumber: 3,
  status: 'Initializing',
  currentStage: 'Initializing',
  explanationCount: 2,
  learnerCount: 2,
  startedAt: '2026-12-13T15:25:00.000Z',
  completedAt: null,
  error: null,
};

function renderRunStatusPage({ locale = 'en', pollIntervalMs = 30 } = {}) {
  return render(
    <LocaleProvider initialLocale={locale}>
      <MemoryRouter initialEntries={[`/runs/${RUN_ID}`]}>
        <Routes>
          <Route
            path="/runs/:runId"
            element={<RunStatusPage pollIntervalMs={pollIntervalMs} />}
          />
        </Routes>
      </MemoryRouter>
    </LocaleProvider>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    value: 'visible',
  });
});

describe('Phase 5 Frontend — Automated Assessment Processing & Gating (P5-TEST-04)', () => {
  it('advances smoothly through Initializing -> Simulating -> Assessing without exposing questions, scores, reports, fake percentages, or teacher authoring UI', async () => {
    experimentsApi.getById.mockResolvedValue({
      id: EXPERIMENT_ID,
      title: 'Refraction Assessment Lab',
    });

    runsApi.getStatus
      .mockResolvedValueOnce({ ...BASE_RUN, status: 'Initializing', currentStage: 'Initializing' })
      .mockResolvedValueOnce({ ...BASE_RUN, status: 'Simulating', currentStage: 'Simulating' })
      .mockResolvedValue({ ...BASE_RUN, status: 'Assessing', currentStage: 'Assessing' });

    renderRunStatusPage({ locale: 'en', pollIntervalMs: 25 });

    expect(await screen.findByText('Refraction Assessment Lab')).toBeInTheDocument();

    await waitFor(() => {
      expect(
        screen.getByText(
          /Generating comparable assessments, simulating constrained learner answers, and grading with standardized criteria/i
        )
      ).toBeInTheDocument();
    });

    // Strict Phase 5 gating: zero fabricated percentages, no premature report, no teacher assessment authoring
    expect(screen.queryByText(/%/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Add question/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Grade answer/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/View report/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Final results and reports remain withheld/i)).toBeInTheDocument();
  });

  it('handles failure during Assessing stage and retries via POST /runs/:runId/retry in Arabic RTL', async () => {
    const user = userEvent.setup();
    experimentsApi.getById.mockResolvedValue({
      id: EXPERIMENT_ID,
      title: 'مختبر التقييم الآلي',
    });

    runsApi.getStatus.mockResolvedValueOnce({
      ...BASE_RUN,
      status: 'Failed',
      currentStage: 'Assessing',
      error: 'تعذّر إكمال التقييم بسبب انتهاء مهلة مزود الذكاء الاصطناعي.',
    });
    runsApi.retryRun.mockResolvedValueOnce({
      ...BASE_RUN,
      status: 'Ready',
      currentStage: 'Ready',
      error: null,
    });
    runsApi.getStatus.mockResolvedValue({
      ...BASE_RUN,
      status: 'Assessing',
      currentStage: 'Assessing',
      error: null,
    });

    renderRunStatusPage({ locale: 'ar', pollIntervalMs: 30 });

    expect(await screen.findByText('مختبر التقييم الآلي')).toBeInTheDocument();
    expect(
      screen.getByText(/تعذّر إكمال التقييم بسبب انتهاء مهلة مزود الذكاء الاصطناعي/)
    ).toBeInTheDocument();
    expect(document.documentElement.getAttribute('dir')).toBe('rtl');

    await user.click(screen.getByRole('button', { name: 'إعادة محاولة التشغيل' }));
    expect(runsApi.retryRun).toHaveBeenCalledWith(RUN_ID);

    await waitFor(() => {
      expect(
        screen.getByText(/يجري توليد التقييمات الموحدة ومحاكاة إجابات المتعلمين وتصحيحها آلياً/)
      ).toBeInTheDocument();
    });
    expect(screen.queryByText(/%/)).not.toBeInTheDocument();
  });
});
