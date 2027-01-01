import type { LoopRunSummary } from "codedex-shared/contracts";
import { Link } from "react-router";

import { fullTime, plural } from "../../utils/format";

function RunRow({ run: { id, title, startedAt, isOpen, roundCount, startedCount } }: { run: LoopRunSummary }) {
  return (
    <li>
      <Link className="row-link flex-wrap" to={`/loops/runs/${id}`}>
        <span className="min-w-0 flex-1 basis-56">
          <span className="block font-semibold">{title}</span>
          <time className="ws-muted block text-sm" dateTime={startedAt}>
            {fullTime(startedAt)}
          </time>
        </span>
        {isOpen && <span className="ws-chip ws-easy">Open</span>}
        <span className="ws-muted text-sm">{isOpen ? `${startedCount} of ${plural(roundCount, "round")}` : plural(roundCount, "round")}</span>
      </Link>
    </li>
  );
}

export default RunRow;
