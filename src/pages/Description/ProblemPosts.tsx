import { useQuery } from "@tanstack/react-query";
import type { PostKind } from "codedex-shared/contracts";
import { useState } from "react";
import { Link } from "react-router";

import type { Problem } from "../../api";
import { postsQuery } from "../../api/discussions";
import { useUser } from "../../api/session";
import Pagination from "../../components/Pagination";
import PostRows from "../../components/PostRows";
import { Empty, Failure, Loading } from "../../components/States";

const KINDS: { value: PostKind; name: string; button: string; empty: string }[] = [
  { value: "solution", name: "Solutions", button: "Share a solution", empty: "Nobody has shared a solution yet." },
  { value: "question", name: "Questions", button: "Ask a question", empty: "Nobody has asked anything yet." },
];

/** Questions about one problem, and solutions of others. */
function ProblemPosts({ problem }: { problem: Problem }) {
  const user = useUser();
  const [kind, setKind] = useState<PostKind>("solution");
  const [page, setPage] = useState(1);
  const { data, error, refetch } = useQuery(postsQuery(user === null ? null : user?.id, { problemId: problem._id, kind, page, sort: kind === "solution" ? "top" : "active" }));
  const { button, empty } = KINDS.find(({ value }) => value === kind)!;
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {KINDS.map(({ value, name }) => (
          <button
            key={value}
            className="ws-case"
            aria-pressed={value === kind}
            onClick={() => {
              setKind(value);
              setPage(1);
            }}
          >
            {name}
          </button>
        ))}
        <Link className="ws-chip ml-auto" to={`/discuss/new?${new URLSearchParams({ problem: problem.slug ?? problem._id, kind })}`}>
          {button}
        </Link>
      </div>
      {!data ? (
        error ? (
          <Failure error={error} onRetry={refetch} />
        ) : (
          <Loading rows={3} />
        )
      ) : (
        <>
          {data.items.length > 0 ? <PostRows posts={data.items} showProblem={false} /> : <Empty text={data.pagination.total > 0 ? "There is nothing on this page." : empty} />}
          <Pagination page={page} totalPages={data.pagination.totalPages} onChange={setPage} />
        </>
      )}
    </>
  );
}

export default ProblemPosts;
