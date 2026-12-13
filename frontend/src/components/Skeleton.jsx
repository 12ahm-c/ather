export function Skeleton({ className = '' }) {
  return <div aria-hidden="true" className={`skeleton-shimmer ${className}`} />;
}
