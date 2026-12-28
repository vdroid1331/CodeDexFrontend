import { lazy, Suspense, useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router";

import { fetchProblem, Problem } from "../../api";
import { useUser } from "../../api/session";
import Navbar from "../../components/Navbar";
import SideBar from "../../components/SideBar";
import useAttempts from "../../hooks/useAttempts";
import useRun from "../../hooks/useRun";
import useSavedToggle from "../../hooks/useSavedToggle";
import useSocket from "../../hooks/useSocket";
import useSolution from "../../hooks/useSolution";
import useSubmission from "../../hooks/useSubmission";
import errorMessage from "../../utils/errorMessage";
import { loginPath } from "../../utils/nextPath";

// Each brings its own code editor, so only load the one in use
const Workspace = lazy(() => import("./workspace/Workspace"));
const ClassicDescription = lazy(() => import("./ClassicDescription"));

/** Switches between the two views. What the user wrote and what is being judged stay. */
function Solve({ problem }: { problem: Problem }) {
  const user = useUser();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const solution = useSolution(problem);
  const socket = useSocket(user?.id);
  const submission = useSubmission(socket);
  const run = useRun(socket);
  const attempts = useAttempts(submission.state);

  /** Sends guests to log in first. Their code is still there when they come back. */
  const withLogin = <Request,>(start: (request: Request) => Promise<void>) => async (request: Request) => {
    if (user === null) navigate(loginPath(pathname));
    else await start(request);
  };
  const views = {
    submission: { ...submission, start: withLogin(submission.start) },
    run: { ...run, start: withLogin(run.start) },
  };
  const [isClassic, setIsClassic] = useSavedToggle("codedex.classicView", false);

  return (
    <Suspense fallback={<p className="p-8">Loading…</p>}>
      {isClassic ? (
        <>
          <Navbar />
          <SideBar />
          <ClassicDescription
            problem={problem}
            solution={solution}
            {...views}
            onLeaveClassic={() => setIsClassic(false)}
          />
        </>
      ) : (
        <Workspace
          problem={problem}
          solution={solution}
          {...views}
          attempts={attempts}
          onUseClassic={() => setIsClassic(true)}
        />
      )}
    </Suspense>
  );
}

/** Loads the problem in the URL. */
function ProblemPage() {
  const { idOrSlug = "" } = useParams();
  const [problem, setProblem] = useState<Problem | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let left = false;
    setProblem(null);
    setError("");
    fetchProblem(idOrSlug)
      .then((loaded) => !left && setProblem(loaded))
      .catch((error) => !left && setError(errorMessage(error)));
    return () => {
      left = true;
    };
  }, [idOrSlug]);

  if (!problem) {
    return (
      <>
        <Navbar />
        <SideBar />
        <p className="p-8">{error || "Loading…"}</p>
      </>
    );
  }
  return <Solve key={problem._id} problem={problem} />;
}

export default ProblemPage;
