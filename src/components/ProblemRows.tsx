import { Link } from "react-router";

import type { ProblemSummary } from "../api";
import DifficultyChip from "./DifficultyChip";
import Icon from "./Icon";

/** Problems that lead to their pages, with the user's progress if it is known. */
function ProblemRows({ problems }: { problems: ProblemSummary[] }) {
  const hasProgress = problems.some(({ progress }) => progress);
  return (
    <ul className="row-list">
      {problems.map(({ _id, slug, title, difficulty, progress }) => (
        <li key={_id}>
          <Link className="row-link" to={`/problems/${slug ?? _id}`}>
            {hasProgress && (
              <span className="w-4">
                {progress === "solved" && (
                  <span className="ws-good" title="Solved">
                    <Icon name="solved" />
                    <span className="sr-only">Solved</span>
                  </span>
                )}
                {progress === "attempted" && (
                  <span className="ws-warn" title="Attempted">
                    <span className="ws-dot" />
                    <span className="sr-only">Attempted</span>
                  </span>
                )}
              </span>
            )}
            <span className="flex-1">{title}</span>
            <DifficultyChip difficulty={difficulty} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default ProblemRows;
