import { Link, useSearchParams } from "react-router";

type PageLinkProps = { page: number; label: string; disabled: boolean };

function PageLink({ page, label, disabled }: PageLinkProps) {
  const [searchParams] = useSearchParams();
  if (disabled) {
    return (
      <span className="join-item btn btn-sm btn-disabled" aria-disabled="true">
        {label}
      </span>
    );
  }
  const target = new URLSearchParams(searchParams); // keeps the filters
  target.set("page", String(page));
  return (
    <Link className="join-item btn btn-sm" to={`?${target}`}>
      {label}
    </Link>
  );
}

/** Links that set ?page=, so that pages can be shared and the back button works. */
function Pagination({ page, totalPages }: { page: number; totalPages: number }) {
  if (totalPages <= 1 && page === 1) return null;
  const last = Math.max(totalPages, 1);
  return (
    <nav className="flex flex-wrap items-center justify-center gap-4 mt-6" aria-label="Pages">
      <div className="join">
        <PageLink page={1} label="First" disabled={page === 1} />
        {/* From a page past the end, go back to the last real one */}
        <PageLink page={Math.min(page - 1, last)} label="Previous" disabled={page === 1} />
        <PageLink page={page + 1} label="Next" disabled={page >= last} />
        <PageLink page={last} label="Last" disabled={page === last} />
      </div>
      <span>
        Page {page} of {last}
      </span>
    </nav>
  );
}

export default Pagination;
