import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { LocaleProvider } from '../i18n/LocaleContext.jsx';
import { RunStatusPage } from '../pages/RunStatusPage.jsx';
import { experimentsApi } from '../api/experiments.api.js';
import { runsApi } from '../api/runs.api.js';
import { ApiError } from '../api/client.js';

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

const RUN_ID = '675c00000000000000000401';
const EXPERIMENT_ID = '675c00000000000000000001';

const BASE_RUN = {
  id: RUN_ID,
  experimentId: EXPERIMENT_ID,
  runNumber: 2,
  status: 'Ready',
  currentStage: 'Ready',
  explanationCount: 3,
  learnerCount: 4,
  startedAt: '2026-12-13T15:00:00.000Z',
  completedAt: null,
  error: null,
};

function renderRunStatusPage({ locale = 'en', pollIntervalMs = 50 } = {}) {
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

afterEach(() => {
  vi.useRealTimers();
});

describe('Phase 4 Frontend — Simulation Processing UI, Polling, Reconnect & Retry (P4-TEST-04)', () => {
  it('displays experiment name, counts, persisted stage transitions via bounded polling, and zero fabricated percentages or premature reports', async () => {
    experimentsApi.getById.mockResolvedValue({
      id: EXPERIMENT_ID,
      title: 'Optics Refraction Lab',
    });

    runsApi.getStatus
      .mockResolvedValueOnce({ ...BASE_RUN, status: 'Ready', currentStage: 'Ready' })
      .mockResolvedValueOnce({ ...BASE_RUN, status: 'Initializing', currentStage: 'Initializing' })
      .mockResolvedValue({ ...BASE_RUN, status: 'Simulating', currentStage: 'Simulating' });

    renderRunStatusPage({ locale: 'en', pollIntervalMs: 30 });

    expect(await screen.findByText('Optics Refraction Lab')).toBeInTheDocument();
    expect(screen.getByText('Run number: #2')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();

    // Wait for bounded polling to advance through Initializing -> Simulating
    await waitFor(() => {
      expect(
        screen.getByText(
          /Running independent, content-grounded learning simulations for each selected learner/i
        )
      ).toBeInTheDocument();
    });

    // Zero fabricated completion percentage and zero premature final report links
    expect(screen.getByRole('status')).toHaveClass('is-live');
    expect(document.querySelectorAll('[aria-current="step"]')).toHaveLength(1);
    expect(screen.queryByText(/%/)).not.toBeInTheDocument();
    expect(screen.queryByText(/View report/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Final results and reports remain withheld/i)).toBeInTheDocument();
  });

  it('pauses polling when tab is hidden, refetches on visibility return, and handles transient disconnect/reconnect without losing persisted state', async () => {
    experimentsApi.getById.mockResolvedValue({
      id: EXPERIMENT_ID,
      title: 'Thermodynamics Lab',
    });

    runsApi.getStatus
      .mockResolvedValueOnce({ ...BASE_RUN, status: 'Initializing', currentStage: 'Initializing' })
      .mockRejectedValueOnce(
        new ApiError({
          status: 0,
          code: 'NETWORK_ERROR',
          message: 'Offline',
        })
      )
      .mockResolvedValue({ ...BASE_RUN, status: 'Simulating', currentStage: 'Simulating' });

    renderRunStatusPage({ locale: 'en', pollIntervalMs: 35 });

    expect(await screen.findByText('Thermodynamics Lab')).toBeInTheDocument();

    // Wait for transient network error banner while persisted run details remain visible
    expect(await screen.findByText('Connection interrupted')).toBeInTheDocument();
    expect(screen.getByRole('status')).not.toHaveClass('is-live');
    expect(screen.getByText('Run number: #2')).toBeInTheDocument();

    // Hide tab -> polling pauses
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'hidden',
    });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    // Trigger browser online reconnect event -> recovers to Simulating and clears warning
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: 'visible',
    });
    act(() => {
      window.dispatchEvent(new Event('online'));
    });

    await waitFor(() => {
      expect(screen.queryByText('Connection interrupted')).not.toBeInTheDocument();
      expect(
        screen.getByText(/Running independent, content-grounded learning simulations/i)
      ).toBeInTheDocument();
    });
  });

  it('stops polling on Failed state, displays safe error and saved-work notice, and retries via POST /runs/:runId/retry', async () => {
    const user = userEvent.setup();
    experimentsApi.getById.mockResolvedValue({
      id: EXPERIMENT_ID,
      title: 'Mechanics Lab',
    });

    const failedRun = {
      ...BASE_RUN,
      status: 'Failed',
      currentStage: 'Simulating',
      error: 'The AI simulation request timed out. Completed work has been saved; you can retry this run.',
    };

    runsApi.getStatus.mockResolvedValueOnce(failedRun);
    runsApi.retryRun.mockResolvedValueOnce({
      ...BASE_RUN,
      status: 'Ready',
      currentStage: 'Ready',
      error: null,
    });
    runsApi.getStatus.mockResolvedValue({
      ...BASE_RUN,
      status: 'Simulating',
      currentStage: 'Simulating',
      error: null,
    });

    renderRunStatusPage({ locale: 'en', pollIntervalMs: 40 });

    expect(await screen.findByText(/The AI simulation request timed out/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Previously completed analysis and simulation stages are preserved/i)
    ).toBeInTheDocument();

    // Polling must stop at Failed — wait briefly and confirm getStatus was only called once
    await new Promise((r) => setTimeout(r, 90));
    expect(runsApi.getStatus).toHaveBeenCalledTimes(1);

    // Click Retry -> calls POST /runs/:runId/retry and resumes active polling
    await user.click(screen.getByRole('button', { name: 'Retry failed run' }));
    expect(runsApi.retryRun).toHaveBeenCalledWith(RUN_ID);

    await waitFor(() => {
      expect(
        screen.getByText(/Running independent, content-grounded learning simulations/i)
      ).toBeInTheDocument();
    });
  });

  it('renders localized Arabic RTL Simulation Processing UI with retry control', async () => {
    experimentsApi.getById.mockResolvedValue({
      id: EXPERIMENT_ID,
      title: 'مختبر انكسار الضوء',
    });
    runsApi.getStatus.mockResolvedValueOnce({
      ...BASE_RUN,
      status: 'Failed',
      currentStage: 'Simulating',
      error: 'انتهت مهلة الاتصال بمزود الذكاء الاصطناعي.',
    });

    renderRunStatusPage({ locale: 'ar', pollIntervalMs: 5000 });

    expect(await screen.findByText('حالة تشغيل التجربة')).toBeInTheDocument();
    expect(await screen.findByText('مختبر انكسار الضوء')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'إعادة محاولة التشغيل' })).toBeInTheDocument();
    expect(document.documentElement.getAttribute('dir')).toBe('rtl');
    expect(screen.queryByText(/%/)).not.toBeInTheDocument();
  });
});
