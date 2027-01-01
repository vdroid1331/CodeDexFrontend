import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type Answer, type Attempt, type AttemptSummary, isEmptyDesign, MAX_ANSWER_LENGTH } from "codedex-shared/contracts";
import { type FormEvent, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";

import type { Problem } from "../../api";
import { forgetInterviews } from "../../api/interviews";
import { forgetSubmissions } from "../../api/queries";
import { attemptQuery, attemptsQuery, revealAnswer, saveChecklist, sendAnswer } from "../../api/questions";
import { useUser } from "../../api/session";
import Checklist from "../../components/Checklist";
import Coaching from "../../components/Coaching";
import Companies from "../../components/Companies";
import DifficultyChip from "../../components/DifficultyChip";
import Icon from "../../components/Icon";
import Navbar from "../../components/Navbar";
import Pagination from "../../components/Pagination";
import SiteBanner from "../../components/SiteBanner";
import Statement from "../../components/Statement";
import { Empty, Failure, Loading } from "../../components/States";
import useAction from "../../hooks/useAction";
import useAnswerDraft, { type AnswerDraft, dayOf, type Question } from "../../hooks/useAnswerDraft";
import { fullTime } from "../../utils/format";
import { loginPath } from "../../utils/nextPath";
import problemName from "../../utils/problemName";
import { KeepButtons, Notes } from "../Description/MyProblem";
import { ProblemDiscussion } from "../Description/ProblemPosts";
import ProblemNavigation from "../Description/list/ProblemNavigation";
import Tabs from "../Description/workspace/Tabs";
import AnswerFields from "./AnswerFields";
import YourStories from "./YourStories";

const TABS = [
  { id: "question", name: "Question", icon: "question" },
  { id: "answers", name: "Your answers", icon: "history" },
  { id: "discuss", name: "Discuss", icon: "comment" },
  { id: "notes", name: "Notes", icon: "edit" },
] as const;

/** Of questions that a story from the life of the user can answer */
const BEHAVIORAL = "Behavioral";

const changesDaily = (question: Question) => dayOf(question) !== undefined;

/** The page of a problem without code. */
function QuestionView({ problem, question }: { problem: Problem; question: Question }) {
  const { hash } = useLocation();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>(TABS.find(({ id }) => hash === `#${id}`)?.id ?? "question");
  return (
    <>
      <SiteBanner />
      <Navbar />
      <main className={`page ${question.type === "design" ? "" : "page-text"}`}>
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
              <OwnAnswer key={problem.description} problem={problem} question={question} />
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

type AnsweringProps = {
  problem: Problem;
  question: Question;
  draft: AnswerDraft;
  /** Of an interview. The answer counts for it */
  interviewId?: string;
  /** False once its time is over */
  canSend?: boolean;
};

export function OwnAnswer({ problem, question }: { problem: Problem; question: Question }) {
  return <Answering problem={problem} question={question} draft={useAnswerDraft(problem._id, question)} />;
}

export function Answering({ problem: { _id, isArchived, tags }, question, draft, interviewId, canSend = true }: AnsweringProps) {
  const user = useUser();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const queryClient = useQueryClient();
  const { run, isBusy, error } = useAction();
  const isWritten = question.type === "written" || question.type === "design";
  const { answer } = draft;
  const isEmpty = !answer || (answer.type === "design" && isEmptyDesign(answer));
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [round, setRound] = useState(0);

  const change = (answer: Answer | null) => {
    draft.change(answer);
    setAttempt(null); // the result was about the old one
  };
  const keep = (attempt: Attempt) => {
    setAttempt(attempt);
    forgetSubmissions(queryClient);
    if (interviewId) forgetInterviews(queryClient);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!answer || isEmpty) return;
    if (user === null) navigate(loginPath(pathname));
    else {
      run(async () => {
        keep(await sendAnswer(_id, answer, { day: dayOf(question), interviewId }));
        draft.forget();
      });
    }
  };
  const isOver = attempt?.isRevealed ?? false;

  return (
    <form className="flex flex-col gap-4" onSubmit={submit}>
      {!isOver && question.type === "written" && tags?.includes(BEHAVIORAL) && (
        <YourStories problemId={_id} hasText={!isEmpty} onUse={(text) => change({ type: "written", text: text.slice(0, MAX_ANSWER_LENGTH) })} />
      )}
      <AnswerFields key={round} question={question} value={answer} onChange={isOver ? undefined : change} review={attempt?.review} results={attempt?.estimates} />
      {error && (
        <p role="alert" className="ws-bad">
          {error}
        </p>
      )}
      <div role="status">{attempt && <Result attempt={attempt} />}</div>
      {!isOver && (
        <div className="flex flex-wrap gap-3">
          <button className="btn btn-primary btn-sm" disabled={isEmpty || isBusy || isArchived || !canSend || attempt !== null}>
            {isWritten ? "Send the answer" : "Check the answer"}
          </button>
          {attempt && (
            <button type="button" className="btn btn-sm" disabled={isBusy} onClick={() => run(async () => keep(await revealAnswer(attempt.id)))}>
              Show the right answer
            </button>
          )}
        </div>
      )}
      {attempt?.review && <Review attempt={attempt} hasCoaching={!interviewId} />}
      {isOver && !interviewId && (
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

/** Why it is so, or the model answer with the checklist. There is no AI while an interview is running. */
export function Review({ attempt, hasCoaching = true }: { attempt: Attempt; hasCoaching?: boolean }) {
  return (
    <>
      {attempt.review && (
        <section aria-label={attempt.checklist ? "Model answer" : "Explanation"}>
          <h2 className="mb-2">{attempt.checklist ? "Model answer" : "Explanation"}</h2>
          <Statement markdown={attempt.review.explanation} />
        </section>
      )}
      {attempt.checklist && <AnswerChecklist key={attempt.id} attempt={attempt} checklist={attempt.checklist} />}
      {hasCoaching && attempt.answer.type === "written" && <Coaching key={`ai-${attempt.id}`} about={{ attemptId: attempt.id }} question={{ kind: "answer", attemptId: attempt.id }} what="Your answer goes" />}
    </>
  );
}

function AnswerChecklist({ attempt: { id }, checklist }: { attempt: Attempt; checklist: NonNullable<Attempt["checklist"]> }) {
  const queryClient = useQueryClient();
  const save = async (ticked: number[]) => {
    await saveChecklist(id, ticked);
    queryClient.invalidateQueries({ queryKey: ["submissions", "attempts"] });
    queryClient.invalidateQueries({ queryKey: ["submissions", "attempt"] });
  };
  return <Checklist title="What does your answer have?" points={checklist.map(({ text }) => text)} ticked={checklist.flatMap(({ isTicked }, i) => (isTicked ? [i] : []))} onSave={save} />;
}

/** What the user has sent for this problem. `onUse` puts an old answer back to where it is written. */
export function Answers({ problemId, question, onUse }: { problemId: string; question: Question; onUse?: (answer: Answer) => void }) {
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
  if (opened) return <OpenAnswer id={opened} question={question} onClose={() => setOpened(null)} onUse={onUse} />;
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

function OpenAnswer({ id, question, onClose, onUse }: { id: string; question: Question; onClose: () => void; onUse?: (answer: Answer) => void }) {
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
          {onUse && (
            <button className="btn btn-sm self-start" onClick={() => onUse(data.answer)}>
              Put it into the editor
            </button>
          )}
          {data.asked && <Statement markdown={data.asked.description} />}
          <AnswerFields question={data.asked?.question ?? question} value={data.answer} review={data.review} results={data.estimates} />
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
