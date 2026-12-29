import { useQuery } from "@tanstack/react-query";
import { MIN_RANKED_USERS, type RankingOf } from "codedex-shared/contracts";
import { useState } from "react";

import { rankingQuery } from "../api/queries";
import { formatMemory } from "../utils/format";

const formatTime = (ms: number) => `${ms.toLocaleString("en")} ms`;

/** How an accepted submission compares with those of other users. Without it, the page is still complete. */
function Ranking({ submissionId, language }: { submissionId: string; language: string }) {
  const { data } = useQuery(rankingQuery(submissionId));
  if (!data) return null;
  if (!data.time && !data.memory) {
    return <p className="ws-muted mt-4 text-sm">Once {MIN_RANKED_USERS} others have solved this in {language}, you can see how you compare.</p>;
  }
  return (
    <div className="mt-5 flex flex-wrap gap-x-8 gap-y-6">
      {data.time && <Histogram name="Runtime" better="Faster" ranking={data.time} language={language} format={formatTime} />}
      {data.memory && <Histogram name="Memory" better="Less" ranking={data.memory} language={language} format={formatMemory} />}
    </div>
  );
}

type HistogramProps = { name: string; better: string; ranking: RankingOf; language: string; format: (value: number) => string };

function Histogram({ name, better, ranking: { value, percent, buckets, step }, language, format }: HistogramProps) {
  const [shown, setShown] = useState<number | null>(null);
  const highest = Math.max(...buckets.map(({ count }) => count));
  const own = Math.min(Math.floor((value - buckets[0].from) / step), buckets.length - 1);
  const describe = (index: number) => {
    const { from, count } = buckets[index];
    const range = index === buckets.length - 1 ? `${format(from)} or more` : `${format(from)} to ${format(from + step)}`;
    return `${range}: ${count} ${count === 1 ? "user" : "users"}${index === own ? " and you" : ""}`;
  };
  return (
    <section className="min-w-56 max-w-md flex-1" aria-label={`${name} compared with others`}>
      <h3 className="ws-label !mb-0">{name}</h3>
      <p>
        <b className="text-lg">{format(value)}</b>{" "}
        <span className="ws-muted text-sm">
          {better} than {percent}% of others in {language}
        </span>
      </p>
      <div className="histogram" aria-hidden="true" onPointerLeave={() => setShown(null)}>
        {buckets.map(({ from, count }, i) => (
          <span key={from} data-own={i === own} onPointerEnter={() => setShown(i)}>
            {/* Even one user can be seen, and so can the own place */}
            <i style={{ height: count > 0 ? `max(4px, ${(count / highest) * 100}%)` : i === own ? "4px" : 0 }} />
          </span>
        ))}
      </div>
      <p className="ws-muted flex min-h-5 justify-between gap-2 text-xs" aria-hidden="true">
        {shown !== null ? (
          describe(shown)
        ) : (
          <>
            <span>{format(buckets[0].from)}</span>
            <span>
              <span className="histogram-key" /> You
            </span>
            <span>{buckets.length > 1 && `${format(buckets[buckets.length - 1].from)}+`}</span>
          </>
        )}
      </p>
      <ul className="sr-only">
        {buckets.map(({ from, count }, i) => (count > 0 || i === own) && <li key={from}>{describe(i)}</li>)}
      </ul>
    </section>
  );
}

export default Ranking;
