import type { PostSummary } from "codedex-shared/contracts";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { sectionOf } from "../constants/Topics";
import { fullTime, languageName, timeAgo } from "../utils/format";
import Avatar from "./Avatar";
import Icon from "./Icon";
import { JobLine } from "./JobFacts";
import problemName from "../utils/problemName";

type PostRowsProps = {
  posts: PostSummary[];
  /** Below a problem, its name and the kind are left out */
  isBelowProblem?: boolean;
  /** Without it, a post opens on its own page */
  onOpen?: (id: string) => void;
};

/** A list of posts, with how each begins. */
function PostRows({ posts, isBelowProblem, onOpen }: PostRowsProps) {
  const row = (id: string, content: ReactNode) =>
    onOpen ? (
      <button className="post-row w-full text-left" onClick={() => onOpen(id)}>
        {content}
      </button>
    ) : (
      <Link className="post-row" to={`/discuss/${id}`}>
        {content}
      </Link>
    );
  return (
    <ul className="row-list">
      {posts.map((post) => {
        const { id, title, problem, language, tags, job, project, excerpt, authorName, createdAt, score, commentCount, isHidden } = post;
        const chips = [!isBelowProblem && sectionOf(post), language && languageName(language), !isBelowProblem && problem && problemName(problem), project?.title, ...tags].filter((chip) => typeof chip === "string");
        return (
          <li key={id}>
            {row(
              id,
              <>
                <Avatar name={authorName} />
                <span className="min-w-0 flex-1">
                  <span className="ws-muted block text-xs">
                    {isHidden && <span className="ws-warn">Hidden by a moderator · </span>}
                    {authorName} ·{" "}
                    <time dateTime={createdAt} title={fullTime(createdAt)}>
                      {timeAgo(createdAt)}
                    </time>
                  </span>
                  <span className="mt-0.5 block font-semibold [overflow-wrap:anywhere]">{title}</span>
                  {job && <JobLine job={job} />}
                  {excerpt && <span className="post-excerpt">{excerpt}</span>}
                  <span className="mt-2 flex flex-wrap items-center gap-1.5">
                    {chips.map((chip) => (
                      <span key={chip} className="ws-chip">
                        {chip}
                      </span>
                    ))}
                    <span className="ws-muted ml-auto flex items-center gap-4 text-sm">
                      <span className="inline-flex items-center gap-1" title="Points">
                        <Icon name="up" />
                        {score}
                        <span className="sr-only"> points</span>
                      </span>
                      <span className="inline-flex items-center gap-1" title="Comments">
                        <Icon name="comment" />
                        {commentCount}
                        <span className="sr-only"> comments</span>
                      </span>
                    </span>
                  </span>
                </span>
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default PostRows;
