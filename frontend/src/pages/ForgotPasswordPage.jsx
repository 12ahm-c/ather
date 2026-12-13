import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { authApi } from '../api/auth.api.js';
import { ApiError, mapApiErrorMessage } from '../api/client.js';
import { AlertBanner } from '../components/AlertBanner.jsx';
import { FormField } from '../components/FormField.jsx';
import { useLocale } from '../i18n/LocaleContext.jsx';

export function ForgotPasswordPage() {
  const { t } = useLocale();
  const [email, setEmail] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [formError, setFormError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const emailRef = useRef(null);

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    setFormError('');
    if (!email.trim()) {
      setFieldError(t.errors.requiredField);
      emailRef.current?.focus();
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFieldError(t.errors.invalidEmail);
      emailRef.current?.focus();
      return;
    }

    setSubmitting(true);
    setFieldError('');
    try {
      await authApi.forgotPassword({ email: email.trim() });
      setSubmitted(true);
    } catch (error) {
      if (error instanceof ApiError && error.fields?.email) {
        setFieldError(error.fields.email);
      }
      setFormError(mapApiErrorMessage(error, t));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6 lg:py-16">
      <div className="rounded-2xl border border-[#e2dfd6] bg-white p-6 sm:p-8">
        <h1 className="font-display text-2xl font-semibold text-[#142326]">
          {t.auth.forgotTitle}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#44575a]">{t.auth.forgotSubtitle}</p>

        {submitted ? (
          <div className="mt-6 space-y-5">
            <AlertBanner variant="success" title={t.auth.forgotSuccessTitle}>
              <p>{t.auth.forgotSuccessBody}</p>
            </AlertBanner>
            <div className="flex flex-col gap-2.5">
              <Link
                to="/reset-password"
                className="inline-flex w-full items-center justify-center rounded-lg bg-[#0d5c57] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#094642]"
              >
                {t.auth.goToReset}
              </Link>
              <Link
                to="/login"
                className="text-center text-sm font-medium text-[#0d5c57] hover:underline"
              >
                {t.auth.backToLogin}
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
            {formError ? <AlertBanner variant="error">{formError}</AlertBanner> : null}

            <FormField
              ref={emailRef}
              id="forgot-email"
              name="email"
              type="email"
              label={t.auth.fields.email}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (fieldError) setFieldError('');
              }}
              error={fieldError}
              autoComplete="email"
              dir="ltr"
              required
              disabled={submitting}
            />

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-[#0d5c57] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#094642] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? t.auth.forgotSubmitting : t.auth.forgotSubmit}
            </button>

            <div className="space-y-2 pt-1 text-center text-sm text-[#44575a]">
              <p>
                {t.auth.haveResetToken}{' '}
                <Link to="/reset-password" className="font-semibold text-[#0d5c57] hover:underline">
                  {t.auth.goToReset}
                </Link>
              </p>
              <p>
                <Link to="/login" className="font-medium text-[#44575a] hover:text-[#142326] hover:underline">
                  {t.auth.backToLogin}
                </Link>
              </p>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
