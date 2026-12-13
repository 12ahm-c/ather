import { useCallback, useEffect, useRef, useState } from 'react';
import { KeyRound, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { usersApi } from '../api/users.api.js';
import { ApiError, mapApiErrorMessage } from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { AlertBanner } from '../components/AlertBanner.jsx';
import { FormField } from '../components/FormField.jsx';
import { Skeleton } from '../components/Skeleton.jsx';
import { useLocale } from '../i18n/LocaleContext.jsx';

const EDITABLE_FIELDS = ['fullName', 'subject', 'specialization', 'educationLevel'];

export function ProfileSettingsPage() {
  const { t } = useLocale();
  const { updateUser } = useAuth();

  const [loadStatus, setLoadStatus] = useState('loading'); // 'loading' | 'ready' | 'error'
  const [loadError, setLoadError] = useState('');
  const [email, setEmail] = useState('');
  const [values, setValues] = useState({
    fullName: '',
    subject: '',
    specialization: '',
    educationLevel: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [saveError, setSaveError] = useState('');
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saving, setSaving] = useState(false);

  const fieldRefs = useRef({});

  const fetchProfile = useCallback(async () => {
    setLoadStatus('loading');
    setLoadError('');
    try {
      const profile = await usersApi.getProfile();
      setEmail(profile.email);
      setValues({
        fullName: profile.fullName ?? '',
        subject: profile.subject ?? '',
        specialization: profile.specialization ?? '',
        educationLevel: profile.educationLevel ?? '',
      });
      updateUser(profile);
      setLoadStatus('ready');
    } catch (error) {
      setLoadError(mapApiErrorMessage(error, t) || t.profile.loadError);
      setLoadStatus('error');
    }
  }, [t, updateUser]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    setSaveSuccess(false);
    if (fieldErrors[name]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  }

  function focusFirstInvalid(errorsObj) {
    for (const key of EDITABLE_FIELDS) {
      if (errorsObj[key] && fieldRefs.current[key]) {
        fieldRefs.current[key].focus();
        break;
      }
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;

    setSaveError('');
    setSaveSuccess(false);

    const errors = {};
    for (const key of EDITABLE_FIELDS) {
      if (!values[key].trim()) {
        errors[key] = t.errors.requiredField;
      }
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      focusFirstInvalid(errors);
      return;
    }

    setSaving(true);
    setFieldErrors({});
    try {
      const updated = await usersApi.updateProfile({
        fullName: values.fullName.trim(),
        subject: values.subject.trim(),
        specialization: values.specialization.trim(),
        educationLevel: values.educationLevel.trim(),
      });
      updateUser(updated);
      setSaveSuccess(true);
    } catch (error) {
      if (error instanceof ApiError && error.fields) {
        setFieldErrors(error.fields);
        focusFirstInvalid(error.fields);
      }
      setSaveError(mapApiErrorMessage(error, t));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="border-b border-[#e2dfd6] pb-5">
        <h1 className="font-display text-2xl font-semibold text-[#142326] sm:text-3xl">
          {t.profile.title}
        </h1>
        <p className="mt-1.5 text-sm text-[#44575a]">{t.profile.subtitle}</p>
      </div>

      {loadStatus === 'loading' ? (
        <div
          className="space-y-4 rounded-2xl border border-[#e2dfd6] bg-white p-6"
          role="status"
          aria-label="Loading profile"
        >
          <Skeleton className="h-11 w-full rounded-lg" />
          <Skeleton className="h-11 w-full rounded-lg" />
          <Skeleton className="h-11 w-full rounded-lg" />
          <Skeleton className="h-11 w-full rounded-lg" />
        </div>
      ) : loadStatus === 'error' ? (
        <AlertBanner
          variant="error"
          title={t.profile.loadError}
          action={
            <button
              type="button"
              onClick={fetchProfile}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#d69894] bg-white px-3 py-1.5 text-xs font-semibold text-[#7a1f1b] hover:bg-[#fdeceb]"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.profile.retry}</span>
            </button>
          }
        >
          <p>{loadError}</p>
        </AlertBanner>
      ) : (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="space-y-5 rounded-2xl border border-[#e2dfd6] bg-white p-6 sm:p-8"
        >
          {saveSuccess ? (
            <AlertBanner variant="success">{t.profile.savedSuccess}</AlertBanner>
          ) : null}

          {saveError ? <AlertBanner variant="error">{saveError}</AlertBanner> : null}

          <FormField
            id="profile-email"
            name="email"
            type="email"
            label={t.auth.fields.email}
            value={email}
            onChange={() => {}}
            hint={t.auth.hints.emailReadOnly}
            dir="ltr"
            readOnly
          />

          <FormField
            ref={(el) => (fieldRefs.current.fullName = el)}
            id="profile-fullName"
            name="fullName"
            label={t.auth.fields.fullName}
            value={values.fullName}
            onChange={handleChange}
            error={fieldErrors.fullName}
            autoComplete="name"
            required
            disabled={saving}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              ref={(el) => (fieldRefs.current.subject = el)}
              id="profile-subject"
              name="subject"
              label={t.auth.fields.subject}
              value={values.subject}
              onChange={handleChange}
              error={fieldErrors.subject}
              required
              disabled={saving}
            />

            <FormField
              ref={(el) => (fieldRefs.current.educationLevel = el)}
              id="profile-educationLevel"
              name="educationLevel"
              label={t.auth.fields.educationLevel}
              value={values.educationLevel}
              onChange={handleChange}
              error={fieldErrors.educationLevel}
              required
              disabled={saving}
            />
          </div>

          <FormField
            ref={(el) => (fieldRefs.current.specialization = el)}
            id="profile-specialization"
            name="specialization"
            label={t.auth.fields.specialization}
            value={values.specialization}
            onChange={handleChange}
            error={fieldErrors.specialization}
            required
            disabled={saving}
          />

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#0d5c57] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#094642] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? t.profile.saving : t.profile.save}
            </button>
          </div>
        </form>
      )}

      <section
        aria-labelledby="account-recovery-heading"
        className="rounded-2xl border border-[#e2dfd6] bg-white p-6"
      >
        <div className="flex items-start gap-3">
          <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-[#0d5c57]" aria-hidden="true" />
          <div className="space-y-2">
            <h2
              id="account-recovery-heading"
              className="text-base font-semibold text-[#142326]"
            >
              {t.profile.accountSecurityTitle}
            </h2>
            <p className="text-sm leading-relaxed text-[#44575a]">
              {t.profile.accountSecurityBody}
            </p>
            <Link
              to="/forgot-password"
              className="inline-block text-sm font-semibold text-[#0d5c57] hover:underline"
            >
              {t.profile.openRecovery}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
