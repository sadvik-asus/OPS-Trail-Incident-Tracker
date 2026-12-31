export function Loading({ label = 'Loading…' }) {
  return <div className="feedback" role="status">{label}</div>;
}

export function ErrorMessage({ children, onRetry }) {
  return (
    <div className="feedback feedback-error" role="alert">
      <span>{children}</span>
      {onRetry && <button className="button button-small" onClick={onRetry} type="button">Retry</button>}
    </div>
  );
}

export function EmptyState({ title, children, action }) {
  return (
    <div className="empty-state">
      <div className="empty-icon" aria-hidden="true">○</div>
      <h2>{title}</h2>
      <p>{children}</p>
      {action}
    </div>
  );
}
