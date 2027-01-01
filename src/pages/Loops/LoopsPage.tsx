import { useQuery } from "@tanstack/react-query";
import { LOOP_ROLES, type LoopSummary } from "codedex-shared/contracts";
import { useState } from "react";
import { Link } from "react-router";

import { loopCompaniesQuery, loopsQuery, runsQuery } from "../../api/loops";
import { useUser } from "../../api/session";
import Pagination from "../../components/Pagination";
import { PlanCover } from "../../components/PlanCards";
import { Empty, Failure, Loading } from "../../components/States";
import useFilters from "../../hooks/useFilters";
import useTitle from "../../hooks/useTitle";
import { formatMinutes, plural } from "../../utils/format";
import RunRow from "./RunRow";

function LoopsPage() {
  useTitle("Interview loops");
  const { page, get, oneOf, set } = useFilters();
  const role = oneOf("role", LOOP_ROLES);
  const company = get("company");
  const { data: companies = [] } = useQuery(loopCompaniesQuery);
  const { data, error, isPlaceholderData, refetch } = useQuery(loopsQuery({ page, role, company }));
  return (
    <main className="page">
      <h1>Interview loops</h1>
      <p className="ws-muted mb-5 mt-2 max-w-3xl">All rounds of an interview, one after the other: a test, code, design and questions about you. Do them in one day or over some weeks. At the end, you see which round to work on.</p>
      <YourLoops />
      <div className="mb-4 flex flex-wrap gap-2">
        <select className="select select-bordered select-sm" aria-label="Role" value={role ?? ""} onChange={(e) => set({ role: e.target.value })}>
          <option value="">All roles</option>
          {LOOP_ROLES.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <select className="select select-bordered select-sm" aria-label="Company" value={company} onChange={(e) => set({ company: e.target.value })}>
          <option value="">All companies</option>
          <option value="none">Without a company</option>
          {companies.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </div>
      {!data ? (
        error ? (
          <Failure error={error} onRetry={refetch} />
        ) : (
          <Loading />
        )
      ) : (
        <div className={isPlaceholderData ? "opacity-50" : ""} aria-busy={isPlaceholderData}>
          {data.loops.length > 0 ? (
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loops">
              {data.loops.map((loop) => (
                <LoopCard key={loop.slug} loop={loop} />
              ))}
            </ul>
          ) : (
            <Empty text={data.pagination.total > 0 ? "There is nothing on this page." : "There is no loop for this yet. Take the general one of the role, where you can choose a company, too."} />
          )}
          <Pagination page={page} totalPages={data.pagination.totalPages} />
        </div>
      )}
    </main>
  );
}

const LoopCard = ({ loop: { slug, title, role, company, summary, roundCount, minutes } }: { loop: LoopSummary }) => (
  <li className="min-w-0">
    <Link className="plan-card plan-featured h-full" to={`/loops/${slug}`}>
      <PlanCover title={`All Rounds: ${title}`} />
      <span className="flex flex-1 flex-col gap-1 p-4">
        <b className="text-base leading-tight">{title}</b>
        <span className="ws-muted line-clamp-3 text-sm">{summary}</span>
        <span className="ws-muted mt-auto pt-2 text-xs">{[plural(roundCount, "round"), formatMinutes(minutes), company && role].filter(Boolean).join(" · ")}</span>
      </span>
    </Link>
  </li>
);

/** Nothing for guests, and for those who haven't started one. */
function YourLoops() {
  const user = useUser();
  const [page, setPage] = useState(1);
  const { data } = useQuery(runsQuery(user?.id, page));
  if (!data || data.pagination.total === 0) return null;
  return (
    <section className="mb-8" aria-label="Your loops">
      <h2 className="mb-3">Your loops</h2>
      <ul className="row-list">
        {data.runs.map((run) => (
          <RunRow key={run.id} run={run} />
        ))}
      </ul>
      <Pagination page={page} totalPages={data.pagination.totalPages} onChange={setPage} />
    </section>
  );
}

export default LoopsPage;
