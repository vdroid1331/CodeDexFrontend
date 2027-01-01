import { useQuery, useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";

import type { Problem } from "../../api";
import { forgetContests } from "../../api/contests";
import { forgetInterviews } from "../../api/interviews";
import { forgetSubmissions, problemQuery } from "../../api/queries";
import { useUser } from "../../api/session";
import Icon from "../../components/Icon";
import Navbar from "../../components/Navbar";
import SiteBanner from "../../components/SiteBanner";
import { Failure, Loading } from "../../components/States";
import type { Pair } from "../../hooks/usePairRoom";
import useRun from "../../hooks/useRun";
import useSavedToggle from "../../hooks/useSavedToggle";
import useSocket from "../../hooks/useSocket";
import useSolution, { type Solution } from "../../hooks/useSolution";
import useSubmission from "../../hooks/useSubmission";
import useTitle from "../../hooks/useTitle";
import errorMessage from "../../utils/errorMessage";
import { loginPath } from "../../utils/nextPath";
import type { During } from "./during";
import ProblemNavigation from "./list/ProblemNavigation";
import problemName from "../../utils/problemName";
import QuestionView from "../Questions/QuestionView";

// Each brings its own code editor, so only load the one in use
const Workspace = lazy(() => import("./workspace/Workspace"));
const PageProblem = lazy(() => import("../Pages/PageProblem"));
const ClassicDescription = lazy(() => import("./ClassicDescription"));

type SolveProps = { problem: Problem; during?: During };

/** The user's own code. `draftsOf` keeps it apart from that of other places. */
export function Solve({ draftsOf, ...props }: SolveProps & { draftsOf?: string }) {
  const solution = useSolution(props.problem, draftsOf);
  return <SolveWith {...props} solution={solution} />;
}

/** Switches between the two views. What the user wrote and what is being judged stay. */
export function SolveWith({ problem, during, solution, pair }: SolveProps & { solution: Solution; pair?: Pair }) {
  const user = useUser();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const socket = useSocket();
  const submission = useSubmission(socket);
  const run = useRun(socket);

  // The new submission belongs in the lists and counts
  const queryClient = useQueryClient();
  const { phase } = submission.state;
  useEffect(() => {
    if (phase !== "done") return;
    forgetSubmissions(queryClient);
    forgetContests(queryClient);
    forgetInterviews(queryClient);
  }, [phase, queryClient]);

  // Everyone in the room gets to see it
  const share = useRef(pair?.share);
  useEffect(() => {
    share.current = pair?.share;
  });
  useEffect(() => {
    if (submission.state.phase === "done") share.current?.({ kind: "submission", result: submission.state.result });
  }, [submission.state]);
  useEffect(() => {
    if (run.state.phase === "done") share.current?.({ kind: "run", result: run.state.result });
  }, [run.state]);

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
        return submission.start({ ...request, ...during?.ids });
      }),
    },
    run: { ...run, start: withLogin((request: Parameters<typeof run.start>[0]) => run.start({ ...request, ...during?.ids })) },
  };
  const [isClassic, setIsClassic] = useSavedToggle("codedex.classicView", false);

  const openRoom = withLogin(async () => {
    const { language } = solution;
    if (!socket || !language) return;
    const code = Object.fromEntries(problem.codeStubs.map((stub) => [stub.language, stub.language === language ? solution.code : (stub.userSnippet ?? "")]));
    try {
      // Only now, because it is big and few need it
      const { createRoom } = await import("../../hooks/usePairRoom");
      navigate(`/pair/${await createRoom(socket, { problemId: problem._id, language, code })}`);
    } catch (error) {
      window.alert(errorMessage(error));
    }
  });

  return (
    <Suspense fallback={<p className="p-8">Loading…</p>}>
      {isClassic && !pair ? (
        <>
          <SiteBanner />
          <Navbar />
          {during ? (
            during.bar
          ) : (
            <div className="px-4 pt-3">
              <ProblemNavigation problem={problem} />
            </div>
          )}
          <ClassicDescription hasHelp={during?.hasHelp ?? true} problem={problem} solution={solution} {...views} onLeaveClassic={() => setIsClassic(false)} />
        </>
      ) : (
        <Workspace
          during={during}
          pair={pair}
          problem={problem}
          solution={solution}
          {...views}
          onUseClassic={pair ? undefined : () => setIsClassic(true)}
          onPair={during || problem.isArchived ? undefined : () => openRoom(undefined)}
        />
      )}
    </Suspense>
  );
}

/** Until a problem that belongs to something else is there. */
export function Waiting({ back, error, onRetry }: { back: During["back"]; error: unknown; onRetry: () => void }) {
  return (
    <>
      <SiteBanner />
      <Navbar />
      <main className="page">
        <Link className="ws-muted mb-4 inline-flex items-center gap-1 text-sm hover:underline" to={back.to}>
          <Icon name="back" />
          {back.name}
        </Link>
        {error ? <Failure error={error} onRetry={onRetry} /> : <Loading />}
      </main>
    </>
  );
}

/** Loads the problem in the URL. */
function ProblemPage() {
  const { idOrSlug = "" } = useParams();
  const { data: problem, error, refetch } = useQuery(problemQuery(idOrSlug));
  useTitle(problem && problemName(problem));

  if (!problem) {
    return (
      <>
        <SiteBanner />
        <Navbar />
        <main className="page">{error ? <Failure error={error} onRetry={refetch} /> : <Loading />}</main>
      </>
    );
  }
  if (problem.question?.type === "page") {
    return (
      <Suspense fallback={<p className="p-8">Loading…</p>}>
        <PageProblem key={problem._id} problem={problem} question={problem.question} />
      </Suspense>
    );
  }
  if (problem.question) return <QuestionView key={problem._id} problem={problem} question={problem.question} />;
  return <Solve key={problem._id} problem={problem} />;
}

export default ProblemPage;
