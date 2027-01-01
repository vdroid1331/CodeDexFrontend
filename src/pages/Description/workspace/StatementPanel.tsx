import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useLocation } from "react-router";

import { Problem } from "../../../api";
import { allowanceQuery } from "../../../api/ai";
import { useUser } from "../../../api/session";
import Companies from "../../../components/Companies";
import SimilarProblems from "../../../components/SimilarProblems";
import Statement from "../../../components/Statement";
import SubmissionList from "../../../components/SubmissionList";
import type { Solution } from "../../../hooks/useSolution";
import { DIFFICULTIES } from "../../../constants/Difficulties";
import Interviewer from "../../Interviews/Interviewer";
import Hints from "../Hints";
import { DesignChecklist, KeepButtons, Notes } from "../MyProblem";
import { DiscussionLink, ProblemDiscussion, Solutions } from "../ProblemPosts";
import Tabs from "./Tabs";
import problemName from "../../../utils/problemName";

const TABS = [
  { id: "description", name: "Description", icon: "description" },
  { id: "editorial", name: "Editorial", icon: "editorial" },
  { id: "solutions", name: "Solutions", icon: "code" },
  { id: "discuss", name: "Discuss", icon: "comment" },
  { id: "submissions", name: "Submissions", icon: "history" },
  { id: "hints", name: "Hints", icon: "hint" },
  { id: "interviewer", name: "Interviewer", icon: "comment" },
  { id: "notes", name: "Notes", icon: "edit" },
] as const;

/** `hasHelp` is false in contests and interviews. In an interview, there is an AI that asks questions instead. */
function StatementPanel({ problem, solution, hasHelp, interviewId }: { problem: Problem; solution: Solution; hasHelp: boolean; interviewId?: string }) {
  const user = useUser();
  const { data: allowance } = useQuery(allowanceQuery(interviewId && user?.id));
  const { hash } = useLocation();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>(hash === "#notes" && hasHelp ? "notes" : "description");

  const markdown = tab === "editorial" ? problem.editorial || "There is no editorial yet." : problem.description;
  const difficulty = DIFFICULTIES.find(({ value }) => value === problem.difficulty);

  return (
    <section className="ws-panel" aria-label="Problem">
      <div className="ws-panel-header">
        <Tabs
          label="Problem"
          active={tab}
          onChange={setTab}
          tabs={TABS.filter(({ id }) => (id === "interviewer" ? interviewId && allowance?.isOn : hasHelp || id === "description" || id === "submissions"))}
        />
      </div>

      <div className="ws-scroll p-5" role="tabpanel">
        {tab === "description" && (
          <>
            <h1 className="ws-title">{problemName(problem)}</h1>
            <div className="mt-3 mb-5 flex flex-wrap gap-2">
              <span className={`ws-chip ws-${problem.difficulty}`}>{difficulty?.name ?? problem.difficulty}</span>
              {problem.isArchived && <span className="ws-chip">Archived: takes no submissions</span>}
              {hasHelp && problem.tags?.map((tag) => (
                <Link key={tag} className="ws-chip" to={`/problems?tag=${encodeURIComponent(tag)}`}>
                  {tag}
                </Link>
              ))}
              {hasHelp && <Companies problem={problem} />}
              {hasHelp && <KeepButtons problemId={problem._id} />}
            </div>
          </>
        )}

        {tab === "submissions" ? (
          <SubmissionList problemId={problem._id} pages="here" />
        ) : tab === "hints" ? (
          <Hints problem={problem} solution={solution} />
        ) : tab === "interviewer" && interviewId ? (
          <Interviewer interviewId={interviewId} problemId={problem._id} solution={solution} />
        ) : tab === "discuss" ? (
          <ProblemDiscussion problem={problem} />
        ) : tab === "solutions" ? (
          <Solutions problem={problem} />
        ) : tab === "notes" ? (
          <Notes problemId={problem._id} />
        ) : (
          <>
            <Statement markdown={markdown} />
            {tab === "editorial" && <DesignChecklist problem={problem} />}
            {tab === "description" && hasHelp && (
              <>
                <SimilarProblems problemId={problem._id} />
                <DiscussionLink problemId={problem._id} onOpen={() => setTab("discuss")} />
              </>
            )}
          </>
        )}
      </div>
    </section>
  );
}

export default StatementPanel;
