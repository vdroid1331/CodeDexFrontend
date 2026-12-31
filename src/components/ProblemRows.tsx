import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";

import type { ProblemSummary } from "../api";
import { acceptanceQuery } from "../api/queries";
import DifficultyChip from "./DifficultyChip";
import ProgressMark from "./ProgressMark";
import { KINDS } from "../constants/kinds";
import problemName from "../utils/problemName";

/** Problems that lead to their pages, with the user's progress and how often solutions are accepted, if that is known. */
function ProblemRows({ problems }: { problems: ProblemSummary[] }) {
  const hasProgress = problems.some(({ progress }) => progress);
  const { data: acceptance = {} } = useQuery(acceptanceQuery(problems.map(({ _id }) => _id)));
  return (
    <ul className="row-list">
      {problems.map(({ _id, number, slug, title, difficulty, progress, kind }) => (
        <li key={_id}>
          <Link className="row-link" to={`/problems/${slug ?? _id}`}>
            {hasProgress && (
              <span className="w-4">
                <ProgressMark progress={progress} />
              </span>
            )}
            <span className="min-w-0 flex-1">{problemName({ number, title })}</span>
            {kind && kind !== "code" && <span className="ws-chip">{KINDS.find(({ value }) => value === kind)?.chip}</span>}
            {acceptance[_id] && (
              <span className="ws-muted w-14 text-right text-sm tabular-nums max-sm:hidden" title={`${acceptance[_id].accepted} of ${acceptance[_id].total} submissions were accepted`}>
                {Math.round((acceptance[_id].accepted / acceptance[_id].total) * 100)}%
              </span>
            )}
            <DifficultyChip difficulty={difficulty} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default ProblemRows;
