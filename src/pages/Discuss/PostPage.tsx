import { useQuery } from "@tanstack/react-query";
import type { Post } from "codedex-shared/contracts";
import { Link, useNavigate, useParams } from "react-router";

import { postQuery } from "../../api/discussions";
import { useUser } from "../../api/session";
import Icon from "../../components/Icon";
import { Failure, Loading } from "../../components/States";
import useTitle from "../../hooks/useTitle";
import Comments from "./Comments";
import PostView from "./PostView";
import problemName from "../../utils/problemName";

/** The comments right below a problem. Notifications and reports lead here. */
function Thread({ thread: { id, title, problem, commentCount } }: { thread: Post }) {
  return (
    <>
      <h1 className="mb-1">{problem ? problemName(problem) : title}</h1>
      <p className="ws-muted mb-6">
        What others say about{" "}
        {problem ? (
          <Link className="link" to={`/problems/${problem.slug ?? problem._id}`}>
            this problem
          </Link>
        ) : (
          "this problem"
        )}
      </p>
      <Comments postId={id} count={commentCount} />
    </>
  );
}

function PostPage() {
  const { id = "" } = useParams();
  const user = useUser();
  const navigate = useNavigate();
  const { data, error, refetch } = useQuery(postQuery(user === null ? null : user?.id, id));
  useTitle(data?.title ?? "Discussion");
  return (
    <main className="page page-text">
      <Link className="ws-muted mb-4 inline-flex items-center gap-1 text-sm hover:underline" to="/discuss">
        <Icon name="back" />
        All discussions
      </Link>
      {!data ? (
        error ? (
          <Failure error={error} onRetry={refetch} />
        ) : (
          <Loading rows={6} />
        )
      ) : data.kind === "thread" ? (
        <Thread key={id} thread={data} />
      ) : (
        <PostView key={id} post={data} onDeleted={() => navigate("/discuss")} />
      )}
    </main>
  );
}

export default PostPage;
