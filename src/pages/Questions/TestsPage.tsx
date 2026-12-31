import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type AssessmentSummary, type Difficulty, MAX_ASSESSMENT_MINUTES } from "codedex-shared/contracts";
import { type FormEvent, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";

import { listQuery } from "../../api/queries";
import { assessmentsQuery, forgetAssessments, quizTagsQuery, runningAssessmentQuery, startAssessment } from "../../api/questions";
import { useUser } from "../../api/session";
import Pagination from "../../components/Pagination";
import { Empty, Failure, Loading } from "../../components/States";
import { DIFFICULTIES } from "../../constants/Difficulties";
import useAction from "../../hooks/useAction";
import useFilters from "../../hooks/useFilters";
import useTitle from "../../hooks/useTitle";
import { formatMinutes, fullTime, plural } from "../../utils/format";
import { describeTest } from "./describeTest";

const COUNTS = [5, 10, 15, 20, 30, 50];
const MARKINGS = [
  { name: "1 for a right answer", right: 1, wrong: 0 },
  { name: "1 right, −¼ wrong", right: 1, wrong: 0.25 },
  { name: "3 right, −1 wrong", right: 3, wrong: 1 },
  { name: "4 right, −1 wrong", right: 4, wrong: 1 },
];

function TestsPage() {
  useTitle("Timed tests");
  const user = useUser();
  const { page } = useFilters();
  const { data, error, isPlaceholderData, refetch } = useQuery(assessmentsQuery(user?.id, page));
  return (
    <main className="page">
      <h1>Timed tests</h1>
      <p className="ws-muted mb-5 mt-1">Quiz questions and one clock, as in the first round of many companies. You see what was right at the end.</p>
      <Start />
      <h2 className="mb-3 mt-8">Your tests</h2>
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
              {data.items.map((test) => (
                <Row key={test.id} test={test} />
              ))}
            </ul>
          ) : (
            <Empty text={data.pagination.total > 0 ? "There is nothing on this page." : "You haven't taken one yet."} />
          )}
          <Pagination page={page} totalPages={data.pagination.totalPages} />
        </div>
      )}
    </main>
  );
}

/** With ?list=, the questions come from that list. */
function Start() {
  const user = useUser();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const listId = searchParams.get("list") ?? "";
  const { data: running } = useQuery(runningAssessmentQuery(user?.id));
  const { data: tags = [] } = useQuery(quizTagsQuery);
  const { data: list, error: listError } = useQuery({ ...listQuery(user?.id, listId, 1, 1), enabled: user !== undefined && listId !== "" });
  const { run, isBusy, error } = useAction();
  const [options, setOptions] = useState({ count: 10, minutes: 10, marking: 0, tag: "", difficulty: "" });
  const set = (changes: Partial<typeof options>) => setOptions({ ...options, ...changes });

  if (running?.runningId) {
    return (
      <div className="card-box flex flex-wrap items-center gap-4">
        <p className="mr-auto">Your test is running.</p>
        <Link className="btn btn-primary btn-sm" to={`/tests/${running.runningId}`}>
          Go back to it
        </Link>
      </div>
    );
  }

  const start = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      const { right, wrong } = MARKINGS[options.marking];
      const { id } = await startAssessment({
        count: options.count,
        minutes: options.minutes,
        marking: { right, wrong },
        tag: options.tag || undefined,
        difficulty: (options.difficulty as Difficulty) || undefined,
        listId: listId || undefined,
      });
      forgetAssessments(queryClient);
      navigate(`/tests/${id}`);
    });
  };
  const select = "select select-bordered select-sm";
  return (
    <form className="card-box flex flex-col gap-4" onSubmit={start} aria-label="New test">
      {listId && (
        <p className="flex flex-wrap items-center gap-3">
          <span className={listError ? "ws-bad" : ""}>{listError ? "This list can't be opened." : <>Questions from <b>{list?.title ?? "…"}</b></>}</span>
          <button type="button" className="link text-sm" onClick={() => setSearchParams({})}>
            Use all questions
          </button>
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm">
          Questions
          <select className={select} value={options.count} onChange={(e) => set({ count: Number(e.target.value), minutes: Number(e.target.value) })}>
            {COUNTS.map((count) => (
              <option key={count}>{count}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Minutes
          <input className="input input-bordered input-sm" type="number" min={1} max={MAX_ASSESSMENT_MINUTES} required value={options.minutes || ""} onChange={(e) => set({ minutes: Number(e.target.value) })} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Marks
          <select className={select} value={options.marking} onChange={(e) => set({ marking: Number(e.target.value) })}>
            {MARKINGS.map(({ name }, i) => (
              <option key={name} value={i}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Topic
          <select className={select} value={options.tag} onChange={(e) => set({ tag: e.target.value })}>
            <option value="">Any topic</option>
            {tags.map(({ name, count }) => (
              <option key={name} value={name}>
                {name} ({count})
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Difficulty
          <select className={select} value={options.difficulty} onChange={(e) => set({ difficulty: e.target.value })}>
            <option value="">A mix</option>
            {DIFFICULTIES.map(({ value, name }) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <button className="btn btn-primary btn-sm self-start" disabled={isBusy || !running}>
        Start the test
      </button>
      {error && (
        <p role="alert" className="ws-bad text-sm">
          {error}
        </p>
      )}
    </form>
  );
}

function Row({ test }: { test: AssessmentSummary }) {
  const { id, minutes, startedAt, isRunning, questionCount, score } = test;
  return (
    <li>
      <Link className="row-link flex-wrap" to={`/tests/${id}`}>
        <span className="min-w-0 flex-1 basis-56">
          <span className="block font-semibold [overflow-wrap:anywhere]">{describeTest(test)}</span>
          <span className="ws-muted block text-sm">
            <time dateTime={startedAt}>{fullTime(startedAt)}</time> · {plural(questionCount, "question")} · {formatMinutes(minutes)}
          </span>
        </span>
        {isRunning && <span className="ws-chip ws-easy">Running</span>}
        {score && (
          <span className="text-sm tabular-nums">
            {score.marks} of {plural(score.maxMarks, "mark")}
          </span>
        )}
      </Link>
    </li>
  );
}

export default TestsPage;
