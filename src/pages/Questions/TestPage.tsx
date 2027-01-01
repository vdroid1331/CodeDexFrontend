import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { AssessmentQuestion } from "codedex-shared/contracts";
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";

import { type Assessment, assessmentKey, assessmentQuery, endAssessment, forgetAssessments } from "../../api/questions";
import { useUser } from "../../api/session";
import Countdown from "../../components/Countdown";
import DifficultyChip from "../../components/DifficultyChip";
import Icon from "../../components/Icon";
import Statement from "../../components/Statement";
import { Failure, Loading } from "../../components/States";
import useAction from "../../hooks/useAction";
import useTestAnswers from "../../hooks/useTestAnswers";
import useTitle from "../../hooks/useTitle";
import { formatMinutes, fullTime, plural } from "../../utils/format";
import AnswerFields from "./AnswerFields";
import { backFrom } from "../Interviews/kinds";
import { describeTest } from "./describeTest";

function TestPage() {
  const { id = "" } = useParams();
  const { data, error, isFetchedAfterMount, refetch } = useQuery(assessmentQuery(useUser()?.id, id));
  useTitle("Timed test");
  const back = backFrom(data?.loopRunId, { to: "/tests", name: "All tests" });
  return (
    <main className="page page-text">
      <Link className="ws-muted mb-4 inline-flex items-center gap-1 text-sm hover:underline" to={back.to}>
        <Icon name="back" />
        {back.name}
      </Link>
      {/* An old copy could lack the last answers */}
      {data && (isFetchedAfterMount || !data.isRunning) ? data.isRunning ? <Running key={id} test={data} /> : <Finished key={id} test={data} /> : error ? <Failure error={error} onRetry={refetch} /> : <Loading />}
    </main>
  );
}

const describeMarking = ({ marking: { right, wrong } }: Assessment) => `${plural(right, "mark")} for a right answer${wrong > 0 ? `, −${wrong} for a wrong one` : ""}`;

function Running({ test }: { test: Assessment }) {
  const { id, endsAt, ahead, questions } = test;
  const user = useUser();
  const queryClient = useQueryClient();
  const { run, isBusy, error } = useAction();
  const { given, change, flush, isSaving, error: saveError } = useTestAnswers(test);
  const [index, setIndex] = useState(0);
  const { problemId, title, description, question } = questions[index];
  const { answer, isFlagged } = given.get(problemId)!;
  const open = questions.filter(({ problemId }) => !given.get(problemId)?.answer).length;

  // The next question starts at its top, also for screen readers
  const heading = useRef<HTMLHeadingElement>(null);
  const isFirst = useRef(true);
  useEffect(() => {
    if (!isFirst.current) heading.current?.focus();
    isFirst.current = false;
  }, [index]);

  const end = () => {
    if (!window.confirm(open > 0 ? `${plural(open, "question")} without an answer. End the test now?` : "End the test now?")) return;
    run(async () => {
      await flush();
      queryClient.setQueryData(assessmentKey(user?.id, id), await endAssessment(id));
      forgetAssessments(queryClient);
    });
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-4">
        <div className="mr-auto">
          <h1>{describeTest(test)}</h1>
          <p className="ws-muted mt-1 text-sm">{describeMarking(test)}</p>
        </div>
        <p className="text-2xl font-semibold" aria-label="Time left">
          <Countdown to={endsAt} ahead={ahead} />
        </p>
        <button className="btn btn-sm" disabled={isBusy} onClick={end}>
          End the test
        </button>
      </div>
      <nav className="mb-4 flex flex-wrap gap-2" aria-label="Questions">
        {questions.map(({ problemId }, i) => {
          const { answer, isFlagged } = given.get(problemId)!;
          return (
            <button
              key={problemId}
              className={`test-number ${answer ? "is-answered" : ""} ${isFlagged ? "is-flagged" : ""}`}
              aria-current={i === index ? "step" : undefined}
              aria-label={`Question ${i + 1}, ${answer ? "answered" : "no answer"}${isFlagged ? ", marked for later" : ""}`}
              onClick={() => setIndex(i)}
            >
              {i + 1}
            </button>
          );
        })}
      </nav>
      {error && (
        <p role="alert" className="ws-bad mb-4">
          {error}
        </p>
      )}
      <section className="card-box" aria-label={`Question ${index + 1}`}>
        <h2 className="mb-4 outline-none" ref={heading} tabIndex={-1}>
          {index + 1}. {title}
        </h2>
        <Statement markdown={description} />
        <hr className="my-5 border-[var(--line)]" />
        <AnswerFields key={problemId} question={question} value={answer} onChange={(answer) => change(problemId, { answer })} />
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button className="btn btn-sm" disabled={index === 0} onClick={() => setIndex(index - 1)}>
            Back
          </button>
          <button className="btn btn-primary btn-sm" disabled={index === questions.length - 1} onClick={() => setIndex(index + 1)}>
            Next
          </button>
          <label className="ws-check">
            <input type="checkbox" checked={isFlagged} onChange={(e) => change(problemId, { isFlagged: e.target.checked })} />
            Mark for later
          </label>
          {question.type === "options" && answer && (
            <button className="link text-sm" onClick={() => change(problemId, { answer: null })}>
              Remove the answer
            </button>
          )}
          <span className="ml-auto text-sm" role={saveError ? "alert" : "status"}>
            {saveError ? (
              <span className="ws-bad">
                Not saved: {saveError}{" "}
                <button className="link" onClick={() => flush().catch(() => {})}>
                  Try again
                </button>
              </span>
            ) : (
              <span className="ws-muted">{isSaving ? "Saving…" : "Saved"}</span>
            )}
          </span>
        </div>
      </section>
    </>
  );
}

const FILTERS = [
  { id: "all", name: "All" },
  { id: "wrong", name: "Wrong" },
  { id: "skipped", name: "Without an answer" },
] as const;

function Finished({ test }: { test: Assessment }) {
  const { startedAt, minutes, questions, score } = test;
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  // It can also end by itself, and then the progress has changed
  useEffect(() => {
    queryClient.invalidateQueries({ queryKey: ["submissions"] });
    queryClient.invalidateQueries({ queryKey: ["assessments", "running"] });
    queryClient.invalidateQueries({ queryKey: ["assessments", "list"] });
  }, [queryClient]);
  const isShown = ({ isRight }: AssessmentQuestion) => filter === "all" || (filter === "wrong" ? isRight === false : isRight === undefined);

  return (
    <>
      <h1>{describeTest(test)}</h1>
      <p className="ws-muted mb-5 mt-1 text-sm">
        <time dateTime={startedAt}>{fullTime(startedAt)}</time> · {formatMinutes(minutes)} · {describeMarking(test)}
      </p>
      {score && (
        <section className="card-box mb-6" aria-label="Result">
          <p>
            <span className="text-3xl font-semibold tabular-nums">{score.marks}</span> <span className="ws-muted">of {plural(score.maxMarks, "mark")}</span>
          </p>
          <p className="mt-1">
            <span className="ws-good">{score.right} right</span> · <span className="ws-bad">{score.wrong} wrong</span> · <span className="ws-muted">{score.skipped} without an answer</span>
          </p>
        </section>
      )}
      <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Which questions">
        {FILTERS.map(({ id, name }) => (
          <button key={id} className="ws-case" aria-pressed={filter === id} onClick={() => setFilter(id)}>
            {name}
          </button>
        ))}
      </div>
      <ol className="flex flex-col gap-4">
        {questions.map((item, i) => isShown(item) && <Reviewed key={item.problemId} item={item} number={i + 1} />)}
      </ol>
      {!questions.some(isShown) && <p className="ws-muted">None.</p>}
    </>
  );
}

function Reviewed({ item: { problemId, slug, title, difficulty, description, question, answer, isRight, review }, number }: { item: AssessmentQuestion; number: number }) {
  return (
    <li className="card-box">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h2 className="mr-auto">
          {number}.{" "}
          <Link className="hover:underline" to={`/problems/${slug ?? problemId}`}>
            {title}
          </Link>
        </h2>
        <DifficultyChip difficulty={difficulty} />
        <span className={isRight ? "ws-good" : isRight === false ? "ws-bad" : "ws-muted"}>{isRight ? "Right" : isRight === false ? "Wrong" : "No answer"}</span>
      </div>
      <Statement markdown={description} />
      <div className="my-4">
        <AnswerFields question={question} value={answer ?? null} review={review} />
      </div>
      {review && (
        <details>
          <summary className="cursor-pointer font-semibold">Explanation</summary>
          <div className="mt-3">
            <Statement markdown={review.explanation} />
          </div>
        </details>
      )}
    </li>
  );
}

export default TestPage;
