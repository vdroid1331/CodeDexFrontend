import { useQuery, useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense, useEffect } from "react";
import { useLocation, useNavigate, useParams } from "react-router";

import type { Problem } from "../../api";
import { type Contest, forgetContests } from "../../api/contests";
import { forgetSubmissions, problemQuery } from "../../api/queries";
import { useUser } from "../../api/session";
import Navbar from "../../components/Navbar";
import SiteBanner from "../../components/SiteBanner";
import { Failure, Loading } from "../../components/States";
import useRun from "../../hooks/useRun";
import useSavedToggle from "../../hooks/useSavedToggle";
import useSocket from "../../hooks/useSocket";
import useSolution from "../../hooks/useSolution";
import useSubmission from "../../hooks/useSubmission";
import useTitle from "../../hooks/useTitle";
import { loginPath } from "../../utils/nextPath";
import ContestBar from "./ContestBar";

// Each brings its own code editor, so only load the one in use
const Workspace = lazy(() => import("./workspace/Workspace"));
const ClassicDescription = lazy(() => import("./ClassicDescription"));

/** Switches between the two views. What the user wrote and what is being judged stay. In a contest, everything counts for it. */
export function Solve({ problem, contest }: { problem: Problem; contest?: Contest }) {
  const user = useUser();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const solution = useSolution(problem);
  const socket = useSocket(user?.id);
  const submission = useSubmission(socket);
  const run = useRun(socket);

  // The new submission belongs in the lists and counts
  const queryClient = useQueryClient();
  const { phase } = submission.state;
  useEffect(() => {
    if (phase !== "done") return;
    forgetSubmissions(queryClient);
    forgetContests(queryClient);
  }, [phase, queryClient]);

  /** Sends guests to log in first. Their code is still there when they come back. */
  const withLogin = <Request,>(start: (request: Request) => Promise<void>) => async (request: Request) => {
    if (user === null) navigate(loginPath(pathname));
    else await start(request);
  };
  const views = {
    submission: {
      ...submission,
      start: withLogin((request: Parameters<typeof submission.start>[0]) => {
        solution.loaded?.dismiss(); // it is a new submission now
        return submission.start({ ...request, contestId: contest?.id });
      }),
    },
    run: { ...run, start: withLogin((request: Parameters<typeof run.start>[0]) => run.start({ ...request, contestId: contest?.id })) },
  };
  const [isClassic, setIsClassic] = useSavedToggle("codedex.classicView", false);

  return (
    <Suspense fallback={<p className="p-8">Loading…</p>}>
      {isClassic ? (
        <>
          <SiteBanner />
          <Navbar />
          {contest && <ContestBar contest={contest} problemId={problem._id} />}
          <ClassicDescription
            contestId={contest?.id}
            problem={problem}
            solution={solution}
            {...views}
            onLeaveClassic={() => setIsClassic(false)}
          />
        </>
      ) : (
        <Workspace
          contest={contest}
          problem={problem}
          solution={solution}
          {...views}
          onUseClassic={() => setIsClassic(true)}
        />
      )}
    </Suspense>
  );
}

/** Loads the problem in the URL. */
function ProblemPage() {
  const { idOrSlug = "" } = useParams();
  const { data: problem, error, refetch } = useQuery(problemQuery(idOrSlug));
  useTitle(problem?.title);

  if (!problem) {
    return (
      <>
        <SiteBanner />
        <Navbar />
        <main className="page">{error ? <Failure error={error} onRetry={refetch} /> : <Loading />}</main>
      </>
    );
  }
  return <Solve key={problem._id} problem={problem} />;
}

export default ProblemPage;
