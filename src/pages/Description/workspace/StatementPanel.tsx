import { useState } from "react";
import ReactMarkdown from "react-markdown";
import { Link } from "react-router";

import { Problem } from "../../../api";
import { DIFFICULTIES } from "../../../constants/Difficulties";
import { VERDICT_NAMES } from "../../../constants/Verdicts";
import type { Attempt } from "../../../hooks/useAttempts";
import useSavedToggle from "../../../hooks/useSavedToggle";
import toImageUrl from "../../../utils/imageUrl";
import Tabs from "./Tabs";

type StatementPanelProps = {
  problem: Problem;
  attempts: Attempt[];
  onOpenAttempt: (attempt: Attempt) => void;
};

function StatementPanel({ problem, attempts, onOpenAttempt }: StatementPanelProps) {
  const [tab, setTab] = useState<"description" | "editorial" | "submissions">("description");
  // Some drawings are black on transparent, which is hard to see on a dark background
  const [whiteImages, setWhiteImages] = useSavedToggle("codedex.whiteImageBackground", true);

  const markdown = tab === "editorial" ? problem.editorial || "There is no editorial yet." : problem.description;
  const hasImages = tab !== "submissions" && /!\[[^\]]*\]\(/.test(markdown);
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
              {problem.tags?.map((tag) => (
                <Link key={tag} className="ws-chip" to={`/problems?tag=${encodeURIComponent(tag)}`}>
                  {tag}
                </Link>
              ))}
            </div>
          </>
        )}

        {hasImages && (
          <label className="ws-check mb-4">
            <input type="checkbox" checked={whiteImages} onChange={(e) => setWhiteImages(e.target.checked)} />
            White background behind images
          </label>
        )}

        {tab === "submissions" ? (
          <AttemptList attempts={attempts} onOpen={onOpenAttempt} />
        ) : (
          <div className={`ws-statement ${whiteImages ? "ws-white-images" : ""}`}>
            {/* Safe as it is: ReactMarkdown shows HTML as text and drops javascript: links */}
            <ReactMarkdown urlTransform={toImageUrl}>{markdown}</ReactMarkdown>
          </div>
        )}
      </div>
    </section>
  );
}

function AttemptList({ attempts, onOpen }: { attempts: Attempt[]; onOpen: (attempt: Attempt) => void }) {
  if (attempts.length === 0) {
    return <p className="ws-muted">What you submit on this visit appears here.</p>;
  }
  return (
    <ul className="flex flex-col gap-2">
      {attempts.map((attempt) => (
        <li key={attempt.result.submissionId}>
          <button className="ws-attempt" onClick={() => onOpen(attempt)}>
            <span className={attempt.result.status === "AC" ? "ws-good" : "ws-bad"}>
              {VERDICT_NAMES[attempt.result.status]}
            </span>
            <span className="ws-muted">{attempt.languageName}</span>
            <span className="ws-muted ml-auto">{attempt.time}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export default StatementPanel;
