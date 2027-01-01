import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { LoopRun, LoopRunRound } from "codedex-shared/contracts";
import { Link, useParams } from "react-router";

import { forgetInterviews } from "../../api/interviews";
import { endLoop, loopQuery, runKey, runQuery, skipRound, startRound } from "../../api/loops";
import { forgetAssessments } from "../../api/questions";
import { useUser } from "../../api/session";
import Icon from "../../components/Icon";
import { Failure, Loading } from "../../components/States";
import useAction from "../../hooks/useAction";
import useTitle from "../../hooks/useTitle";
import { formatMinutes, fullTime, plural } from "../../utils/format";
import { Progress } from "../Learn/parts";
import { describeRound } from "./describeRound";
import Plans from "./Plans";

const STATES = { waiting: ["Later", ""], running: ["Running", "ws-easy"], done: ["Done", "ws-easy"], skipped: ["Skipped", ""] } as const;
/** From here on, a round went well */
const GOOD = 70;

function LoopRunPage() {
  const { id = "" } = useParams();
  const { data, error, refetch } = useQuery(runQuery(useUser()?.id, id));
  useTitle(data?.title ?? "Interview loop");
  return (
    <main className="page page-text">
      <Link className="ws-muted mb-4 inline-flex items-center gap-1 text-sm hover:underline" to="/loops">
        <Icon name="back" />
        All loops
      </Link>
      {data ? <Run run={data} /> : error ? <Failure error={error} onRetry={refetch} /> : <Loading />}
    </main>
  );
}

function Run({ run: loop }: { run: LoopRun }) {
  const { id, slug, title, company, isGeneral, startedAt, isOpen, rounds, next } = loop;
  const user = useUser();
  const queryClient = useQueryClient();
  const { run, isBusy, error } = useAction();
  const isRunning = rounds.some(({ state }) => state === "running");
  const isOver = next === undefined && !isRunning;
  const change = (action: () => Promise<LoopRun>) =>
    run(async () => {
      queryClient.setQueryData(runKey(user?.id, id), await action());
      forgetInterviews(queryClient);
      forgetAssessments(queryClient);
    });

  return (
    <>
      <div className="mb-5 flex flex-wrap items-start gap-4">
        <div className="mr-auto min-w-0">
          <h1>{title}</h1>
          <p className="ws-muted mt-1 text-sm">
            <time dateTime={startedAt}>{fullTime(startedAt)}</time> ·{" "}
            <Link className="link" to={`/loops/${slug}`}>
              About this loop
            </Link>
          </p>
        </div>
        {isOpen && (
          <button className="btn btn-sm" disabled={isBusy} onClick={() => window.confirm("End this loop? The rounds that are left will be skipped.") && change(() => endLoop(id))}>
            End the loop
          </button>
        )}
      </div>
      {isGeneral && <p className="ws-muted mb-4 text-sm">These are the usual rounds of the role, as too little is known about those of {company}.</p>}
      {error && (
        <p role="alert" className="ws-bad mb-4">
          {error}
        </p>
      )}
      {isOver && <Report loop={loop} />}
      <ol className="flex flex-col gap-3" aria-label="Rounds">
        {rounds.map((round, i) => (
          <li key={round.title} className="card-box">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h2 className="mr-auto">
                {i + 1}. {round.title}
              </h2>
              {i === next ? <span className="ws-chip ws-medium">Next</span> : <span className={`ws-chip ${STATES[round.state][1]}`}>{STATES[round.state][0]}</span>}
              <span className="ws-muted text-sm">{formatMinutes(round.minutes)}</span>
            </div>
            {round.state === "running" || round.state === "done" ? (
              <Results round={round} />
            ) : (
              round.state === "waiting" && (
                <ul className="ws-muted mt-1 text-sm">
                  {describeRound(round).map((text) => (
                    <li key={text}>{text}</li>
                  ))}
                </ul>
              )
            )}
            {i === next && (
              <>
                <p className="mt-2">{round.text}</p>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <button className="btn btn-primary btn-sm" disabled={isBusy} onClick={() => change(() => startRound(id, i))}>
                    Start this round
                  </button>
                  <button className="btn btn-ghost btn-sm" disabled={isBusy} onClick={() => window.confirm(`Skip "${round.title}"? You can't come back to it in this loop.`) && change(() => skipRound(id, i))}>
                    Skip it
                  </button>
                  <span className="ws-muted text-sm">The clock starts at once. You can also come back on another day.</span>
                </div>
              </>
            )}
          </li>
        ))}
      </ol>
    </>
  );
}

/** Where its parts are, and what came out. */
function Results({ round: { test, interview, state, score } }: { round: LoopRunRound }) {
  const isDone = state === "done";
  return (
    <>
      {test && interview && !isDone && <p className="mt-2 text-sm">Both parts have the same clock. Choose yourself what comes first.</p>}
      <ul className="mt-3 flex flex-col gap-2">
        {test && (
          <li className="flex flex-wrap items-center gap-3">
            <Link className={test.isRunning ? "btn btn-primary btn-sm" : "link"} to={`/tests/${test.id}`}>
              {test.isRunning ? "Go to the questions" : "Questions"}
            </Link>
            <span className="ws-muted text-sm">{test.score ? `${test.score.right} of ${test.questionCount} right` : plural(test.questionCount, "question")}</span>
          </li>
        )}
        {interview && (
          <li className="flex flex-wrap items-center gap-3">
            <Link className={interview.isRunning ? "btn btn-primary btn-sm" : "link"} to={`/interviews/${interview.id}`}>
              {interview.isRunning ? "Go to the interview" : "Interview"}
            </Link>
            <span className="ws-muted text-sm">
              {interview.solvedCount} of {interview.problemCount} {interview.kind === "talk" || interview.kind === "design" ? "answered" : "solved"}
            </span>
          </li>
        )}
      </ul>
      {isDone && (
        <p className="ws-muted mt-3 flex items-center gap-3 text-sm">
          {score === undefined ? (
            "No test can judge this. Compare your answers with the model answers."
          ) : (
            <>
              <span className="max-w-40 flex-1">
                <Progress done={score} total={100} />
              </span>
              {score} of 100
            </>
          )}
        </p>
      )}
    </>
  );
}

/** At the end: the average, and what to work on. */
function Report({ loop: { slug, rounds, score } }: { loop: LoopRun }) {
  const { data: details } = useQuery(loopQuery(slug));
  const scored = rounds.filter((round): round is LoopRunRound & { score: number } => round.score !== undefined);
  const weakest = scored.length > 0 ? scored.reduce((low, round) => (round.score < low.score ? round : low)) : undefined;
  const skipped = rounds.filter(({ state }) => state === "skipped").length;
  return (
    <section className="card-box mb-5" aria-label="Report">
      {score === undefined ? (
        <p>This loop is over, and no round of it has a score.</p>
      ) : (
        <>
          <p>
            <span className="text-3xl font-semibold tabular-nums">{score}</span> <span className="ws-muted">of 100, over {plural(scored.length, "round")} with a score</span>
          </p>
          {weakest && (
            <p className="mt-2">
              {weakest.score >= GOOD ? (
                <>All of them went well. The lowest was {weakest.title}, with {weakest.score}.</>
              ) : (
                <>
                  Work on <b>{weakest.title}</b> first: it has {weakest.score} of 100.
                </>
              )}
            </p>
          )}
        </>
      )}
      {weakest && <Plans plans={details?.rounds.find(({ title }) => title === weakest.title)?.plans ?? []} />}
      {skipped > 0 && <p className="ws-muted mt-2 text-sm">{plural(skipped, "round was skipped and doesn't count", "rounds were skipped and don't count")}.</p>}
    </section>
  );
}

export default LoopRunPage;
