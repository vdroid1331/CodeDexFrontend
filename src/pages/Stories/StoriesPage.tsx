import { useQuery } from "@tanstack/react-query";
import type { StoryPart, StorySummary } from "codedex-shared/contracts";
import { Link } from "react-router";

import { useUser } from "../../api/session";
import { storiesQuery } from "../../api/stories";
import Pagination from "../../components/Pagination";
import { Empty, Failure, Loading } from "../../components/States";
import useFilters from "../../hooks/useFilters";
import useTitle from "../../hooks/useTitle";
import { fullTime, plural, timeAgo } from "../../utils/format";

const SHORT_NAMES: Record<StoryPart, string> = { situation: "situation", task: "task", action: "action", result: "result", learned: "lesson" };

/** What the user has lived through, to tell in interviews. */
function StoriesPage() {
  useTitle("Your stories");
  const { page } = useFilters();
  const { data, error, isPlaceholderData, refetch } = useQuery(storiesQuery(useUser()?.id, { page }));
  return (
    <main className="page">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto">Your stories</h1>
        <Link className="btn btn-primary btn-sm" to="/stories/new">
          Write a story
        </Link>
      </div>
      <p className="ws-muted mb-5 mt-1">
        Six to eight true stories are enough for most{" "}
        <Link className="link" to="/problems?tag=Behavioral">
          questions about behavior
        </Link>
        . Write each one down once, and link it to the questions it answers. Only you can read them.
      </p>
      {!data ? (
        error ? (
          <Failure error={error} onRetry={refetch} />
        ) : (
          <Loading />
        )
      ) : data.pagination.total === 0 ? (
        <Empty text="You haven't written one yet. Think of a conflict, a mistake, or something you are proud of." />
      ) : (
        <div className={isPlaceholderData ? "opacity-50" : ""} aria-busy={isPlaceholderData}>
          <p className="ws-muted mb-2 text-sm" role="status">
            {data.pagination.total === 1 ? "1 story" : `${data.pagination.total} stories`}
          </p>
          {data.items.length === 0 && <Empty text="There is nothing on this page." />}
          <ul className={data.items.length > 0 ? "row-list" : ""}>
            {data.items.map((story) => (
              <Row key={story.id} story={story} />
            ))}
          </ul>
          <Pagination page={page} totalPages={data.pagination.totalPages} />
        </div>
      )}
    </main>
  );
}

function Row({ story: { id, title, preview, missing, problemIds, updatedAt } }: { story: StorySummary }) {
  return (
    <li>
      <Link className="row-link flex-wrap" to={`/stories/${id}`}>
        <span className="min-w-40 flex-1 font-semibold [overflow-wrap:anywhere]">{title}</span>
        {missing.length > 0 && <span className="ws-chip">Missing: {missing.map((part) => SHORT_NAMES[part]).join(", ")}</span>}
        <span className="ws-muted text-sm">{plural(problemIds.length, "question")}</span>
        <time className="ws-muted text-right text-sm sm:w-24" dateTime={updatedAt} title={fullTime(updatedAt)}>
          {timeAgo(updatedAt)}
        </time>
        {preview && <span className="ws-muted line-clamp-2 w-full text-sm [overflow-wrap:anywhere]">{preview}</span>}
      </Link>
    </li>
  );
}

export default StoriesPage;
