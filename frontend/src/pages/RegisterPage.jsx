import { useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AtherMark } from '../components/AtherMark.jsx';
import { authApi } from '../api/auth.api.js';
import { ApiError, mapApiErrorMessage } from '../api/client.js';
import { AlertBanner } from '../components/AlertBanner.jsx';
import { FormField } from '../components/FormField.jsx';
import { useLocale } from '../i18n/LocaleContext.jsx';

const INITIAL_VALUES = {
  fullName: '',
  email: '',
  password: '',
};

const FIELD_ORDER = [
  'fullName',
  'email',
  'password',
];

export function RegisterPage() {
  const { t } = useLocale();
  const [values, setValues] = useState(INITIAL_VALUES);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [createdUser, setCreatedUser] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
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
    <div className="auth-page auth-register-page">
      <div className="auth-card auth-register-card">
        <AtherMark className="auth-card-mark" />
        <h1 className="auth-title">
          {t.auth.registerTitle}
        </h1>
        <p className="auth-subtitle">{t.auth.registerSubtitle}</p>

        {createdUser ? (
          <div className="mt-6 space-y-5">
            <AlertBanner variant="success" title={t.auth.registerSuccessTitle}>
              <p>{t.auth.registerSuccessBody}</p>
            </AlertBanner>
            <Link
              to="/login"
              state={{ registeredEmail: createdUser.email }}
              className="auth-submit inline-flex w-full items-center justify-center"
            >
              {t.auth.goToLogin}
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="auth-form mt-6 space-y-5">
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
              placeholder={t.auth.fullNamePlaceholder}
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
              placeholder={t.auth.emailPlaceholder}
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
              type={showPassword ? 'text' : 'password'}
              label={t.auth.fields.password}
              value={values.password}
              onChange={handleChange}
              placeholder={t.auth.passwordPlaceholder}
              error={fieldErrors.password}
              autoComplete="new-password"
              dir="ltr"
              trailingAction={(
                <button
                  type="button"
                  className="auth-password-toggle"
                  aria-label={showPassword ? t.auth.hidePassword : t.auth.showPassword}
                  onClick={() => setShowPassword((visible) => !visible)}
                >
                  {showPassword ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
                </button>
              )}
              required
              disabled={submitting}
            />

            <button
              type="submit"
              disabled={submitting}
              className="auth-submit w-full disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? t.auth.registerSubmitting : t.auth.registerSubmit}
            </button>

            <p className="auth-form-footer">
              {t.auth.haveAccount}{' '}
              <Link to="/login" className="auth-inline-link">
                {t.nav.login}
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
