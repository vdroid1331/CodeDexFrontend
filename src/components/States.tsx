import errorMessage from "../utils/errorMessage";

/** Gray rows in the place of what is still on its way. */
export function Loading({ rows = 5 }: { rows?: number }) {
  return (
    <div role="status" className="flex flex-col gap-2">
      <span className="sr-only">Loading…</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton h-11 rounded-lg" />
      ))}
    </div>
  );
}

export function Failure({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div role="alert" className="card-box flex flex-wrap items-center gap-4">
      <p className="mr-auto">{errorMessage(error)}</p>
      {onRetry && (
        <button className="btn btn-sm" onClick={() => onRetry()}>
          Try again
        </button>
      )}
    </div>
  );
}

export function Empty({ text }: { text: string }) {
  return <p className="card-box ws-muted">{text}</p>;
}
