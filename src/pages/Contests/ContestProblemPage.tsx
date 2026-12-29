import { useQuery } from "@tanstack/react-query";
import { Navigate, useParams } from "react-router";

import { contestProblemQuery, contestQuery } from "../../api/contests";
import { useUser } from "../../api/session";
import useTitle from "../../hooks/useTitle";
import { loginPath } from "../../utils/nextPath";
import ContestBar from "../Description/ContestBar";
import { Solve, Waiting } from "../Description/ProblemPage";

/** A problem of a contest: the same editor, but what is submitted counts for the contest. */
function ContestProblemPage() {
  const { id = "", problemId = "" } = useParams();
  const user = useUser();
  const { data: contest, error: contestError, refetch: loadContest } = useQuery(contestQuery(user?.id, id));
  const { data: problem, error: problemError, refetch: loadProblem } = useQuery(contestProblemQuery(user?.id, id, problemId));
  const label = contest?.problems?.find((item) => item.problemId === problemId)?.label;
  useTitle(problem && `${label ? `${label}. ` : ""}${problem.title}`);

  const back = { to: `/contests/${id}`, name: "Contest" };
  if (user === null) return <Navigate to={loginPath(`/contests/${id}/problems/${problemId}`)} replace />;
  if (!problem || !contest) return <Waiting back={back} error={contestError ?? problemError} onRetry={() => Promise.all([loadContest(), loadProblem()])} />;
  return (
    <Solve key={problem._id} problem={problem} during={{ ids: { contestId: id }, bar: <ContestBar contest={contest} problemId={problem._id} />, back, hasHelp: false }} />
  );
}

export default ContestProblemPage;
