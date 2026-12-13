import { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { authApi } from '../api/auth.api.js';
import { ApiError, mapApiErrorMessage } from '../api/client.js';
import { AlertBanner } from '../components/AlertBanner.jsx';
import { FormField } from '../components/FormField.jsx';
import { useLocale } from '../i18n/LocaleContext.jsx';

export function ResetPasswordPage() {
  const { t } = useLocale();
  const [searchParams] = useSearchParams();
  const [token, setToken] = useState(() => searchParams.get('token') ?? '');
  const [newPassword, setNewPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [succeeded, setSucceeded] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const tokenRef = useRef(null);
  const passwordRef = useRef(null);

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    setFormError('');
    const errors = {};
    if (!token.trim()) {
      errors.token = t.errors.requiredField;
    }
    if (!newPassword) {
      errors.newPassword = t.errors.requiredField;
    } else if (newPassword.length < 8) {
      errors.newPassword = t.errors.passwordTooShort;
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      if (errors.token) tokenRef.current?.focus();
      else if (errors.newPassword) passwordRef.current?.focus();
      return;
    }

    setSubmitting(true);
    setFieldErrors({});
    try {
      await authApi.resetPassword({ token: token.trim(), newPassword });
      setSucceeded(true);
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
        <h1 className="font-display text-2xl font-semibold text-[#142326]">
          {t.auth.resetTitle}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#44575a]">{t.auth.resetSubtitle}</p>

        {succeeded ? (
          <div className="mt-6 space-y-5">
            <AlertBanner variant="success" title={t.auth.resetSuccessTitle}>
              <p>{t.auth.resetSuccessBody}</p>
            </AlertBanner>
            <Link
              to="/login"
              className="inline-flex w-full items-center justify-center rounded-lg bg-[#0d5c57] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#094642]"
            >
              {t.auth.goToLogin}
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
            {formError ? <AlertBanner variant="error">{formError}</AlertBanner> : null}

            <FormField
              ref={tokenRef}
              id="reset-token"
              name="token"
              label={t.auth.fields.token}
              value={token}
              onChange={(e) => {
                setToken(e.target.value);
                if (fieldErrors.token) setFieldErrors((prev) => ({ ...prev, token: undefined }));
              }}
              error={fieldErrors.token}
              dir="ltr"
              required
              disabled={submitting}
            />

            <FormField
              ref={passwordRef}
              id="reset-newPassword"
              name="newPassword"
              type="password"
              label={t.auth.fields.newPassword}
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                if (fieldErrors.newPassword) {
                  setFieldErrors((prev) => ({ ...prev, newPassword: undefined }));
                }
              }}
              error={fieldErrors.newPassword}
              hint={t.auth.hints.password}
              autoComplete="new-password"
              dir="ltr"
              required
              disabled={submitting}
            />

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-[#0d5c57] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#094642] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? t.auth.resetSubmitting : t.auth.resetSubmit}
            </button>

            <p className="text-center text-sm">
              <Link to="/login" className="font-medium text-[#0d5c57] hover:underline">
                {t.auth.backToLogin}
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
