import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";

import { type Interview, interviewQuery } from "../../api/interviews";
import { useUser } from "../../api/session";
import Countdown from "../../components/Countdown";

/** Above the problem: the time that is left, and the other problems of the interview. */
function InterviewBar({ interview: loaded, problemId: shownId }: { interview: Interview; problemId: string }) {
  const { data: interview = loaded } = useQuery(interviewQuery(useUser()?.id, loaded.id));
  const { id, isRunning, endsAt, ahead, problems } = interview;
  return (
    <nav className="contest-bar" aria-label="Interview">
      <Link className="font-semibold hover:underline" to={`/interviews/${id}`}>
        Practice interview
      </Link>
      <span className="ws-muted flex-none">
        {isRunning ? (
          <Countdown to={endsAt} ahead={ahead} />
        ) : (
          <>
            This is over.{" "}
            <Link className="link" to={`/interviews/${id}`}>
              See how it went
            </Link>
          </>
        )}
      </span>
      <span className="flex gap-1">
        {problems.length > 1 && problems.map(({ problemId, title, solvedAt, attemptId, tries }, i) => (
          <Link key={problemId} aria-current={problemId === shownId ? "page" : undefined} className={`ws-chip aria-[current]:underline ${solvedAt !== undefined || attemptId ? "ws-easy" : tries > 0 ? "ws-medium" : ""}`} to={`/interviews/${id}/problems/${problemId}`} title={title}>
            {i + 1}
          </Link>
        ))}
      </span>
    </nav>
  );
}

export default InterviewBar;
