import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type Difficulty, FREE_INTERVIEW_DAYS, INTERVIEW_MINUTES, type InterviewKind, type InterviewSummary, MAX_INTERVIEW_PROBLEMS, type StartInterview } from "codedex-shared/contracts";
import { type FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router";

import { allowanceQuery as aiQuery } from "../../api/ai";
import { allowanceQuery, forgetInterviews, interviewsQuery, startInterview } from "../../api/interviews";
import { companiesQuery } from "../../api/queries";
import { useUser } from "../../api/session";
import Pagination from "../../components/Pagination";
import { Empty, Failure, Loading } from "../../components/States";
import { DIFFICULTIES } from "../../constants/Difficulties";
import useAction from "../../hooks/useAction";
import useFilters from "../../hooks/useFilters";
import useTitle from "../../hooks/useTitle";
import { formatMinutes, fullTime, plural } from "../../utils/format";
import { hasPremium } from "../../utils/premium";
import { hasInterviewer, isOnlySent, KIND_NAMES } from "./kinds";

function InterviewsPage() {
  useTitle("Practice interviews");
  const user = useUser();
  const { page } = useFilters();
  const { data, error, isPlaceholderData, refetch } = useQuery(interviewsQuery(user?.id, page));
  const { data: ai } = useQuery(aiQuery(user?.id));

  return (
    <main className="page">
      <h1>Practice interviews</h1>
      <p className="ws-muted mb-5 mt-1">A few problems you haven&apos;t solved yet, and a clock. No hints, no editorials.{ai?.isOn && " If you like, an AI interviewer asks about your ideas and your code."} In a system design interview, you design one system.</p>
      <p className="mb-5">
        Want the whole day?{" "}
        <Link className="link font-semibold" to="/loops">
          Interview loops
        </Link>{" "}
        have all rounds of a role or a company, and a report at the end.
      </p>
      <Start />
      <p className="mt-4 text-sm">
        Many companies start with a quiz:{" "}
        <Link className="link" to="/tests">
          take a timed test
        </Link>
        . Most end with questions about you:{" "}
        <Link className="link" to="/stories">
          collect your stories
        </Link>
        .
      </p>
      <h2 className="mb-3 mt-8">Your interviews</h2>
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
              {data.items.map((interview) => (
                <Row key={interview.id} interview={interview} />
              ))}
            </ul>
          ) : (
            <Empty text={data.pagination.total > 0 ? "There is nothing on this page." : "You haven't done one yet."} />
          )}
          <Pagination page={page} totalPages={data.pagination.totalPages} />
        </div>
      )}
    </main>
  );
}

function Start() {
  const user = useUser();
  const isPremium = hasPremium(user);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: allowance } = useQuery(allowanceQuery(user?.id));
  const { data: companies = [] } = useQuery(companiesQuery);
  const { run, isBusy, error } = useAction();
  const [options, setOptions] = useState<StartInterview>({ kind: "coding", minutes: 45, count: 2 });
  const set = (changes: Partial<StartInterview>) => setOptions({ ...options, ...changes });

  if (allowance?.runningId) {
    return (
      <div className="card-box flex flex-wrap items-center gap-4">
        <p className="mr-auto">Your interview is running.</p>
        <Link className="btn btn-primary btn-sm" to={`/interviews/${allowance.runningId}`}>
          Go back to it
        </Link>
      </div>
    );
  }

  const start = (e: FormEvent) => {
    e.preventDefault();
    run(async () => {
      const { id } = await startInterview(options);
      forgetInterviews(queryClient);
      navigate(`/interviews/${id}`);
    });
  };
  const select = "select select-bordered select-sm";
  return (
    <form className="card-box flex flex-col gap-4" onSubmit={start} aria-label="New interview">
      <div className="grid gap-4 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm">
          Kind
          <select className={select} value={options.kind} onChange={(e) => set({ kind: e.target.value as InterviewKind, company: undefined })}>
            {Object.entries(KIND_NAMES).map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm">
          Time
          <select className={select} value={options.minutes} onChange={(e) => set({ minutes: Number(e.target.value) as StartInterview["minutes"] })}>
            {INTERVIEW_MINUTES.map((minutes) => (
              <option key={minutes} value={minutes}>
                {formatMinutes(minutes)}
              </option>
            ))}
          </select>
        </label>
        {options.kind !== "design" && (
          <label className="flex flex-col gap-1 text-sm">
            {options.kind === "talk" ? "Questions" : "Problems"}
            <select className={select} value={options.count} onChange={(e) => set({ count: Number(e.target.value) })}>
              {Array.from({ length: MAX_INTERVIEW_PROBLEMS }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="flex flex-col gap-1 text-sm">
          Difficulty
          <select className={select} value={options.difficulty ?? ""} onChange={(e) => set({ difficulty: (e.target.value || undefined) as Difficulty | undefined })}>
            <option value="">A mix</option>
            {DIFFICULTIES.map(({ value, name }) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </label>
        {options.kind === "design" || !hasInterviewer(options.kind) ? null : isPremium ? (
          <label className="flex flex-col gap-1 text-sm">
            Company
            <select className={select} value={options.company ?? ""} onChange={(e) => set({ company: e.target.value || undefined })}>
              <option value="">Any company</option>
              {companies.map(({ name, count }) => (
                <option key={name} value={name}>
                  {name} ({count})
                </option>
              ))}
            </select>
          </label>
        ) : (
          <p className="ws-muted self-end text-sm">
            <Link className="link" to="/premium">
              With premium
            </Link>
            , you can choose a company.
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn btn-primary btn-sm" disabled={isBusy || !allowance || allowance.left === 0}>
          Start the interview
        </button>
        {allowance?.left !== undefined && (
          <p className="ws-muted text-sm">
            {allowance.left} free {allowance.left === 1 ? "interview" : "interviews"} left in these {FREE_INTERVIEW_DAYS} days
          </p>
        )}
      </div>
      {error && (
        <p role="alert" className="ws-bad text-sm">
          {error}
        </p>
      )}
    </form>
  );
}

function Row({ interview: { id, kind, minutes, company, startedAt, isRunning, problemCount, solvedCount } }: { interview: InterviewSummary }) {
  return (
    <li>
      <Link className="row-link flex-wrap" to={`/interviews/${id}`}>
        <span className="min-w-0 flex-1 basis-56">
          <span className="block font-semibold">
            {KIND_NAMES[kind]}
            {company && ` for ${company}`}
          </span>
          <span className="ws-muted block text-sm">
            <time dateTime={startedAt}>{fullTime(startedAt)}</time> · {formatMinutes(minutes)}
          </span>
        </span>
        {isRunning && <span className="ws-chip ws-easy">Running</span>}
        <span className="ws-muted text-sm">
          {kind === "design" ? (solvedCount > 0 ? "Answer sent" : "No answer") : isOnlySent(kind) ? `${solvedCount} of ${plural(problemCount, "question")} answered` : `${solvedCount} of ${plural(problemCount, "problem")} solved`}
        </span>
      </Link>
    </li>
  );
}

export default InterviewsPage;
