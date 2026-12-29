import { useQuery } from "@tanstack/react-query";
import { CONTEST_LISTS, type ContestList, type ContestSummary } from "codedex-shared/contracts";
import { Link } from "react-router";

import { contestsQuery } from "../../api/contests";
import { useUser } from "../../api/session";
import Pagination from "../../components/Pagination";
import { Empty, Failure, Loading } from "../../components/States";
import useFilters from "../../hooks/useFilters";
import useTitle from "../../hooks/useTitle";
import { formatMinutes, fullTime, plural } from "../../utils/format";
import PhaseChip from "./PhaseChip";

const NAMES: Record<ContestList, string> = { current: "Now and next", past: "Past" };
const NOTHING: Record<ContestList, string> = { current: "No contest is planned right now. You can replay a past one.", past: "No contest is over yet." };

function ContestsPage() {
  useTitle("Contests");
  const user = useUser();
  const { page, oneOf, set } = useFilters();
  const list = oneOf("list", CONTEST_LISTS) ?? "current";
  const { data, error, isPlaceholderData, refetch } = useQuery(contestsQuery(user === null ? null : user?.id, list, page));

  return (
    <main className="page">
      <div className="mb-5 flex items-center justify-between gap-4">
        <h1>Contests</h1>
        <Link className="btn btn-sm" to="/ratings">
          Ratings
        </Link>
      </div>
      <div className="join mb-4" role="group" aria-label="Which contests">
        {CONTEST_LISTS.map((value) => (
          <button key={value} className={`btn join-item btn-sm ${value === list ? "btn-active" : ""}`} aria-pressed={value === list} onClick={() => set({ list: value === "current" ? "" : value })}>
            {NAMES[value]}
          </button>
        ))}
      </div>
      {!data ? (
        error ? (
          <Failure error={error} onRetry={refetch} />
        ) : (
          <Loading />
        )
      ) : (
        <div className={isPlaceholderData ? "opacity-50" : ""} aria-busy={isPlaceholderData}>
          {data.items.length > 0 ? (
            <ul className="row-list">
              {data.items.map((contest) => (
                <Row key={contest.id} contest={contest} />
              ))}
            </ul>
          ) : (
            <Empty text={data.pagination.total > 0 ? "There is nothing on this page." : NOTHING[list]} />
          )}
          <Pagination page={page} totalPages={data.pagination.totalPages} />
        </div>
      )}
    </main>
  );
}

function Row({ contest: { id, title, startsAt, durationMinutes, phase, isRated, isRegistered, problemCount, participantCount } }: { contest: ContestSummary }) {
  return (
    <li>
      <Link className="row-link flex-wrap" to={`/contests/${id}`}>
        <span className="min-w-0 flex-1 basis-56">
          <span className="block font-semibold [overflow-wrap:anywhere]">{title}</span>
          <span className="ws-muted block text-sm">
            <time dateTime={startsAt}>{fullTime(startsAt)}</time> · {formatMinutes(durationMinutes)} · {plural(problemCount, "problem")}
          </span>
        </span>
        <span className="flex flex-wrap items-center gap-2">
          {isRegistered && <span className="ws-chip">You are in it</span>}
          {isRated && <span className="ws-chip">Rated</span>}
          <PhaseChip phase={phase} />
        </span>
        <span className="ws-muted w-28 text-right text-sm max-sm:w-auto">{plural(participantCount, "participant")}</span>
      </Link>
    </li>
  );
}

export default ContestsPage;
