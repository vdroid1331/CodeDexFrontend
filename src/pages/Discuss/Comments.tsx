import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type Comment as CommentData, type CommentSort, MAX_COMMENT_LENGTH } from "codedex-shared/contracts";
import { useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router";

import { commentsQuery, createComment, forgetDiscussions, repliesQuery, saveComment } from "../../api/discussions";
import { useUser } from "../../api/session";
import Avatar from "../../components/Avatar";
import Pagination from "../../components/Pagination";
import { Empty, Failure, Loading } from "../../components/States";
import UserText from "../../components/UserText";
import useAction from "../../hooks/useAction";
import { fullTime, plural, timeAgo } from "../../utils/format";
import { loginPath } from "../../utils/nextPath";
import { Actions, ErrorLine, TextEditor, Votes } from "./parts";

type WriteProps = { label: string; button: string; initial?: string; onSend: (body: string) => Promise<unknown>; onCancel?: () => void };

function Write({ label, button, initial = "", onSend, onCancel }: WriteProps) {
  const [body, setBody] = useState(initial);
  const { run, isBusy, error } = useAction();
  const queryClient = useQueryClient();
  const send = async () => {
    const isSent = await run(async () => {
      await onSend(body);
      await forgetDiscussions(queryClient);
    });
    if (!isSent) return;
    setBody("");
    onCancel?.();
  };
  return (
    <div className="flex flex-col gap-2">
      <TextEditor label={label} value={body} onChange={setBody} maxLength={MAX_COMMENT_LENGTH} rows={3} autoFocus={onCancel !== undefined} />
      <ErrorLine>{error}</ErrorLine>
      <div className="flex gap-2">
        <button className="btn btn-primary btn-sm" disabled={isBusy || !body.trim()} onClick={send}>
          {button}
        </button>
        {onCancel && (
          <button className="btn btn-sm" onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}

function Comment({ comment, onReply }: { comment: CommentData; onReply?: () => void }) {
  const { id, postId, parentId, authorId, authorName, body, score, myVote, createdAt, editedAt, isHidden, isDeleted, replyCount } = comment;
  const user = useUser();
  const [open, setOpen] = useState<"edit" | "reply" | null>(null);
  const [showsReplies, setShowsReplies] = useState(false);
  const isOwn = user?.id === authorId;
  const target = { type: "comment", id } as const;
  // Without a text, this user can't see it
  const isGone = isDeleted || (isHidden && !body);

  return (
    <article className="py-4" aria-label={isDeleted ? "Deleted comment" : `Comment by ${authorName}`}>
      {isGone ? (
        <p className="ws-muted italic">{isDeleted ? "This comment was deleted." : "A moderator has hidden this comment."}</p>
      ) : (
        <>
          <p className="ws-muted mb-2 flex flex-wrap items-center gap-x-1.5 text-sm">
            <Avatar name={authorName} />
            <Link className="font-semibold text-base-content hover:underline" to={`/u/${authorName}`}>
              {authorName}
            </Link>{" "}
            ·{" "}
            <time dateTime={createdAt} title={fullTime(createdAt)}>
              {timeAgo(createdAt)}
            </time>
            {editedAt && " · edited"}
            {isHidden && <span className="ws-warn"> · Hidden by a moderator</span>}
          </p>
          {open === "edit" ? (
            <Write label="Your comment" button="Save" initial={body} onSend={(text) => saveComment(id, text)} onCancel={() => setOpen(null)} />
          ) : (
            <UserText markdown={body} />
          )}
          <div className="mt-2 flex flex-wrap items-center gap-1">
            {!isHidden && <Votes target={target} score={score} myVote={myVote} isOwn={isOwn} />}
            <Actions target={target} isOwn={isOwn} isHidden={isHidden} onEdit={() => setOpen("edit")}>
              {user && !isHidden && (
                <button className="btn btn-ghost btn-xs" onClick={onReply ?? (() => setOpen("reply"))}>
                  Reply
                </button>
              )}
            </Actions>
          </div>
        </>
      )}
      {!parentId && replyCount > 0 && (
        <button className="btn btn-ghost btn-xs mt-1" aria-expanded={showsReplies} onClick={() => setShowsReplies(!showsReplies)}>
          {showsReplies ? "Hide the replies" : `Show ${plural(replyCount, "reply", "replies")}`}
        </button>
      )}
      {(showsReplies || open === "reply") && (
        <div className="ml-3 mt-2 border-l-2 border-base-300 pl-4">
          {showsReplies && <Replies commentId={id} onReply={() => setOpen("reply")} />}
          {open === "reply" && (
            <Write
              label={`Reply to ${authorName || "this"}`}
              button="Reply"
              onSend={(text) => createComment(postId, { body: text, parentId: id }).then(() => setShowsReplies(true))}
              onCancel={() => setOpen(null)}
            />
          )}
        </div>
      )}
    </article>
  );
}

function Replies({ commentId, onReply }: { commentId: string; onReply: () => void }) {
  const user = useUser();
  const [page, setPage] = useState(1);
  const { data, error, refetch } = useQuery(repliesQuery(user === null ? null : user?.id, commentId, page));
  if (!data) return error ? <Failure error={error} onRetry={refetch} /> : <Loading rows={2} />;
  return (
    <>
      {data.items.map((reply) => (
        <Comment key={reply.id} comment={reply} onReply={onReply} />
      ))}
      <Pagination page={page} totalPages={data.pagination.totalPages} onChange={setPage} />
    </>
  );
}

const SORTS: { value: CommentSort; name: string }[] = [
  { value: "top", name: "Best" },
  { value: "new", name: "Newest" },
];

/** Everything below a post. */
function Comments({ postId, count }: { postId: string; count: number }) {
  const user = useUser();
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  // Notifications ask for the new ones
  const [sort, setSort] = useState<CommentSort>(searchParams.get("sort") === "new" ? "new" : "top");
  const [page, setPage] = useState(1);
  const { data, error, isPlaceholderData, refetch } = useQuery(commentsQuery(user === null ? null : user?.id, postId, sort, page));
  const show = (sort: CommentSort) => {
    setSort(sort);
    setPage(1);
  };
  return (
    <section aria-label="Comments">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="!text-[17px] font-bold">{plural(count, "comment")}</h2>
        <div className="join" role="group" aria-label="Order">
          {SORTS.map(({ value, name }) => (
            <button key={value} className={`btn join-item btn-xs ${value === sort ? "btn-active" : ""}`} aria-pressed={value === sort} onClick={() => show(value)}>
              {name}
            </button>
          ))}
        </div>
      </div>
      {user ? (
        // The newest first, so that they see their own
        <Write label="Write a comment" button="Comment" onSend={(body) => createComment(postId, { body }).then(() => show("new"))} />
      ) : (
        user === null && (
          <p className="ws-muted">
            <Link className="link" to={loginPath(pathname)}>
              Log in
            </Link>{" "}
            to write a comment.
          </p>
        )
      )}
      {!data ? (
        error ? (
          <Failure error={error} onRetry={refetch} />
        ) : (
          <Loading rows={3} />
        )
      ) : (
        <div className={`mt-4 ${isPlaceholderData ? "opacity-50" : ""}`} aria-busy={isPlaceholderData}>
          {data.items.length === 0 && <Empty text={data.pagination.total > 0 ? "There is nothing on this page." : "Nobody has written a comment yet."} />}
          <div className="divide-y divide-base-300">
            {data.items.map((comment) => (
              <Comment key={comment.id} comment={comment} />
            ))}
          </div>
          <Pagination page={page} totalPages={data.pagination.totalPages} onChange={setPage} />
        </div>
      )}
    </section>
  );
}

export default Comments;
