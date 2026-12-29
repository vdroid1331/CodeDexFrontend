import type { PostKind, PostSummary } from "codedex-shared/contracts";
import { Link } from "react-router";

import { fullTime, languageName, plural, timeAgo } from "../utils/format";

// eslint-disable-next-line react-refresh/only-export-components
export const KIND_NAMES: Record<PostKind, string> = { general: "General", question: "Question", solution: "Solution" };

/** A list of posts. Below a problem, its name is left out. */
function PostRows({ posts, showProblem = true }: { posts: PostSummary[]; showProblem?: boolean }) {
  return (
    <ul className="row-list">
      {posts.map(({ id, kind, title, problem, language, authorName, createdAt, score, commentCount, isHidden }) => (
        <li key={id}>
          <Link className="row-link" to={`/discuss/${id}`}>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold [overflow-wrap:anywhere]">{title}</span>
              <span className="ws-muted block text-sm">
                {[isHidden && "Hidden by a moderator", KIND_NAMES[kind], language && languageName(language), showProblem && problem?.title, `by ${authorName}`].filter(Boolean).join(" · ")} ·{" "}
                <time dateTime={createdAt} title={fullTime(createdAt)}>
                  {timeAgo(createdAt)}
                </time>
              </span>
            </span>
            <span className="ws-muted flex-none text-right text-sm">
              {plural(score, "point")}
              <span className="block">{plural(commentCount, "comment")}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default PostRows;
