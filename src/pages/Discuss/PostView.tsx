import type { Post } from "codedex-shared/contracts";
import { Link, useNavigate } from "react-router";

import { useUser } from "../../api/session";
import Avatar from "../../components/Avatar";
import JobFacts from "../../components/JobFacts";
import ProjectFacts from "../../components/ProjectFacts";
import UserText from "../../components/UserText";
import { sectionOf } from "../../constants/Topics";
import { fullTime, languageName, timeAgo } from "../../utils/format";
import Comments from "./Comments";
import { Actions, Votes } from "./parts";
import problemName from "../../utils/problemName";

const linkOf = ({ kind, topic = "general" }: Post) => `/discuss?${kind === "general" ? `topic=${topic}` : `kind=${kind}`}`;

/** A post with its comments, on its own page or next to the editor. */
function PostView({ post, onDeleted }: { post: Post; onDeleted: () => void }) {
  const { id, title, body, problem, language, tags, job, project, authorId, authorName, isAnonymous, createdAt, editedAt, score, myVote, isHidden, commentCount } = post;
  const navigate = useNavigate();
  const isOwn = useUser()?.id === authorId;
  const target = { type: "post", id } as const;
  return (
    <>
      <article className="card-box mb-8">
        <h1 className="[overflow-wrap:anywhere]">{title}</h1>
        <div className="mb-3 mt-3 flex items-center gap-3">
          <Avatar name={isAnonymous ? "Anonymous" : authorName} />
          <p className="ws-muted text-sm">
            {isAnonymous ? (
              `Anonymous${isOwn ? " (you)" : ""}`
            ) : (
              <Link className="font-semibold text-base-content hover:underline" to={`/u/${authorName}`}>
                {authorName}
              </Link>
            )}{" "}
            ·{" "}
            <time dateTime={createdAt} title={fullTime(createdAt)}>
              {timeAgo(createdAt)}
            </time>
            {editedAt && " · edited"}
          </p>
        </div>
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <Link className="ws-chip" to={linkOf(post)}>
            {sectionOf(post)}
          </Link>
          {language && <span className="ws-chip">{languageName(language)}</span>}
          {problem && (
            <Link className="ws-chip" to={`/problems/${problem.slug ?? problem._id}`}>
              {problemName(problem)}
            </Link>
          )}
          {tags.map((tag) => (
            <Link key={tag} className="ws-chip" to={`/discuss?tag=${encodeURIComponent(tag)}`}>
              {tag}
            </Link>
          ))}
        </div>
        {isHidden && <p className="ws-warn mb-4">A moderator has hidden this post, so others can't see it.</p>}
        {job && <JobFacts job={job} />}
        {project && <ProjectFacts postId={id} project={project} />}
        <UserText markdown={body} />
        <div className="mt-5 flex flex-wrap items-center gap-1">
          <Votes target={target} score={score} myVote={myVote} isOwn={isOwn} />
          <Actions target={target} isOwn={isOwn} isHidden={isHidden} onEdit={() => navigate(`/discuss/${id}/edit`)} onDeleted={onDeleted} />
        </div>
      </article>
      {isAnonymous && isOwn && <p className="ws-warn mb-3 text-sm">Your comments show your name, also below this post.</p>}
      <Comments postId={id} count={commentCount} />
    </>
  );
}

export default PostView;
