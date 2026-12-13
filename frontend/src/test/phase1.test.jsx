import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../App.jsx';
import { AuthProvider } from '../auth/AuthContext.jsx';
import { LocaleProvider } from '../i18n/LocaleContext.jsx';
import { authApi } from '../api/auth.api.js';
import { usersApi } from '../api/users.api.js';
import { experimentsApi } from '../api/experiments.api.js';
import { ApiError } from '../api/client.js';
import { getStoredCredential, setStoredCredential } from '../auth/token-storage.js';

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

function renderApp({ initialEntries = ['/'], locale = 'en' } = {}) {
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

describe('Phase 1 Frontend — Public Entry, RTL & Protected Routes (P1-TEST-04)', () => {
  it('renders Landing page in Arabic RTL by default and toggles to English LTR', async () => {
    const user = userEvent.setup();
    renderApp({ initialEntries: ['/'], locale: 'ar' });

    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.lang).toBe('ar');
    expect(
      screen.getByRole('heading', {
        name: /مختبر تعليمي افتراضي لاختبار أثر طرائق الشرح/,
      })
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /التبديل إلى اللغة الإنجليزية/ }));
    expect(document.documentElement.dir).toBe('ltr');
    expect(document.documentElement.lang).toBe('en');
    expect(
      screen.getByRole('heading', {
        name: /A virtual educational laboratory/,
      })
    ).toBeInTheDocument();
  });

  it('redirects unauthenticated users from /dashboard and /profile to /login', async () => {
    renderApp({ initialEntries: ['/dashboard'], locale: 'en' });
    expect(await screen.findByRole('heading', { name: 'Sign in to Ather' })).toBeInTheDocument();

    renderApp({ initialEntries: ['/profile'], locale: 'en' });
    expect(await screen.findAllByRole('heading', { name: 'Sign in to Ather' })).toBeTruthy();
  });
});

describe('Phase 1 Frontend — Register, Login & Recovery', () => {
  it('validates registration fields, handles DUPLICATE_EMAIL, and shows account-created confirmation', async () => {
    const user = userEvent.setup();
    renderApp({ initialEntries: ['/register'], locale: 'en' });

    // Submit empty form shows validation error and focuses first invalid field
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(screen.getByLabelText(/Full name/)).toHaveFocus();
    expect(authApi.register).not.toHaveBeenCalled();

    // Fill fields and simulate DUPLICATE_EMAIL
    authApi.register.mockRejectedValueOnce(
      new ApiError({ status: 409, code: 'DUPLICATE_EMAIL', message: 'Duplicate' })
    );

    await user.type(screen.getByLabelText(/Full name/), MOCK_TEACHER.fullName);
    await user.type(screen.getByLabelText(/Email address/), MOCK_TEACHER.email);
    await user.type(screen.getByLabelText(/^Password/), 'StrongPass123!');
    await user.type(screen.getByLabelText(/Subject taught/), MOCK_TEACHER.subject);
    await user.type(screen.getByLabelText(/Education level/), MOCK_TEACHER.educationLevel);
    await user.type(screen.getByLabelText(/Specialization/), MOCK_TEACHER.specialization);
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByText(/already exists/)).toBeInTheDocument();

    // Retry succeeds without auto-login
    authApi.register.mockResolvedValueOnce({ user: MOCK_TEACHER });
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByText('Account created')).toBeInTheDocument();
    expect(getStoredCredential()).toBeNull();
  });

  it('signs in, stores credential in sessionStorage, and loads honest empty Dashboard', async () => {
    const user = userEvent.setup();
    authApi.login.mockResolvedValueOnce({
      user: MOCK_TEACHER,
      credential: 'signed-jwt-token',
    });
    experimentsApi.list.mockResolvedValue({
      items: [],
      meta: { page: 1, limit: 5, total: 0 },
    });

    renderApp({ initialEntries: ['/login'], locale: 'en' });

    await user.type(screen.getByLabelText(/Email address/), MOCK_TEACHER.email);
    await user.type(screen.getByLabelText(/Password/), 'StrongPass123!');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(
      await screen.findByRole('heading', { name: `Welcome, ${MOCK_TEACHER.fullName}` })
    ).toBeInTheDocument();
    expect(getStoredCredential()).toBe('signed-jwt-token');
    expect(await screen.findByText('No experiments yet')).toBeInTheDocument();
    expect(screen.getByText('No completed results yet')).toBeInTheDocument();
  });

  it('submits generic password recovery request without exposing account existence', async () => {
    const user = userEvent.setup();
    authApi.forgotPassword.mockResolvedValueOnce({
      message: 'If an account with that email exists, password recovery instructions have been initiated.',
    });

    renderApp({ initialEntries: ['/forgot-password'], locale: 'en' });
    await user.type(screen.getByLabelText(/Email address/), 'unknown@example.test');
    await user.click(screen.getByRole('button', { name: 'Request recovery' }));

    expect(await screen.findByText('Recovery request received')).toBeInTheDocument();
  });
});

describe('Phase 1 Frontend — Dashboard Data, Profile Settings & Sign Out', () => {
  it('renders derived counts and recent experiments from GET /experiments', async () => {
    setStoredCredential('active-token');
    authApi.me.mockResolvedValueOnce(MOCK_TEACHER);
    experimentsApi.list
      .mockResolvedValueOnce({
        items: [
          {
            id: 'exp-1',
            title: 'Synthetic Optics Comparison',
            subject: 'Physics',
            educationLevel: 'High School',
            concept: 'Refraction',
            status: 'Completed',
            explanationCount: 2,
            updatedAt: '2026-12-13T12:00:00.000Z',
          },
        ],
        meta: { page: 1, limit: 5, total: 3 },
      })
      .mockResolvedValueOnce({ items: [], meta: { page: 1, limit: 1, total: 1 } })
      .mockResolvedValueOnce({ items: [], meta: { page: 1, limit: 1, total: 0 } });

    renderApp({ initialEntries: ['/dashboard'], locale: 'en' });

    expect(await screen.findByText('Synthetic Optics Comparison')).toBeInTheDocument();
    // 1 completed, 2 in-progress, 3 total
    expect(screen.getByText('1')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
  });

  it('loads and updates teacher profile while keeping email read-only, then signs out cleanly', async () => {
    const user = userEvent.setup();
    setStoredCredential('active-token');
    authApi.me.mockResolvedValueOnce(MOCK_TEACHER);
    usersApi.getProfile.mockResolvedValueOnce(MOCK_TEACHER);
    usersApi.updateProfile.mockResolvedValueOnce({
      ...MOCK_TEACHER,
      fullName: 'Prof. Layla Mansour',
    });
    authApi.logout.mockResolvedValueOnce(undefined);

    renderApp({ initialEntries: ['/profile'], locale: 'en' });

    const emailInput = await screen.findByLabelText(/Email address/);
    expect(emailInput).toHaveAttribute('readonly');

    const nameInput = screen.getByLabelText(/Full name/);
    await user.clear(nameInput);
    await user.type(nameInput, 'Prof. Layla Mansour');
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Your profile has been updated.')).toBeInTheDocument();
    expect(usersApi.updateProfile).toHaveBeenCalledWith({
      fullName: 'Prof. Layla Mansour',
      subject: MOCK_TEACHER.subject,
      specialization: MOCK_TEACHER.specialization,
      educationLevel: MOCK_TEACHER.educationLevel,
    });

    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    await waitFor(() => {
      expect(getStoredCredential()).toBeNull();
    });
    expect(await screen.findByRole('heading', { name: 'Sign in to Ather' })).toBeInTheDocument();
  });
});
