import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";

import { notesQuery } from "../../api/queries";
import { useUser } from "../../api/session";
import DifficultyChip from "../../components/DifficultyChip";
import Pagination from "../../components/Pagination";
import { Empty, Failure, Loading } from "../../components/States";
import useFilters from "../../hooks/useFilters";
import useTitle from "../../hooks/useTitle";
import { fullTime, plural, timeAgo } from "../../utils/format";
import problemName from "../../utils/problemName";

/** Everything the user wrote about problems. */
function NotesPage() {
  useTitle("Notes");
  const { page } = useFilters();
  const { data, error, isPlaceholderData, refetch } = useQuery(notesQuery(useUser()?.id, page));
  return (
    <main className="page">
      <h1 className="mb-5">Your notes</h1>
      {error ? (
        <Failure error={error} onRetry={refetch} />
      ) : !data ? (
        <Loading />
      ) : data.pagination.total === 0 ? (
        <Empty text="Nothing here yet. Every problem has a tab for notes." />
      ) : (
        <div className={isPlaceholderData ? "opacity-50" : ""} aria-busy={isPlaceholderData}>
          <p className="ws-muted mb-2 text-sm" role="status">
            {plural(data.pagination.total, "note")}
          </p>
          {data.notes.length === 0 && <Empty text="There is nothing on this page." />}
          <ul className={data.notes.length > 0 ? "row-list" : ""}>
            {data.notes.map(({ problem, preview, updatedAt }) => (
              <li key={problem._id}>
                <Link className="row-link flex-wrap" to={`/problems/${problem.slug ?? problem._id}#notes`}>
                  <span className="flex-1 font-semibold">{problemName(problem)}</span>
                  <DifficultyChip difficulty={problem.difficulty} />
                  <time className="ws-muted text-right text-sm sm:w-24" dateTime={updatedAt} title={fullTime(updatedAt)}>
                    {timeAgo(updatedAt)}
                  </time>
                  <span className="ws-muted line-clamp-2 w-full whitespace-pre-line text-sm [overflow-wrap:anywhere]">{preview}</span>
                </Link>
              </li>
            ))}
          </ul>
          <Pagination page={page} totalPages={data.pagination.totalPages} />
        </div>
      )}
    </main>
  );
}

export default NotesPage;
