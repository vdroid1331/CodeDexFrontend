import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router";

import { endInterview, forgetInterviews, type Interview, interviewQuery } from "../../api/interviews";
import { useUser } from "../../api/session";
import Countdown from "../../components/Countdown";
import DifficultyChip from "../../components/DifficultyChip";
import Icon from "../../components/Icon";
import { Failure, Loading } from "../../components/States";
import useAction from "../../hooks/useAction";
import useTitle from "../../hooks/useTitle";
import { formatDuration, formatMinutes, fullTime, languageName, plural } from "../../utils/format";
import Feedback from "./Feedback";
import { backFrom, hasInterviewer, isOnlySent, KIND_NAMES } from "./kinds";

const describeScore = (score: number) => (score >= 80 ? "You are ready." : score >= 50 ? "You are getting there." : "Keep going. Read the editorials, and try again.");

function InterviewPage() {
  const { id = "" } = useParams();
  const user = useUser();
  const { data, error, refetch } = useQuery(interviewQuery(user?.id, id));
  useTitle("Practice interview");
  const back = backFrom(data?.loopRunId, { to: "/interviews", name: "All interviews" });
  return (
    <main className="page">
      <Link className="ws-muted mb-4 inline-flex items-center gap-1 text-sm hover:underline" to={back.to}>
        <Icon name="back" />
        {back.name}
      </Link>
      {data ? <Details interview={data} /> : error ? <Failure error={error} onRetry={refetch} /> : <Loading />}
    </main>
  );
}

function Details({ interview }: { interview: Interview }) {
  const { id, kind, minutes, company, startedAt, endsAt, ahead, isRunning, problems, solvedCount, waiting, score } = interview;
  const queryClient = useQueryClient();
  const { run, isBusy, error } = useAction();
  const end = () => {
    if (!window.confirm("End this interview now?")) return;
    run(async () => {
      await endInterview(id);
      await forgetInterviews(queryClient);
    });
  };

  return (
    <>
      <div className="mb-5 flex flex-wrap items-start gap-4">
        <div className="mr-auto">
          <h1>
            {KIND_NAMES[kind]}
            {company && ` for ${company}`}
          </h1>
          <p className="ws-muted mt-1 text-sm">
            <time dateTime={startedAt}>{fullTime(startedAt)}</time> · {formatMinutes(minutes)}
          </p>
        </div>
        {isRunning && (
          <>
            <p className="text-2xl font-semibold" aria-label="Time left">
              <Countdown to={endsAt} ahead={ahead} />
            </p>
            <button className="btn btn-sm" disabled={isBusy} onClick={end}>
              End it now
            </button>
          </>
        )}
      </div>
      {error && (
        <p role="alert" className="ws-bad mb-4">
          {error}
        </p>
      )}

      {score !== undefined && (
        <section className="card-box mb-5" aria-label="Result">
          {waiting > 0 ? (
            <p role="status" className="flex items-center gap-3">
              <span className="ws-spinner" />
              Your last {waiting === 1 ? "submission is" : "submissions are"} still being judged.
            </p>
          ) : (
            <>
              <p>
                <span className="text-3xl font-semibold tabular-nums">{score}</span> <span className="ws-muted">of 100</span>
              </p>
              <p className="mt-1">
                {solvedCount} of {plural(problems.length, "problem")} solved. {describeScore(score)}
              </p>
              <p className="ws-muted mt-2 text-sm">{kind === "page" ? "A page that passes all tests gives 80 points, and up to 20 more for speed." : "A solved problem gives 70 points, up to 20 more for speed and 10 without a wrong try. For others, passed tests give up to 30."}</p>
            </>
          )}
        </section>
      )}

      {!isRunning && hasInterviewer(kind) && <Feedback interview={interview} />}

      <ul className="row-list">
        {problems.map(({ problemId, slug, title, difficulty, tries, solvedAt, passed, total, language, attemptId }) => (
          <li key={problemId}>
            <Link className="row-link flex-wrap" to={isRunning ? `/interviews/${id}/problems/${problemId}` : `/problems/${slug ?? problemId}${attemptId ? "#answers" : ""}`}>
              <span className="min-w-0 flex-1 basis-56">
                <span className="block font-semibold">{title}</span>
                <span className={`block text-sm ${solvedAt !== undefined || attemptId ? "ws-good" : "ws-muted"}`}>
                  {isOnlySent(kind) ? (attemptId ? "Your answer was sent" : isRunning ? "Not sent yet" : "Not sent. What you wrote is still on its page, in this browser") : solvedAt !== undefined
                    ? kind === "page" ? `Solved after ${formatDuration(solvedAt)}` : `Solved after ${formatDuration(solvedAt)}, with ${plural(tries, "try", "tries")}`
                    : tries > 0
                      ? `Not solved. The best of ${plural(tries, "try", "tries")} passed ${passed} of ${total} tests`
                      : isRunning
                        ? "Not tried yet"
                        : "Not tried"}
                  {language && ` · ${languageName(language)}`}
                </span>
              </span>
              <DifficultyChip difficulty={difficulty} />
            </Link>
          </li>
        ))}
      </ul>
      {!isRunning && <p className="ws-muted mt-4 text-sm">{kind === "design" ? "On its page, you can compare your design with a model answer, and go on." : kind === "talk" ? "On the page of each question, you can compare your answer with a model answer, and get feedback on it." : kind === "page" ? "On the page of each problem, you can go on. Once you have sent something there, you can also look at its solution." : "On the page of each problem, you find its editorial and can go on solving it."}</p>}
    </>
  );
}

export default InterviewPage;
