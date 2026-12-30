import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";

import { tagCountsQuery } from "../api/queries";

const SHOWN = 9;

/** What problems are about, with how many there are. Pages work without it, so it only appears once it is there. */
function TopicTags({ chosen }: { chosen?: string }) {
  const { data = [] } = useQuery(tagCountsQuery);
  const [showsAll, setShowsAll] = useState(false);
  if (data.length === 0) return null;
  const shown = showsAll ? data : data.slice(0, SHOWN);
  return (
    <nav className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm" aria-label="Topics">
      {shown.map(({ name, count }) => (
        <Link key={name} className={`hover:text-primary ${name === chosen ? "font-semibold text-primary" : ""}`} to={`/problems?tag=${encodeURIComponent(name)}`}>
          {name} <span className="ws-chip ml-0.5 tabular-nums">{count.toLocaleString("en")}</span>
        </Link>
      ))}
      {data.length > SHOWN && (
        <button className="ws-muted hover:underline" aria-expanded={showsAll} onClick={() => setShowsAll(!showsAll)}>
          {showsAll ? "Show fewer" : `All ${data.length} topics`}
        </button>
      )}
    </nav>
  );
}

export default TopicTags;
