import { useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ApiError, mapApiErrorMessage } from '../api/client.js';
import { useAuth } from '../auth/AuthContext.jsx';
import { AtherMark } from '../components/AtherMark.jsx';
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
  const [showPassword, setShowPassword] = useState(false);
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
    <div className="auth-page auth-login-page">
      <div className="auth-card auth-login-card">
        <AtherMark className="auth-card-mark" />
        <h1 className="auth-title">
          {t.auth.loginTitle}
        </h1>
        <p className="auth-subtitle">{t.auth.loginSubtitle}</p>

        <form onSubmit={handleSubmit} noValidate className="auth-form mt-6 space-y-5">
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
            placeholder={t.auth.emailPlaceholder}
            autoComplete="email"
            dir="ltr"
            required
            disabled={submitting}
          />

          <FormField
            ref={passwordRef}
            id="login-password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            label={t.auth.fields.password}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }));
            }}
            error={fieldErrors.password}
            placeholder={t.auth.passwordPlaceholder}
            autoComplete="current-password"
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
            {submitting ? t.auth.loginSubmitting : t.auth.loginSubmit}
          </button>

          <p className="auth-form-footer">
            {t.auth.noAccount}{' '}
            <Link to="/register" className="auth-inline-link">
              {t.nav.register}
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
