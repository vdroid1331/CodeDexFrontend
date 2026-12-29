import { useQuery } from "@tanstack/react-query";
import type { Post } from "codedex-shared/contracts";
import { Link, useNavigate, useParams } from "react-router";

import { postQuery } from "../../api/discussions";
import { useUser } from "../../api/session";
import Icon from "../../components/Icon";
import { KIND_NAMES } from "../../components/PostRows";
import { Failure, Loading } from "../../components/States";
import UserText from "../../components/UserText";
import useTitle from "../../hooks/useTitle";
import { fullTime, languageName, timeAgo } from "../../utils/format";
import Comments from "./Comments";
import { Actions, Votes } from "./parts";

function PostView({ post }: { post: Post }) {
  const { id, kind, title, body, problem, language, authorId, authorName, createdAt, editedAt, score, myVote, isHidden, commentCount } = post;
  const navigate = useNavigate();
  const isOwn = useUser()?.id === authorId;
  const target = { type: "post", id } as const;
  return (
    <>
      <article className="card-box mb-8">
        <h1 className="[overflow-wrap:anywhere]">{title}</h1>
        <div className="ws-muted mb-5 mt-2 flex flex-wrap items-center gap-2 text-sm">
          <span className="ws-chip">{KIND_NAMES[kind]}</span>
          {language && <span className="ws-chip">{languageName(language)}</span>}
          {problem && (
            <Link className="ws-chip" to={`/problems/${problem.slug ?? problem._id}`}>
              {problem.title}
            </Link>
          )}
          <span>
            by{" "}
            <Link className="hover:underline" to={`/u/${authorName}`}>
              {authorName}
            </Link>{" "}
            ·{" "}
            <time dateTime={createdAt} title={fullTime(createdAt)}>
              {timeAgo(createdAt)}
            </time>
            {editedAt && " · edited"}
          </span>
        </div>
        {isHidden && <p className="ws-warn mb-4">A moderator has hidden this post, so others can't see it.</p>}
        <UserText markdown={body} />
        <div className="mt-5 flex flex-wrap items-center gap-1">
          <Votes target={target} score={score} myVote={myVote} isOwn={isOwn} />
          <Actions target={target} isOwn={isOwn} isHidden={isHidden} onEdit={() => navigate(`/discuss/${id}/edit`)} onDeleted={() => navigate("/discuss")} />
        </div>
      </article>
      <Comments postId={id} count={commentCount} />
    </>
  );
}

function PostPage() {
  const { id = "" } = useParams();
  const user = useUser();
  const { data, error, refetch } = useQuery(postQuery(user === null ? null : user?.id, id));
  useTitle(data?.title ?? "Discussion");
  return (
    <main className="page">
      <Link className="ws-muted mb-4 inline-flex items-center gap-1 text-sm hover:underline" to="/discuss">
        <Icon name="back" />
        All discussions
      </Link>
      {data ? <PostView key={id} post={data} /> : error ? <Failure error={error} onRetry={refetch} /> : <Loading rows={6} />}
    </main>
  );
}

export default PostPage;
