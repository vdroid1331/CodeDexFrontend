import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Answer, Attempt, AttemptSummary } from "codedex-shared/contracts";
import { type FormEvent, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";

import type { Problem } from "../../api";
import { forgetSubmissions } from "../../api/queries";
import { attemptQuery, attemptsQuery, revealAnswer, saveChecklist, sendAnswer } from "../../api/questions";
import { useUser } from "../../api/session";
import Companies from "../../components/Companies";
import DifficultyChip from "../../components/DifficultyChip";
import Icon from "../../components/Icon";
import Navbar from "../../components/Navbar";
import Pagination from "../../components/Pagination";
import SiteBanner from "../../components/SiteBanner";
import Statement from "../../components/Statement";
import { Empty, Failure, Loading } from "../../components/States";
import useAction from "../../hooks/useAction";
import errorMessage from "../../utils/errorMessage";
import { fullTime } from "../../utils/format";
import { loginPath } from "../../utils/nextPath";
import problemName from "../../utils/problemName";
import { readSaved, save } from "../../utils/storage";
import { KeepButtons, Notes } from "../Description/MyProblem";
import { ProblemDiscussion } from "../Description/ProblemPosts";
import ProblemNavigation from "../Description/list/ProblemNavigation";
import Tabs from "../Description/workspace/Tabs";
import AnswerFields from "./AnswerFields";

const TABS = [
  { id: "question", name: "Question", icon: "question" },
  { id: "answers", name: "Your answers", icon: "history" },
  { id: "discuss", name: "Discuss", icon: "comment" },
  { id: "notes", name: "Notes", icon: "edit" },
] as const;

type Question = NonNullable<Problem["question"]>;

const dayOf = (question: Question) => (question.type === "written" ? undefined : question.day);
const changesDaily = (question: Question) => dayOf(question) !== undefined;

/** The page of a problem without code. */
function QuestionView({ problem, question }: { problem: Problem; question: Question }) {
  const { hash } = useLocation();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>(hash === "#notes" ? "notes" : "question");
  return (
    <>
      <SiteBanner />
      <Navbar />
      <main className="page page-text">
        <ProblemNavigation problem={problem} />
        <h1 className="mt-5">{problemName(problem)}</h1>
        <div className="mb-5 mt-3 flex flex-wrap gap-2">
          <DifficultyChip difficulty={problem.difficulty} />
          {problem.isArchived && <span className="ws-chip">Archived</span>}
          {problem.tags?.map((tag) => (
            <Link key={tag} className="ws-chip" to={`/problems?tag=${encodeURIComponent(tag)}`}>
              {tag}
            </Link>
          ))}
          <Companies problem={problem} />
          <KeepButtons problemId={problem._id} />
        </div>
        <div className="card-box">
          <div className="-mx-2 -mt-2 mb-4 border-b border-[var(--line)] pb-2">
            <Tabs label="Question" tabs={[...TABS]} active={tab} onChange={setTab} />
          </div>
          <div role="tabpanel">
            {/* Stays, or looking something up in the discussion would lose the answer */}
            <div hidden={tab !== "question"}>
              <Statement markdown={problem.description} />
              <hr className="my-5 border-[var(--line)]" />
              {changesDaily(question) && <p className="ws-muted -mt-2 mb-4 text-sm">These numbers are only yours. Tomorrow there are new ones.</p>}
              {/* Starts over when the question is another one, such as after logging in */}
              <Answering key={problem.description} problem={problem} question={question} />
            </div>
            {tab === "answers" && <Answers problemId={problem._id} question={question} />}
            {tab === "discuss" && <ProblemDiscussion problem={problem} />}
            {tab === "notes" && <Notes problemId={problem._id} />}
          </div>
        </div>
      </main>
    </>
  );
}

function Answering({ problem: { _id, isArchived }, question }: { problem: Problem; question: Question }) {
  const user = useUser();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const queryClient = useQueryClient();
  const { run, isBusy, error } = useAction();
  const isWritten = question.type === "written";
  // Long texts would be a pity to lose. It also survives logging in, unless the user gets other numbers then
  const day = dayOf(question);
  const draftKey = `codedex.answer.${_id}${day ? `.${day}.${user?.id ?? ""}` : ""}`;
  const [answer, setAnswer] = useState<Answer | null>(() => {
    const saved = readSaved(draftKey) as Answer | null;
    return saved?.type === question.type ? saved : null;
  });
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [round, setRound] = useState(0);

  const change = (answer: Answer | null) => {
    setAnswer(answer);
    setAttempt(null); // the result was about the old one
    save(draftKey, answer);
  };
  const keep = (attempt: Attempt) => {
    setAttempt(attempt);
    forgetSubmissions(queryClient);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!answer) return;
    if (user === null) navigate(loginPath(pathname));
    else {
      run(async () => {
        keep(await sendAnswer(_id, answer, day));
        save(draftKey, null);
      });
    }
  };
  const isOver = attempt?.isRevealed ?? false;

  return (
    <form className="flex flex-col gap-4" onSubmit={submit}>
      <AnswerFields key={round} question={question} value={answer} onChange={isOver ? undefined : change} review={attempt?.review} />
      {error && (
        <p role="alert" className="ws-bad">
          {error}
        </p>
      )}
      <div role="status">{attempt && <Result attempt={attempt} />}</div>
      {!isOver && (
        <div className="flex flex-wrap gap-3">
          <button className="btn btn-primary btn-sm" disabled={!answer || isBusy || isArchived || attempt !== null}>
            {isWritten ? "Send the answer" : "Check the answer"}
          </button>
          {attempt && (
            <button type="button" className="btn btn-sm" disabled={isBusy} onClick={() => run(async () => keep(await revealAnswer(attempt.id)))}>
              Show the right answer
            </button>
          )}
        </div>
      )}
      {attempt?.review && <Review attempt={attempt} />}
      {isOver && (
        <button
          type="button"
          className="btn btn-sm self-start"
          onClick={() => {
            // A written answer can be made better. Others start over
            change(isWritten ? answer : null);
            setRound(round + 1);
          }}
        >
          {isWritten ? "Improve your answer" : "Answer it again"}
        </button>
      )}
    </form>
  );
}

function Result({ attempt: { isRight, isRevealed, isSolve } }: { attempt: Attempt }) {
  if (isRight === undefined) return <p className="ws-good font-semibold">Sent. Compare it with the model answer.</p>;
  if (!isRight) return <p className="ws-bad font-semibold">{isRevealed ? "Not right." : "Not right yet. Try again, or look at the answer."}</p>;
  return (
    <p className="ws-good font-semibold">
      Right!{!isSolve && <span className="ws-muted font-normal"> You had already seen the answer today, so it counts as solved if you get it right on another day.</span>}
    </p>
  );
}

/** Why it is so, or the model answer with the checklist. */
function Review({ attempt }: { attempt: Attempt }) {
  return (
    <>
      {attempt.review && (
        <section aria-label={attempt.checklist ? "Model answer" : "Explanation"}>
          <h2 className="mb-2">{attempt.checklist ? "Model answer" : "Explanation"}</h2>
          <Statement markdown={attempt.review.explanation} />
        </section>
      )}
      {attempt.checklist && <Checklist key={attempt.id} attempt={attempt} checklist={attempt.checklist} />}
    </>
  );
}

/** Saves each tick at once. */
function Checklist({ attempt: { id }, checklist }: { attempt: Attempt; checklist: NonNullable<Attempt["checklist"]> }) {
  const queryClient = useQueryClient();
  const [points, setPoints] = useState(checklist);
  const [error, setError] = useState("");
  const saving = useRef<Promise<unknown>>(Promise.resolve());
  const toggle = (index: number) => {
    const next = points.map((point, i) => (i === index ? { ...point, isTicked: !point.isTicked } : point));
    setPoints(next);
    // One after the other, so that the last one stays
    saving.current = saving.current.then(async () => {
      try {
        await saveChecklist(id, next.flatMap(({ isTicked }, i) => (isTicked ? [i] : [])));
        setError("");
        queryClient.invalidateQueries({ queryKey: ["submissions", "attempts"] });
        queryClient.invalidateQueries({ queryKey: ["submissions", "attempt"] });
      } catch (error) {
        setError(errorMessage(error));
      }
    });
  };
  return (
    <section aria-label="Checklist">
      <h2>What does your answer have?</h2>
      <p className="ws-muted mb-3 text-sm">
        Only you see this. {points.filter(({ isTicked }) => isTicked).length} of {points.length} ticked
      </p>
      <ul className="flex flex-col gap-2">
        {points.map(({ text, isTicked }, i) => (
          <li key={i}>
            <label className="flex cursor-pointer items-start gap-3">
              <input type="checkbox" className="checkbox checkbox-sm mt-0.5" checked={isTicked} onChange={() => toggle(i)} />
              {text}
            </label>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="ws-bad mt-2 text-sm">
          Not saved: {error}
        </p>
      )}
    </section>
  );
}

function Answers({ problemId, question }: { problemId: string; question: Question }) {
  const user = useUser();
  const { pathname } = useLocation();
  const [page, setPage] = useState(1);
  const [opened, setOpened] = useState<string | null>(null);
  const { data, error, refetch } = useQuery(attemptsQuery(user?.id, problemId, page));
  if (user === null) {
    return (
      <p className="ws-muted">
        <Link className="link" to={loginPath(pathname)}>
          Log in
        </Link>{" "}
        to see your answers.
      </p>
    );
  }
  if (opened) return <OpenAnswer id={opened} question={question} onClose={() => setOpened(null)} />;
  if (!data) return error ? <Failure error={error} onRetry={refetch} /> : <Loading rows={3} />;
  if (data.pagination.total === 0) return <Empty text="You haven't answered it yet." />;
  return (
    <>
      <ul className="row-list">
        {data.items.map((attempt) => (
          <li key={attempt.id}>
            <button className="row-link w-full text-left" onClick={() => setOpened(attempt.id)}>
              <span className="flex-1">
                <Verdict attempt={attempt} />
                {attempt.assessmentId && <span className="ws-muted"> in a timed test</span>}
              </span>
              <time className="ws-muted text-sm" dateTime={attempt.createdAt}>
                {fullTime(attempt.createdAt)}
              </time>
            </button>
          </li>
        ))}
      </ul>
      <Pagination page={page} totalPages={data.pagination.totalPages} onChange={setPage} />
    </>
  );
}

function Verdict({ attempt: { isRight, ticked, points } }: { attempt: AttemptSummary }) {
  if (isRight === undefined) {
    return (
      <span>
        {ticked} of {points} points ticked
      </span>
    );
  }
  return <span className={isRight ? "ws-good" : "ws-bad"}>{isRight ? "Right" : "Not right"}</span>;
}

function OpenAnswer({ id, question, onClose }: { id: string; question: Question; onClose: () => void }) {
  const { data, error, refetch } = useQuery(attemptQuery(useUser()?.id, id));
  return (
    <div className="flex flex-col gap-4">
      <button className="ws-muted inline-flex items-center gap-1 self-start text-sm hover:underline" onClick={onClose}>
        <Icon name="back" />
        All answers
      </button>
      {data ? (
        <>
          <p>
            <Verdict attempt={data} /> <span className="ws-muted">· {fullTime(data.createdAt)}</span>
          </p>
          {data.asked && <Statement markdown={data.asked.description} />}
          <AnswerFields question={data.asked?.question ?? question} value={data.answer} review={data.review} />
          <Review attempt={data} />
        </>
      ) : error ? (
        <Failure error={error} onRetry={refetch} />
      ) : (
        <Loading rows={3} />
      )}
    </div>
  );
}

export default QuestionView;
