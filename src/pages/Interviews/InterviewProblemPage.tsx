import { useQuery } from "@tanstack/react-query";
import { lazy, Suspense } from "react";
import { Navigate, useParams } from "react-router";

import { interviewQuery } from "../../api/interviews";
import { problemQuery } from "../../api/queries";
import { useUser } from "../../api/session";
import useTitle from "../../hooks/useTitle";
import { loginPath } from "../../utils/nextPath";
import InterviewBar from "../Description/InterviewBar";
import { Solve, Waiting } from "../Description/ProblemPage";
import problemName from "../../utils/problemName";
import DesignInterview from "./DesignInterview";
import TalkInterview from "./TalkInterview";

const PageProblem = lazy(() => import("../Pages/PageProblem"));

/** A problem of an interview: the same editor, but without help, and what is submitted counts for the interview. */
function InterviewProblemPage() {
  const { id = "", problemId = "" } = useParams();
  const user = useUser();
  const { data: interview, error: interviewError, refetch: loadInterview } = useQuery(interviewQuery(user?.id, id));
  const { data: problem, error: problemError, refetch: loadProblem } = useQuery(problemQuery(problemId));
  useTitle(problem && problemName(problem));

  const back = { to: `/interviews/${id}`, name: "Interview" };
  if (user === null) return <Navigate to={loginPath(`/interviews/${id}/problems/${problemId}`)} replace />;
  if (!problem || !interview) return <Waiting back={back} error={interviewError ?? problemError} onRetry={() => Promise.all([loadInterview(), loadProblem()])} />;
  if (problem.question?.type === "design") return <DesignInterview key={`${id}.${problem._id}`} interview={interview} problem={problem} question={problem.question} />;
  if (problem.question?.type === "page") {
    return (
      <Suspense fallback={<p className="p-8">Loading…</p>}>
        <PageProblem key={`${id}.${problem._id}`} problem={problem} question={problem.question} interview={interview} />
      </Suspense>
    );
  }
  if (problem.question) return <TalkInterview key={`${id}.${problem._id}`} interview={interview} problem={problem} question={problem.question} />;
  return (
    <Solve
      key={`${id}.${problem._id}`}
      problem={problem}
      draftsOf={id}
      during={{ ids: { interviewId: id }, bar: <InterviewBar interview={interview} problemId={problem._id} />, back, hasHelp: false }}
    />
  );
}

export default InterviewProblemPage;
