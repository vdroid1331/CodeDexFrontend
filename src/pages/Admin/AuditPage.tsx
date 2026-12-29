import type { AuditLogRow } from "codedex-shared/contracts";
import { useState } from "react";
import { Link } from "react-router";

import { downloadAuditLog, useAuditLog, useNames } from "../../api/admin";
import useAction from "../../hooks/useAction";
import useFilters from "../../hooks/useFilters";
import useTitle from "../../hooks/useTitle";
import { fullTime } from "../../utils/format";
import { DateFilters, ErrorText, FilterChip, FilterSelect, Table } from "./parts";

const GROUPS = [
  { value: "problem.", name: "Problems" },
  { value: "list.", name: "Lists" },
  { value: "submission.", name: "Submissions" },
  { value: "queue.", name: "Queues" },
  { value: "user.", name: "Users" },
  { value: "settings.", name: "Settings" },
  { value: "audit.", name: "Exports of this log" },
];

/** Where the thing that was changed is, if it has a page. */
function targetPath(target: string) {
  const [type, id] = target.split(":");
  return { problem: `/admin/problems/${id}`, user: `/admin/users/${id}`, submission: `/submissions/${id}`, list: `/lists/${id}`, contest: `/admin/contests/${id}` }[id ? type : ""];
}

function Entry({ entry }: { entry: AuditLogRow }) {
  const [isOpen, setIsOpen] = useState(false);
  const { set } = useFilters();
  const { at, actorId, actorName, action, target, before, after, ip } = entry;
  const path = targetPath(target);
  const show = (value: unknown) => (value === undefined || value === null ? "–" : JSON.stringify(value, null, 2));
  return (
    <>
      <tr>
        <td>{fullTime(at)}</td>
        <td>
          <button className="hover:underline" title="Only this person" onClick={() => set({ actor: actorId })}>
            {actorName ?? actorId}
          </button>
        </td>
        <td className="admin-mono">{action}</td>
        <td className="admin-mono">
          {path ? (
            <Link className="link" to={path}>
              {target}
            </Link>
          ) : (
            target
          )}
        </td>
        <td>
          <button className="btn btn-xs" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
            {isOpen ? "Close" : "Details"}
          </button>
        </td>
      </tr>
      {isOpen && (
        <tr>
          <td colSpan={5}>
            <div className="admin-pair whitespace-normal">
              <div>
                <p className="ws-label">Before</p>
                <pre className="ws-block">{show(before)}</pre>
              </div>
              <div>
                <p className="ws-label">After</p>
                <pre className="ws-block">{show(after)}</pre>
              </div>
            </div>
            <p className="ws-muted mt-2 text-sm">From the address {ip ?? "unknown"}</p>
          </td>
        </tr>
      )}
    </>
  );
}

/** Everything that was changed in this panel. Entries can't be changed or deleted. */
function AuditPage() {
  useTitle("Audit log");
  const { page, get, set } = useFilters();
  const action = GROUPS.find(({ value }) => value === get("action"))?.value;
  const filters = { action, actorId: get("actor"), target: get("target"), from: get("from"), to: get("to") };
  const query = useAuditLog({ page, ...filters });
  const nameOf = useNames(filters.actorId ? [filters.actorId] : []);
  const { run, isBusy, error } = useAction();
  return (
    <>
      <div className="mb-5 flex items-center justify-between gap-4">
        <h1>Audit log</h1>
        <button className="btn btn-sm" disabled={isBusy} onClick={() => run(() => downloadAuditLog(filters))}>
          Download as CSV
        </button>
      </div>
      <ErrorText>{error}</ErrorText>
      <div className="mb-4 flex flex-wrap gap-2" role="search">
        <FilterSelect label="What was changed" any="Everything" value={action} options={GROUPS} onChange={(action) => set({ action })} />
        <DateFilters from={filters.from} to={filters.to} onChange={set} />
        {filters.actorId && <FilterChip onClear={() => set({ actor: "" })}>By {nameOf(filters.actorId)}</FilterChip>}
        {filters.target && <FilterChip onClear={() => set({ target: "" })}>{filters.target}</FilterChip>}
      </div>
      <Table query={query} page={page} name={["entry", "entries"]} empty="Nothing matches these filters." columns={["Time", "Who", "Action", "What", ""]} row={(entry) => <Entry key={entry.id} entry={entry} />} />
    </>
  );
}

export default AuditPage;
