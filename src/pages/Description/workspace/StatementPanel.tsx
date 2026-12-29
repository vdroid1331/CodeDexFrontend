import { useState } from "react";
import { Link } from "react-router";

import { Problem } from "../../../api";
import Statement from "../../../components/Statement";
import SubmissionList from "../../../components/SubmissionList";
import { DIFFICULTIES } from "../../../constants/Difficulties";
import Tabs from "./Tabs";

function StatementPanel({ problem }: { problem: Problem }) {
  const [tab, setTab] = useState<"description" | "editorial" | "submissions">("description");

  const markdown = tab === "editorial" ? problem.editorial || "There is no editorial yet." : problem.description;
  const difficulty = DIFFICULTIES.find(({ value }) => value === problem.difficulty);

  return (
    <section className="ws-panel" aria-label="Problem">
      <div className="ws-panel-header">
        <Tabs
          label="Problem"
          active={tab}
          onChange={setTab}
          tabs={[
            { id: "description", name: "Description", icon: "description" },
            { id: "editorial", name: "Editorial", icon: "editorial" },
            { id: "submissions", name: "Submissions", icon: "history" },
          ]}
        />
      </div>

      <div className="ws-scroll p-5" role="tabpanel">
        {tab === "description" && (
          <>
            <h1 className="ws-title">{problem.title}</h1>
            <div className="mt-3 mb-5 flex flex-wrap gap-2">
              <span className={`ws-chip ws-${problem.difficulty}`}>{difficulty?.name ?? problem.difficulty}</span>
              {problem.isArchived && <span className="ws-chip">Archived: takes no submissions</span>}
              {problem.tags?.map((tag) => (
                <Link key={tag} className="ws-chip" to={`/problems?tag=${encodeURIComponent(tag)}`}>
                  {tag}
                </Link>
              ))}
            </div>
          </>
        )}

        {tab === "submissions" ? (
          <SubmissionList problemId={problem._id} pages="here" />
        ) : (
          <Statement markdown={markdown} />
        )}
      </div>
    </section>
  );
}

export default StatementPanel;
