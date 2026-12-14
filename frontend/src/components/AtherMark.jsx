export function AtherMark({ className = '' }) {
  return (
    <svg
      className={`ather-mark ${className}`.trim()}
      viewBox="0 0 48 48"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M37.7 13.1A19.3 19.3 0 1 0 43.1 25"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path d="m23.3 24.7 12.6-12.2" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="21.8" cy="26.2" r="6" fill="currentColor" />
      <circle className="ather-mark-sun" cx="39.1" cy="9.1" r="7.1" />
    </svg>
  );
}
