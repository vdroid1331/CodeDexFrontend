import { useQueryClient } from "@tanstack/react-query";
import type { ReportCase, ReportDecision } from "codedex-shared/contracts";
import { useState } from "react";
import { Link } from "react-router";

import { decideReport, useReports } from "../../api/admin";
import { forgetDiscussions } from "../../api/discussions";
import { useUser } from "../../api/session";
import Pagination from "../../components/Pagination";
import { Empty, Failure, Loading } from "../../components/States";
import UserText from "../../components/UserText";
import useFilters from "../../hooks/useFilters";
import useTitle from "../../hooks/useTitle";
import { plural } from "../../utils/format";
import { ConfirmDialog, Time } from "./parts";
import { can } from "./sections";

function DecideDialog({ item, decision, onClose }: { item: ReportCase; decision: ReportDecision; onClose: () => void }) {
  const [warning, setWarning] = useState("");
  const queryClient = useQueryClient();
  const decide = async () => {
    await decideReport(item.id, { decision, warning: warning.trim() });
    await Promise.all([queryClient.invalidateQueries({ queryKey: ["admin"] }), forgetDiscussions(queryClient)]);
  };
  return (
    <ConfirmDialog title={decision === "hide" ? `Hide this ${item.type}` : "Leave it as it is"} confirm={decision === "hide" ? "Hide it" : "Close the report"} isDangerous={decision === "hide"} onConfirm={decide} onClose={onClose}>
      <p>{decision === "hide" ? `Only ${item.authorName} and moderators will still see it.` : `Everyone can still see this ${item.type}.`}</p>
      <label className="flex flex-col gap-1 text-sm">
        Warning to {item.authorName}, if there should be one
        <textarea className="textarea textarea-bordered" rows={3} maxLength={500} value={warning} onChange={(e) => setWarning(e.target.value)} />
      </label>
    </ConfirmDialog>
  );
}

function Case({ item }: { item: ReportCase }) {
  const { type, postId, authorId, authorName, title, body, status, count, reports, reportedAt, decision, warning, decidedBy, decidedAt } = item;
  const me = useUser();
  const [deciding, setDeciding] = useState<ReportDecision | null>(null);
  return (
    <li className="card-box" aria-label={`Reported ${type} by ${authorName}`}>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="ws-chip">{type === "post" ? "Post" : "Comment"}</span>
        <span>
          by <Link className="link" to={`/admin/users/${authorId}`}>{authorName}</Link>
        </span>
        <span className="ws-muted">
          · {plural(count, "report")}, the last one <Time date={reportedAt} />
        </span>
        <Link className="link ml-auto" to={`/discuss/${postId}`}>
          {type === "post" ? "Open it" : "Open its post"}
        </Link>
      </div>
      <div className="mb-3 max-h-60 overflow-auto rounded-lg border border-base-300 p-3">
        {title && <p className="mb-2 font-semibold">{title}</p>}
        <UserText markdown={body} />
      </div>
      <ul className="mb-3 max-h-40 overflow-auto text-sm">
        {reports.map(({ userName, reason, text, at }) => (
          <li key={userName} className="[overflow-wrap:anywhere]">
            <strong>{reason}</strong> {text && `“${text}” `}
            <span className="ws-muted">
              from {userName}, <Time date={at} />
            </span>
          </li>
        ))}
      </ul>
      {status === "closed" ? (
        <p className="ws-muted text-sm">
          {decision === "hide" ? "Hidden" : "Left as it is"} by {decidedBy}, <Time date={decidedAt!} />
          {warning && `, with a warning: “${warning}”`}
        </p>
      ) : authorId === me?.id ? (
        <p className="ws-muted text-sm">You wrote this, so somebody else has to decide.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-error btn-outline btn-sm" onClick={() => setDeciding("hide")}>
            Hide…
          </button>
          <button className="btn btn-sm" onClick={() => setDeciding("dismiss")}>
            Leave it…
          </button>
        </div>
      )}
      {deciding && <DecideDialog item={item} decision={deciding} onClose={() => setDeciding(null)} />}
    </li>
  );
}

/** What users have reported. Suspending someone is on their own page. */
function ReportsPage() {
  useTitle("Reports");
  const { page, oneOf, set } = useFilters();
  const status = oneOf("status", ["closed"]) ?? "open";
  const { data, error, isPlaceholderData, refetch } = useReports({ page, status });
  const me = useUser();
  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1>Reports</h1>
        <div className="join" role="group" aria-label="Which reports">
          {(["open", "closed"] as const).map((value) => (
            <button key={value} className={`btn join-item btn-sm ${value === status ? "btn-active" : ""}`} aria-pressed={value === status} onClick={() => set({ status: value === "open" ? "" : value })}>
              {value === "open" ? "Open" : "Decided"}
            </button>
          ))}
        </div>
      </div>
      {!data ? (
        error ? (
          <Failure error={error} onRetry={refetch} />
        ) : (
          <Loading rows={4} />
        )
      ) : (
        <div className={isPlaceholderData ? "opacity-50" : ""} aria-busy={isPlaceholderData}>
          {data.items.length === 0 && <Empty text={data.pagination.total > 0 ? "There is nothing on this page." : status === "open" ? "Nothing to decide." : "Nothing was decided yet."} />}
          <ul className="flex flex-col gap-4">
            {data.items.map((item) => (
              <Case key={item.id} item={item} />
            ))}
          </ul>
          <Pagination page={page} totalPages={data.pagination.totalPages} />
          {data.items.length > 0 && can(me, "user:suspend") && <p className="ws-muted mt-4 text-sm">To suspend someone, open their name.</p>}
        </div>
      )}
    </>
  );
}

export default ReportsPage;
