import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { similarQuery } from "../api/queries";
import { useUser } from "../api/session";
import ProblemRows from "./ProblemRows";
import { Failure, Loading } from "./States";

const NEXT = 3;

/** Closed at first, because the names of others can already say how to solve this one. */
function SimilarProblems({ problemId }: { problemId: string }) {
  const user = useUser();
  const [isOpen, setIsOpen] = useState(false);
  const { data, error, refetch } = useQuery({ ...similarQuery(user && user.id, problemId), enabled: isOpen && user !== undefined });
  return (
    <details className="mt-6" onToggle={(e) => setIsOpen(e.currentTarget.open)}>
      <summary className="cursor-pointer font-semibold">Similar problems</summary>
      <div className="mt-3">
        {data ? (
          data.length > 0 ? <ProblemRows problems={data} /> : <p className="ws-muted">There is nothing like it yet.</p>
        ) : error ? (
          <Failure error={error} onRetry={refetch} />
        ) : (
          <Loading rows={3} />
        )}
      </div>
    </details>
  );
}

/** After a solution was accepted: similar ones that the user hasn't solved. Without any, or if they can't be loaded, nothing. */
export function TryNext({ problemId }: { problemId: string }) {
  const user = useUser();
  const { data = [] } = useQuery(similarQuery(user && user.id, problemId));
  const open = data.filter(({ progress }) => progress !== "solved").slice(0, NEXT);
  if (open.length === 0) return null;
  return (
    <section className="mt-5" aria-label="Try next">
      <h3 className="ws-label">Try next</h3>
      <ProblemRows problems={open} />
    </section>
  );
}

export default SimilarProblems;
