import { useQueryClient } from "@tanstack/react-query";
import { type ReportReason, REPORT_REASONS, type VoteResult, type VoteValue } from "codedex-shared/contracts";
import { type ReactNode, useState } from "react";
import { useLocation, useNavigate } from "react-router";

import { forgetDiscussions, remove, report, setHidden, type Target, vote } from "../../api/discussions";
import { useUser } from "../../api/session";
import Dialog from "../../components/Dialog";
import Icon from "../../components/Icon";
import UserText from "../../components/UserText";
import useAction from "../../hooks/useAction";
import { loginPath } from "../../utils/nextPath";

export function ErrorLine({ children }: { children: string }) {
  return (
    <p role="alert" className="ws-bad text-sm empty:hidden">
      {children}
    </p>
  );
}

/** Up, down, or back to nothing by pressing the same one again. */
export function Votes({ target, score, myVote = 0, isOwn }: { target: Target; score: number; myVote?: VoteValue; isOwn: boolean }) {
  const user = useUser();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const queryClient = useQueryClient();
  const { run, isBusy, error } = useAction();
  const [changed, setChanged] = useState<VoteResult | null>(null);
  const now = changed ?? { score, myVote };

  const press = (value: VoteValue) => {
    if (!user) return navigate(loginPath(pathname));
    run(async () => {
      setChanged(await vote(target, now.myVote === value ? 0 : value));
      // Loading the list again now would move what is being read
      queryClient.invalidateQueries({ queryKey: ["discuss"], refetchType: "none" });
    });
  };
  return (
    <span className="inline-flex items-center gap-1" role="group" aria-label="Votes">
      <button className={`ws-icon-button ${now.myVote === 1 ? "!text-success" : ""}`} aria-label="Vote up" aria-pressed={now.myVote === 1} title={isOwn ? "You can't vote for yourself" : undefined} disabled={isBusy || isOwn} onClick={() => press(1)}>
        <Icon name="up" />
      </button>
      <span className="min-w-6 text-center font-semibold" aria-label={`Score ${now.score}`}>
        {now.score}
      </span>
      <button className={`ws-icon-button ${now.myVote === -1 ? "!text-error" : ""}`} aria-label="Vote down" aria-pressed={now.myVote === -1} title={isOwn ? "You can't vote for yourself" : undefined} disabled={isBusy || isOwn} onClick={() => press(-1)}>
        <Icon name="down" />
      </button>
      {error && <ErrorLine>{error}</ErrorLine>}
    </span>
  );
}

type TextEditorProps = { label: string; value: string; onChange: (value: string) => void; maxLength: number; rows: number; autoFocus?: boolean };

/** Markdown with a preview. */
export function TextEditor({ label, value, onChange, maxLength, rows, autoFocus }: TextEditorProps) {
  const [isPreview, setIsPreview] = useState(false);
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <span>{label}</span>
        <button type="button" className="btn btn-ghost btn-xs" aria-pressed={isPreview} onClick={() => setIsPreview(!isPreview)}>
          {isPreview ? "Write" : "Preview"}
        </button>
      </div>
      {isPreview ? (
        <div className="min-h-24 rounded-lg border border-base-300 p-4" role="region" aria-label="Preview">
          {value.trim() ? <UserText markdown={value} /> : <p className="ws-muted">Nothing to show yet.</p>}
        </div>
      ) : (
        <textarea className="textarea textarea-bordered leading-normal" aria-label={label} rows={rows} maxLength={maxLength} autoFocus={autoFocus} value={value} onChange={(e) => onChange(e.target.value)} />
      )}
      <span className="ws-muted text-xs">Markdown works: **bold**, `code`, and ``` around several lines of code.</span>
    </div>
  );
}

const REASONS: Record<ReportReason, string> = {
  spam: "Spam or advertising",
  abuse: "Insults or hate",
  spoiler: "Gives a solution away where it shouldn't",
  "off-topic": "Has nothing to do with this",
  other: "Something else",
};

function ReportDialog({ target, onClose }: { target: Target; onClose: () => void }) {
  const [reason, setReason] = useState<ReportReason>("spam");
  const [text, setText] = useState("");
  const [isSent, setIsSent] = useState(false);
  const { run, isBusy, error } = useAction();
  if (isSent) {
    return (
      <Dialog title="Thank you" onClose={onClose}>
        <p role="status">A moderator will look at it.</p>
        <button className="btn btn-sm self-end" onClick={onClose}>
          Done
        </button>
      </Dialog>
    );
  }
  return (
    <Dialog title={`Report this ${target.type}`} onClose={onClose}>
      <fieldset className="flex flex-col gap-2">
        <legend className="sr-only">Reason</legend>
        {REPORT_REASONS.map((value) => (
          <label key={value} className="flex cursor-pointer items-center gap-3">
            <input type="radio" name="reason" className="radio radio-sm" checked={reason === value} onChange={() => setReason(value)} />
            {REASONS[value]}
          </label>
        ))}
      </fieldset>
      <label className="flex flex-col gap-1 text-sm">
        Anything the moderator should know?
        <textarea className="textarea textarea-bordered" rows={3} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <ErrorLine>{error}</ErrorLine>
      <div className="flex justify-end gap-2">
        <button className="btn btn-sm" onClick={onClose}>
          Cancel
        </button>
        <button className="btn btn-primary btn-sm" disabled={isBusy} onClick={async () => (await run(() => report(target, { reason, text }))) && setIsSent(true)}>
          Send the report
        </button>
      </div>
    </Dialog>
  );
}

type ActionsProps = { target: Target; isOwn: boolean; isHidden: boolean; onEdit: () => void; onDeleted?: () => void; children?: ReactNode };

/** What this user can do with a post or comment. */
export function Actions({ target, isOwn, isHidden, onEdit, onDeleted, children }: ActionsProps) {
  const user = useUser();
  const queryClient = useQueryClient();
  const { run, isBusy, error } = useAction();
  const [open, setOpen] = useState<"delete" | "report" | null>(null);
  if (!user) return children;
  const deleteIt = () =>
    run(async () => {
      await remove(target);
      setOpen(null);
      onDeleted?.();
      await forgetDiscussions(queryClient);
    });
  const hide = () =>
    run(async () => {
      await setHidden(target, !isHidden);
      await forgetDiscussions(queryClient);
    });
  return (
    <>
      {children}
      {isOwn ? (
        <>
          <button className="btn btn-ghost btn-xs" onClick={onEdit}>
            Edit
          </button>
          <button className="btn btn-ghost btn-xs" onClick={() => setOpen("delete")}>
            Delete
          </button>
        </>
      ) : (
        <button className="btn btn-ghost btn-xs" onClick={() => setOpen("report")}>
          Report
        </button>
      )}
      {!isOwn && user.permissions.includes("discussion:moderate") && (
        <button className="btn btn-ghost btn-xs" disabled={isBusy} onClick={hide}>
          {isHidden ? "Show to everyone" : "Hide"}
        </button>
      )}
      {open === null && <ErrorLine>{error}</ErrorLine>}
      {open === "report" && <ReportDialog target={target} onClose={() => setOpen(null)} />}
      {open === "delete" && (
        <Dialog title={`Delete this ${target.type}?`} onClose={() => setOpen(null)}>
          <p>{target.type === "post" ? "All its comments are deleted, too." : "Replies to it stay."} It can't be brought back.</p>
          <ErrorLine>{error}</ErrorLine>
          <div className="flex justify-end gap-2">
            <button className="btn btn-sm" onClick={() => setOpen(null)}>
              Keep it
            </button>
            <button className="btn btn-error btn-sm" disabled={isBusy} onClick={deleteIt}>
              Delete
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
