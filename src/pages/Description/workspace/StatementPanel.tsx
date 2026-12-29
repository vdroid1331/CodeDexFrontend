import { useState } from "react";
import { Link, useLocation } from "react-router";

import { Problem } from "../../../api";
import Companies from "../../../components/Companies";
import Statement from "../../../components/Statement";
import SubmissionList from "../../../components/SubmissionList";
import type { Solution } from "../../../hooks/useSolution";
import { DIFFICULTIES } from "../../../constants/Difficulties";
import Hints from "../Hints";
import { KeepButtons, Notes } from "../MyProblem";
import ProblemPosts from "../ProblemPosts";
import Tabs from "./Tabs";

const TABS = [
  { id: "description", name: "Description", icon: "description" },
  { id: "editorial", name: "Editorial", icon: "editorial" },
  { id: "hints", name: "Hints", icon: "hint" },
  { id: "submissions", name: "Submissions", icon: "history" },
  { id: "discuss", name: "Discuss", icon: "comment" },
  { id: "notes", name: "Notes", icon: "edit" },
] as const;

/** `hasHelp` is false in contests and interviews. */
function StatementPanel({ problem, solution, hasHelp }: { problem: Problem; solution: Solution; hasHelp: boolean }) {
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
          tabs={TABS.filter(({ id }) => hasHelp || id === "description" || id === "submissions")}
        />
      </div>

      <div className="ws-scroll p-5" role="tabpanel">
        {tab === "description" && (
          <>
            <h1 className="ws-title">{problem.title}</h1>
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
        ) : tab === "discuss" ? (
          <ProblemPosts problem={problem} />
        ) : tab === "notes" ? (
          <Notes problemId={problem._id} />
        ) : (
          <Statement markdown={markdown} />
        )}
      </div>
    </section>
  );
}

export default StatementPanel;
