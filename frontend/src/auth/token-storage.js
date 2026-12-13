const CREDENTIAL_STORAGE_KEY = 'ather.session.credential';

/**
 * Tab-scoped bearer credential storage (P1-DEC-01).
 * Never stores passwords, password hashes, or backend/AI secrets.
 */
export function getStoredCredential() {
  try {
    return window.sessionStorage.getItem(CREDENTIAL_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredCredential(credential) {
  try {
    if (credential) {
      window.sessionStorage.setItem(CREDENTIAL_STORAGE_KEY, credential);
    } else {
      window.sessionStorage.removeItem(CREDENTIAL_STORAGE_KEY);
    }
  } catch {
    // Ignore storage restriction errors
  }
}

export function clearStoredCredential() {
  try {
    window.sessionStorage.removeItem(CREDENTIAL_STORAGE_KEY);
  } catch {
    // Ignore storage restriction errors
  }
}
