import { useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ApiError, mapApiErrorMessage } from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { AlertBanner } from '../components/AlertBanner.jsx';
import { FormField } from '../components/FormField.jsx';
import { useLocale } from '../i18n/LocaleContext.jsx';

function sanitizeReturnPath(path) {
  if (typeof path === 'string' && path.startsWith('/') && !path.startsWith('//')) {
    return path;
  }
  return '/dashboard';
}

export function LoginPage() {
  const { t } = useLocale();
  const { isAuthenticated, signIn } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [email, setEmail] = useState(() => location.state?.registeredEmail ?? '');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  if (isAuthenticated) {
    return <Navigate to={sanitizeReturnPath(location.state?.from)} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    setFormError('');
    const errors = {};
    if (!email.trim()) {
      errors.email = t.errors.requiredField;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = t.errors.invalidEmail;
    }
    if (!password) {
      errors.password = t.errors.requiredField;
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      if (errors.email) emailRef.current?.focus();
      else if (errors.password) passwordRef.current?.focus();
      return;
    }

    setSubmitting(true);
    setFieldErrors({});
    try {
      await signIn({ email: email.trim(), password });
      navigate(sanitizeReturnPath(location.state?.from), { replace: true });
    } catch (error) {
      if (error instanceof ApiError && error.fields) {
        setFieldErrors(error.fields);
      }
      setFormError(mapApiErrorMessage(error, t));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6 lg:py-16">
      <div className="rounded-2xl border border-[#e2dfd6] bg-white p-6 sm:p-8">
        <h1 className="font-display text-2xl font-semibold text-[#142326] sm:text-3xl">
          {t.auth.loginTitle}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#44575a]">{t.auth.loginSubtitle}</p>

        <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
          {formError ? <AlertBanner variant="error">{formError}</AlertBanner> : null}

          <FormField
            ref={emailRef}
            id="login-email"
            name="email"
            type="email"
            label={t.auth.fields.email}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
            }}
            error={fieldErrors.email}
            autoComplete="email"
            dir="ltr"
            required
            disabled={submitting}
          />

          <FormField
            ref={passwordRef}
            id="login-password"
            name="password"
            type="password"
            label={t.auth.fields.password}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }));
            }}
            error={fieldErrors.password}
            autoComplete="current-password"
            dir="ltr"
            required
            disabled={submitting}
          />

          <div className="flex justify-end">
            <Link
              to="/forgot-password"
              className="text-xs font-medium text-[#0d5c57] hover:underline"
            >
              {t.auth.forgotLink}
            </Link>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-lg bg-[#0d5c57] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#094642] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? t.auth.loginSubmitting : t.auth.loginSubmit}
          </button>

          <p className="text-center text-sm text-[#44575a]">
            {t.auth.noAccount}{' '}
            <Link to="/register" className="font-semibold text-[#0d5c57] hover:underline">
              {t.nav.register}
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
