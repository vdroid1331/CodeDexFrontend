import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isJudged, type SubmissionDetails } from "codedex-shared/contracts";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import { type Contest, contestProblemQuery, contestQuery, isVirtualRunning } from "../../api/contests";
import { forgetSubmissions, problemQuery, submissionQuery } from "../../api/queries";
import { useUser } from "../../api/session";
import AIFeedback from "../../components/AIFeedback";
import DifficultyChip from "../../components/DifficultyChip";
import Icon from "../../components/Icon";
import Ranking from "../../components/Ranking";
import { Failure, Loading } from "../../components/States";
import { Verdict } from "../../components/Verdict";
import { VERDICT_NAMES } from "../../constants/Verdicts";
import useTitle from "../../hooks/useTitle";
import { fullTime, languageName } from "../../utils/format";
import { giveCode } from "../../utils/handOver";
import problemName from "../../utils/problemName";

const CodeView = lazy(() => import("./CodeView"));

const takesSubmissions = (contest: Contest) => (contest.phase === "running" ? Boolean(contest.isRegistered) : isVirtualRunning(contest));

/** What was submitted and what became of it, with a way to go on from that code. */
function Submission({ submission }: { submission: SubmissionDetails }) {
  const { submissionId, problemId, contestId, interviewId, language, code, status, createdAt } = submission;
  const navigate = useNavigate();
  const user = useUser();
  // During a contest, only its page has the problem
  const { data: contest } = useQuery(contestQuery(user?.id, contestId ?? ""));
  const isInContest = contest !== undefined && takesSubmissions(contest);
  const ofContest = useQuery(contestProblemQuery(user?.id, contestId ?? "", problemId));
  const ofProblem = useQuery({ ...problemQuery(problemId), enabled: !contestId || ofContest.isError });
  const problem = ofContest.data ?? ofProblem.data;
  const error = ofProblem.error;
  useTitle(problem ? `Submission for ${problemName(problem)}` : "Submission");

  const canSubmitAgain = !problem?.isArchived && problem?.codeStubs.some((stub) => stub.language === language);
  const path = isInContest ? `/contests/${contestId}/problems/${problemId}` : `/problems/${problem?.slug ?? problemId}`;
  const editAgain = () => {
    giveCode({ problemId, language, code });
    navigate(path);
  };

  return (
    <>
      <div className="mb-5 flex flex-wrap items-start gap-4">
        <div className="mr-auto">
          <h1 className="flex flex-wrap items-center gap-3">
            {problem ? (
              <Link className="hover:underline" to={path}>
                {problemName(problem)}
              </Link>
            ) : (
              "Submission"
            )}
            {problem && <DifficultyChip difficulty={problem.difficulty} />}
          </h1>
          <p className="ws-muted mt-1 text-sm">
            {languageName(language)} · <time dateTime={createdAt}>{fullTime(createdAt)}</time>
            {interviewId && (
              <>
                {" · "}
                <Link className="link" to={`/interviews/${interviewId}`}>
                  Practice interview
                </Link>
              </>
            )}
            {contest && (
              <>
                {" · "}
                <Link className="link" to={`/contests/${contest.id}`}>
                  {contest.title}
                </Link>
              </>
            )}
          </p>
        </div>
        {status === "AC" && problem && (!contestId || contest?.phase === "finished") && !isInContest && (
          <Link className="btn btn-sm" to={`/discuss/new?${new URLSearchParams({ problem: problem.slug ?? problemId, submission: submissionId })}`}>
            Share this solution
          </Link>
        )}
        <button className="btn btn-primary btn-sm" disabled={!canSubmitAgain} onClick={editAgain}>
          <Icon name="edit" />
          Edit and submit again
        </button>
      </div>

      {error && <p className="ws-muted mb-4">The problem can't be opened, so this code can't be submitted again right now.</p>}
      {problem && !canSubmitAgain && (
        <p className="ws-muted mb-4">{problem.isArchived ? "This problem is archived" : `This problem doesn't take ${languageName(language)} anymore`}, so this code can't be submitted again.</p>
      )}

      <section className="card-box mb-5" aria-label="Verdict">
        {isJudged(status) ? (
          <>
            <Verdict result={submission} />
            {status === "AC" && <Ranking submissionId={submissionId} language={languageName(language)} />}
            {/* Admins also see those of others */}
            {(!submission.userId || submission.userId === user?.id) && <AIFeedback submissionId={submissionId} status={status} />}
          </>
        ) : (
          <p role="status" className="flex items-center gap-3">
            <span className="ws-spinner" />
            {VERDICT_NAMES[status]}… The verdict appears here by itself.
          </p>
        )}
      </section>

      <section className="overflow-hidden rounded-[10px] border border-base-300 bg-base-100" aria-label="Code">
        <div className="ws-panel-header">
          <h2 className="ws-panel-name !text-sm">
            <Icon name="code" />
            Code
          </h2>
          <CopyButton text={code} />
        </div>
        <Suspense fallback={<p className="ws-muted p-4">Loading the code…</p>}>
          <CodeView id={submissionId} language={language} code={code} />
        </Suspense>
      </section>
    </>
  );
}

function CopyButton({ text }: { text: string }) {
  const [label, setLabel] = useState("Copy");
  useEffect(() => {
    if (label === "Copy") return;
    const timer = setTimeout(() => setLabel("Copy"), 2000);
    return () => clearTimeout(timer);
  }, [label]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setLabel("Copied");
    } catch {
      setLabel("Couldn't copy");
    }
  };
  return (
    <button className="ws-tab ml-auto" onClick={copy}>
      <Icon name="copy" />
      {label}
    </button>
  );
}

function SubmissionPage() {
  const { id = "" } = useParams();
  const user = useUser();
  const { data, error, refetch } = useQuery(submissionQuery(user?.id, id));

  // A verdict that arrives while this page is open changes the lists and counts too
  const queryClient = useQueryClient();
  const wasPending = useRef(false);
  const isPending = data && !isJudged(data.status);
  useEffect(() => {
    if (isPending) wasPending.current = true;
    else if (isPending === false && wasPending.current) {
      wasPending.current = false;
      forgetSubmissions(queryClient);
    }
  }, [isPending, queryClient]);

  return (
    <main className="page">
      <Link className="ws-muted mb-4 inline-flex items-center gap-1 text-sm hover:underline" to="/submissions">
        <Icon name="back" />
        All submissions
      </Link>
      {data ? <Submission key={id} submission={data} /> : error ? <Failure error={error} onRetry={refetch} /> : <Loading rows={6} />}
    </main>
  );
}

export default SubmissionPage;
