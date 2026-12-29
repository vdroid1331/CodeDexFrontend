import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";

import { type Contest, contestQuery, isVirtualRunning } from "../../api/contests";
import { useUser } from "../../api/session";
import Countdown from "../../components/Countdown";

/** Above the problem: the time that is left, and the other problems of the contest. */
function ContestBar({ contest: loaded, problemId: shownId }: { contest: Contest; problemId: string }) {
  const user = useUser();
  const { data: contest = loaded } = useQuery(contestQuery(user?.id, loaded.id));
  const { id, title, phase, endsAt, virtual, problems = [], announcements, ahead } = contest;
  const isVirtual = isVirtualRunning(contest);
  const isRunning = phase === "running" || isVirtual;
  const slug = problems.find(({ problemId }) => problemId === shownId)?.slug;
  return (
    <nav className="contest-bar" aria-label="Contest">
      <Link className="truncate font-semibold hover:underline" to={`/contests/${id}`}>
        {title}
      </Link>
      <span className="ws-muted flex-none">
        {isRunning ? (
          <Countdown to={isVirtual ? virtual!.endsAt : endsAt} ahead={ahead} />
        ) : phase === "finished" ? (
          <>
            This is over.{" "}
            <Link className="link" to={`/problems/${slug ?? shownId}`}>
              Submit it for practice
            </Link>
          </>
        ) : (
          "The time is over"
        )}
      </span>
      <span className="flex gap-1">
        {problems.map(({ problemId, label, title, progress }) => (
          <Link key={problemId} aria-current={problemId === shownId ? "page" : undefined} className={`ws-chip aria-[current]:underline ${progress === "solved" ? "ws-easy" : progress ? "ws-medium" : ""}`} to={`/contests/${id}/problems/${problemId}`} title={title}>
            {label}
          </Link>
        ))}
      </span>
      {phase === "running" && announcements[0] && (
        <span className="ws-warn min-w-0 truncate" role="status" title={announcements[0].text}>
          {announcements[0].text}
        </span>
      )}
    </nav>
  );
}

export default ContestBar;
