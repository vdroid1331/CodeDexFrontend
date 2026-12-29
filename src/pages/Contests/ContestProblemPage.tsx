import { useQuery } from "@tanstack/react-query";
import { Link, Navigate, useParams } from "react-router";

import { contestProblemQuery, contestQuery } from "../../api/contests";
import { useUser } from "../../api/session";
import Icon from "../../components/Icon";
import Navbar from "../../components/Navbar";
import SiteBanner from "../../components/SiteBanner";
import { Failure, Loading } from "../../components/States";
import useTitle from "../../hooks/useTitle";
import { loginPath } from "../../utils/nextPath";
import { Solve } from "../Description/ProblemPage";

/** A problem of a contest: the same editor, but what is submitted counts for the contest. */
function ContestProblemPage() {
  const { id = "", problemId = "" } = useParams();
  const user = useUser();
  const { data: contest, error: contestError, refetch: loadContest } = useQuery(contestQuery(user?.id, id));
  const { data: problem, error: problemError, refetch: loadProblem } = useQuery(contestProblemQuery(user?.id, id, problemId));
  const label = contest?.problems?.find((item) => item.problemId === problemId)?.label;
  useTitle(problem && `${label ? `${label}. ` : ""}${problem.title}`);

  if (user === null) return <Navigate to={loginPath(`/contests/${id}/problems/${problemId}`)} replace />;
  if (problem && contest) return <Solve key={problem._id} problem={problem} contest={contest} />;
  const error = contestError ?? problemError;
  return (
    <>
      <SiteBanner />
      <Navbar />
      <main className="page">
        <Link className="ws-muted mb-4 inline-flex items-center gap-1 text-sm hover:underline" to={`/contests/${id}`}>
          <Icon name="back" />
          Back to the contest
        </Link>
        {error ? <Failure error={error} onRetry={() => Promise.all([loadContest(), loadProblem()])} /> : <Loading />}
      </main>
    </>
  );
}

export default ContestProblemPage;
