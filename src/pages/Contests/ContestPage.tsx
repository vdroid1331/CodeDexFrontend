import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { ContestProblem } from "codedex-shared/contracts";
import { useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";

import { type Contest, contestQuery, forgetContests, isVirtualRunning, register, startVirtual, unregister } from "../../api/contests";
import { useUser } from "../../api/session";
import Countdown from "../../components/Countdown";
import Dialog from "../../components/Dialog";
import DifficultyChip from "../../components/DifficultyChip";
import Icon from "../../components/Icon";
import { Empty, Failure, Loading } from "../../components/States";
import UserText from "../../components/UserText";
import useAction from "../../hooks/useAction";
import useFilters from "../../hooks/useFilters";
import useTitle from "../../hooks/useTitle";
import { formatMinutes, fullTime, plural } from "../../utils/format";
import { loginPath } from "../../utils/nextPath";
import PhaseChip from "./PhaseChip";
import StandingsTable from "./StandingsTable";

type Action = "register" | "leave" | "virtual";
const ACTIONS = { register, leave: unregister, virtual: startVirtual };

/** What can be done right now, with the time that is left for it. */
function Status({ contest }: { contest: Contest }) {
  const { id, phase, startsAt, endsAt, durationMinutes, isRegistered, isRated, virtual, ahead } = contest;
  const user = useUser();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const queryClient = useQueryClient();
  const { run, isBusy, error } = useAction();
  const [isAsking, setIsAsking] = useState(false);

  const start = async (action: Action) => {
    if (!user) return navigate(loginPath(pathname));
    if (await run(async () => queryClient.setQueryData(contestQuery(user.id, id).queryKey, await ACTIONS[action](id)))) forgetContests(queryClient);
  };
  const isVirtual = isVirtualRunning(contest);

  return (
    <section className="card-box mb-5 flex flex-wrap items-center gap-x-8 gap-y-3" aria-label="Status">
      {(phase === "upcoming" || phase === "running" || isVirtual) && (
        <p>
          <span className="ws-muted block text-sm">{phase === "upcoming" ? "Starts in" : isVirtual ? "Your virtual contest ends in" : "Ends in"}</span>
          <b className="text-2xl">
            <Countdown to={phase === "upcoming" ? startsAt : isVirtual ? virtual!.endsAt : endsAt} ahead={ahead} />
          </b>
        </p>
      )}
      <p className="ws-muted min-w-0 flex-1 basis-60 text-sm">
        {phase === "upcoming" && (isRegistered ? "You are in. The problems appear here at the start." : "Register now, or at any time until the end.")}
        {phase === "running" && (isRegistered ? `Good luck!${isRated ? " This contest counts for your rating once you submit something." : ""}` : "You can still join. The time is the same for everyone.")}
        {phase === "finishing" && "The time is over. The last submissions are being judged, then the final standings appear."}
        {phase === "finished" &&
          (isVirtual
            ? "Your submissions here count for your virtual contest."
            : `This contest is over. In a virtual contest you have ${formatMinutes(durationMinutes)}, and see the standings as they were at each moment.`)}
      </p>
      {(phase === "upcoming" || phase === "running") && !isRegistered && (
        <button className="btn btn-primary btn-sm" disabled={isBusy} onClick={() => start("register")}>
          Register
        </button>
      )}
      {phase === "upcoming" && isRegistered && (
        <button className="btn btn-sm" disabled={isBusy} onClick={() => start("leave")}>
          Leave
        </button>
      )}
      {phase === "finished" && !isVirtual && (
        <button className="btn btn-sm" disabled={isBusy} onClick={() => (user && virtual ? setIsAsking(true) : start("virtual"))}>
          {virtual ? "Start again" : "Start a virtual contest"}
        </button>
      )}
      {error && (
        <p role="alert" className="ws-bad w-full text-sm">
          {error}
        </p>
      )}
      {isAsking && (
        <Dialog title="Start another virtual contest" onClose={() => setIsAsking(false)}>
          <p>It replaces your last one, whose place in the standings is lost. Your submissions stay.</p>
          <div className="flex justify-end gap-2">
            <button className="btn btn-sm" onClick={() => setIsAsking(false)}>
              Cancel
            </button>
            <button
              className="btn btn-primary btn-sm"
              onClick={() => {
                setIsAsking(false);
                start("virtual");
              }}
            >
              Start
            </button>
          </div>
        </Dialog>
      )}
    </section>
  );
}

function Problems({ contest }: { contest: Contest }) {
  const { id, problems, phase, problemCount } = contest;
  if (!problems) {
    return <Empty text={phase === "upcoming" ? `${plural(problemCount, "problem")}, which nobody can see before the start.` : "Register for this contest to see its problems."} />;
  }
  return (
    <ul className="row-list">
      {problems.map((problem) => (
        <ProblemRow key={problem.problemId} problem={problem} path={phase === "finished" && !isVirtualRunning(contest) ? `/problems/${problem.slug ?? problem.problemId}` : `/contests/${id}/problems/${problem.problemId}`} />
      ))}
    </ul>
  );
}

function ProblemRow({ path, problem: { label, title, difficulty, points, progress } }: { path: string; problem: ContestProblem }) {
  return (
    <li>
      <Link className="row-link" to={path}>
        <b className="w-5">{label}</b>
        <span className="flex-1">{title}</span>
        {progress && (
          <span className={progress === "solved" ? "ws-good" : "ws-warn"} title={progress === "solved" ? "Solved" : "Attempted"}>
            {progress === "solved" ? <Icon name="solved" /> : <span className="ws-dot" />}
            <span className="sr-only">{progress === "solved" ? "Solved" : "Attempted"}</span>
          </span>
        )}
        <DifficultyChip difficulty={difficulty} />
        <span className="ws-muted w-20 text-right text-sm">{plural(points, "point")}</span>
      </Link>
    </li>
  );
}

const TABS = ["problems", "standings", "virtual"] as const;
const TAB_NAMES = { problems: "Problems", standings: "Standings", virtual: "Your virtual contest" };

function ContestView({ contest }: { contest: Contest }) {
  const { title, description, phase, startsAt, durationMinutes, participantCount, isRated, isRatingDone, announcements, disqualified, virtual, penaltyMinutes, freezeMinutes } = contest;
  const { oneOf, set } = useFilters();
  const tabs = TABS.filter((tab) => (tab === "problems" ? true : tab === "standings" ? phase !== "upcoming" : virtual));
  const tab = oneOf("tab", tabs) ?? "problems";
  return (
    <>
      <div className="mb-1 flex flex-wrap items-center gap-3">
        <h1 className="[overflow-wrap:anywhere]">{title}</h1>
        <PhaseChip phase={phase} />
        {isRated && <span className="ws-chip">{isRatingDone ? "Ratings updated" : "Rated"}</span>}
      </div>
      <p className="ws-muted mb-5 text-sm">
        <time dateTime={startsAt}>{fullTime(startsAt)}</time> · {formatMinutes(durationMinutes)} · {plural(participantCount, "participant")}
      </p>
      <Status contest={contest} />
      {disqualified && (
        <p role="alert" className="card-box mb-5">
          <b className="ws-bad">You were disqualified.</b> {disqualified}
        </p>
      )}
      {announcements.length > 0 && (
        <section className="card-box mb-5" aria-label="Announcements">
          <h2 className="mb-2">Announcements</h2>
          <ul className="flex flex-col gap-2">
            {announcements.map(({ text, at }) => (
              <li key={at} className="[overflow-wrap:anywhere]">
                <time className="ws-muted mr-2 text-sm" dateTime={at}>
                  {fullTime(at)}
                </time>
                {text}
              </li>
            ))}
          </ul>
        </section>
      )}
      <div className="join mb-4" role="group" aria-label="Parts of the contest">
        {tabs.map((value) => (
          <button key={value} className={`btn join-item btn-sm ${value === tab ? "btn-active" : ""}`} aria-pressed={value === tab} onClick={() => set({ tab: value === "problems" ? "" : value })}>
            {TAB_NAMES[value]}
          </button>
        ))}
      </div>
      {tab === "problems" ? (
        <>
          <Problems contest={contest} />
          {description && (
            <section className="card-box mt-5" aria-label="About this contest">
              <UserText markdown={description} />
            </section>
          )}
          <p className="ws-muted mt-4 text-sm">
            More points win. With the same points, the one with less penalty is ahead: the time of the last solved problem, and {plural(penaltyMinutes, "minute")} for each wrong try before it was solved. Compile errors cost nothing.
            {freezeMinutes > 0 && ` For the last ${formatMinutes(freezeMinutes)}, the standings show no new results.`}
          </p>
        </>
      ) : (
        <StandingsTable key={tab} contest={contest} isVirtual={tab === "virtual"} />
      )}
    </>
  );
}

function ContestPage() {
  const { id = "" } = useParams();
  const user = useUser();
  const { data, error, refetch } = useQuery(contestQuery(user === null ? null : user?.id, id));
  useTitle(data?.title ?? "Contest");
  return (
    <main className="page">
      <Link className="ws-muted mb-4 inline-flex items-center gap-1 text-sm hover:underline" to="/contests">
        <Icon name="back" />
        All contests
      </Link>
      {data ? <ContestView key={id} contest={data} /> : error ? <Failure error={error} onRetry={refetch} /> : <Loading rows={6} />}
    </main>
  );
}

export default ContestPage;
