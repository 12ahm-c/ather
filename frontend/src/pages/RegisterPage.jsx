import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { authApi } from '../api/auth.api.js';
import { ApiError, mapApiErrorMessage } from '../api/client.js';
import { AlertBanner } from '../components/AlertBanner.jsx';
import { FormField } from '../components/FormField.jsx';
import { useLocale } from '../i18n/LocaleContext.jsx';

const INITIAL_VALUES = {
  fullName: '',
  email: '',
  password: '',
  subject: '',
  specialization: '',
  educationLevel: '',
};

const FIELD_ORDER = [
  'fullName',
  'email',
  'password',
  'subject',
  'specialization',
  'educationLevel',
];

export function RegisterPage() {
  const { t } = useLocale();
  const [values, setValues] = useState(INITIAL_VALUES);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [createdUser, setCreatedUser] = useState(null);
  const fieldRefs = useRef({});

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[name];
        return next;
      });
    }
  }

  function focusFirstInvalid(errorsObj) {
    for (const key of FIELD_ORDER) {
      if (errorsObj[key] && fieldRefs.current[key]) {
        fieldRefs.current[key].focus();
        break;
      }
    }
  }

  function validateClient() {
    const errors = {};
    for (const key of FIELD_ORDER) {
      if (!values[key].trim()) {
        errors[key] = t.errors.requiredField;
      }
    }
    if (!errors.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
      errors.email = t.errors.invalidEmail;
    }
    if (!errors.password && values.password.length < 8) {
      errors.password = t.errors.passwordTooShort;
    }
    return errors;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    setFormError('');
    const clientErrors = validateClient();
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      focusFirstInvalid(clientErrors);
      return;
    }

    setSubmitting(true);
    setFieldErrors({});
    try {
      const result = await authApi.register({
        fullName: values.fullName.trim(),
        email: values.email.trim(),
        password: values.password,
        subject: values.subject.trim(),
        specialization: values.specialization.trim(),
        educationLevel: values.educationLevel.trim(),
      });
      setCreatedUser(result.user);
    } catch (error) {
      if (error instanceof ApiError && error.fields) {
        setFieldErrors(error.fields);
        focusFirstInvalid(error.fields);
      }
      setFormError(mapApiErrorMessage(error, t));
    } finally {
      setSubmitting(false);
    }
  }

  const errorEntries = FIELD_ORDER.filter((key) => fieldErrors[key]);

  return (
    <div className="mx-auto max-w-xl px-4 py-10 sm:px-6 lg:py-14">
      <div className="rounded-2xl border border-[#e2dfd6] bg-white p-6 sm:p-8">
        <h1 className="font-display text-2xl font-semibold text-[#142326] sm:text-3xl">
          {t.auth.registerTitle}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#44575a]">{t.auth.registerSubtitle}</p>

        {createdUser ? (
          <div className="mt-6 space-y-5">
            <AlertBanner variant="success" title={t.auth.registerSuccessTitle}>
              <p>{t.auth.registerSuccessBody}</p>
            </AlertBanner>
            <Link
              to="/login"
              state={{ registeredEmail: createdUser.email }}
              className="inline-flex w-full items-center justify-center rounded-lg bg-[#0d5c57] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#094642]"
            >
              {t.auth.goToLogin}
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
            {formError ? (
              <AlertBanner variant="error" title={formError}>
                {errorEntries.length > 0 ? (
                  <ul className="mt-1 list-disc space-y-0.5 ps-5 text-xs">
                    {errorEntries.map((key) => (
                      <li key={key}>
                        {t.auth.fields[key]}: {fieldErrors[key]}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </AlertBanner>
            ) : errorEntries.length > 0 ? (
              <AlertBanner variant="error" title={t.errors.summaryHeading}>
                <ul className="mt-1 list-disc space-y-0.5 ps-5 text-xs">
                  {errorEntries.map((key) => (
                    <li key={key}>
                      {t.auth.fields[key]}: {fieldErrors[key]}
                    </li>
                  ))}
                </ul>
              </AlertBanner>
            ) : null}

            <FormField
              ref={(el) => (fieldRefs.current.fullName = el)}
              id="register-fullName"
              name="fullName"
              label={t.auth.fields.fullName}
              value={values.fullName}
              onChange={handleChange}
              error={fieldErrors.fullName}
              autoComplete="name"
              required
              disabled={submitting}
            />

            <FormField
              ref={(el) => (fieldRefs.current.email = el)}
              id="register-email"
              name="email"
              type="email"
              label={t.auth.fields.email}
              value={values.email}
              onChange={handleChange}
              error={fieldErrors.email}
              autoComplete="email"
              dir="ltr"
              required
              disabled={submitting}
            />

            <FormField
              ref={(el) => (fieldRefs.current.password = el)}
              id="register-password"
              name="password"
              type="password"
              label={t.auth.fields.password}
              value={values.password}
              onChange={handleChange}
              error={fieldErrors.password}
              hint={t.auth.hints.password}
              autoComplete="new-password"
              dir="ltr"
              required
              disabled={submitting}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                ref={(el) => (fieldRefs.current.subject = el)}
                id="register-subject"
                name="subject"
                label={t.auth.fields.subject}
                value={values.subject}
                onChange={handleChange}
                error={fieldErrors.subject}
                required
                disabled={submitting}
              />

              <FormField
                ref={(el) => (fieldRefs.current.educationLevel = el)}
                id="register-educationLevel"
                name="educationLevel"
                label={t.auth.fields.educationLevel}
                value={values.educationLevel}
                onChange={handleChange}
                error={fieldErrors.educationLevel}
                required
                disabled={submitting}
              />
            </div>

            <FormField
              ref={(el) => (fieldRefs.current.specialization = el)}
              id="register-specialization"
              name="specialization"
              label={t.auth.fields.specialization}
              value={values.specialization}
              onChange={handleChange}
              error={fieldErrors.specialization}
              required
              disabled={submitting}
            />

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-[#0d5c57] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#094642] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? t.auth.registerSubmitting : t.auth.registerSubmit}
            </button>

            <p className="text-center text-sm text-[#44575a]">
              {t.auth.haveAccount}{' '}
              <Link to="/login" className="font-semibold text-[#0d5c57] hover:underline">
                {t.nav.login}
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
