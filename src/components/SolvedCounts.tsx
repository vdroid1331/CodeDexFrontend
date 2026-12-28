import type { SolvedCounts as Counts } from "codedex-shared/contracts";

import { DIFFICULTIES } from "../constants/Difficulties";

/** How many problems of each difficulty a user has solved. */
function SolvedCounts({ counts }: { counts: Counts }) {
  const all = Object.values(counts);
  const sum = (of: "solved" | "total") => all.reduce((sum, count) => sum + count[of], 0);
  return (
    <div className="flex flex-wrap items-center gap-x-10 gap-y-4">
      <p>
        <span className="text-4xl font-bold">{sum("solved")}</span>
        <span className="ws-muted"> of {sum("total")} solved</span>
      </p>
      <ul className="flex min-w-60 flex-1 flex-col gap-2">
        {DIFFICULTIES.map(({ value, name }) => {
          const { solved, total } = counts[value];
          return (
            <li key={value} className="flex items-center gap-3 text-sm">
              <span className="w-16">{name}</span>
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-base-300">
                <span className={`block h-full rounded-full bar-${value}`} style={{ width: `${total ? (solved / total) * 100 : 0}%` }} />
              </span>
              <span className="ws-muted w-14 text-right tabular-nums">
                {solved} / {total}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default SolvedCounts;
