import { useQuery } from "@tanstack/react-query";
import { POST_KINDS, POST_SORTS, type PostSort } from "codedex-shared/contracts";
import { Link } from "react-router";

import { postsQuery } from "../../api/discussions";
import { useUser } from "../../api/session";
import Pagination from "../../components/Pagination";
import PostRows, { KIND_NAMES } from "../../components/PostRows";
import { Empty, Failure, Loading } from "../../components/States";
import useFilters from "../../hooks/useFilters";
import useTitle from "../../hooks/useTitle";

const SORT_NAMES: Record<PostSort, string> = { active: "Last active", new: "Newest", top: "Most points" };

/** Posts about all problems and in general. */
function DiscussPage() {
  useTitle("Discuss");
  const user = useUser();
  const { page, get, oneOf, set } = useFilters();
  const kind = oneOf("kind", POST_KINDS);
  const sort = oneOf("sort", POST_SORTS) ?? "active";
  const search = get("search").slice(0, 100);
  const author = get("author").slice(0, 100);
  const { data, error, isPlaceholderData, refetch } = useQuery(postsQuery(user === null ? null : user?.id, { page, kind, sort, search, author }));
  const authorName = author === user?.id ? "you" : (data?.items[0]?.authorName ?? "one user");

  return (
    <main className="page">
      <div className="mb-5 flex items-center justify-between gap-4">
        <h1>Discuss</h1>
        <Link className="btn btn-primary btn-sm" to="/discuss/new">
          New post
        </Link>
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="join" role="group" aria-label="Kind of post">
          {[undefined, ...POST_KINDS].map((value) => (
            <button key={value ?? ""} className={`btn join-item btn-sm max-sm:px-2 ${value === kind ? "btn-active" : ""}`} aria-pressed={value === kind} onClick={() => set({ kind: value ?? "" })}>
              {value ? KIND_NAMES[value] : "All"}
            </button>
          ))}
        </div>
        <select className="select select-bordered select-sm" aria-label="Order" value={sort} onChange={(e) => set({ sort: e.target.value === "active" ? "" : e.target.value })}>
          {POST_SORTS.map((value) => (
            <option key={value} value={value}>
              {SORT_NAMES[value]}
            </option>
          ))}
        </select>
        {author ? (
          <button className="btn btn-sm" title="Remove this filter" onClick={() => set({ author: "" })}>
            By {authorName} <span aria-hidden="true">×</span>
          </button>
        ) : (
          user && (
            <button className="btn btn-sm" onClick={() => set({ author: user.id })}>
              Yours
            </button>
          )
        )}
        <form
          className="flex-1"
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            set({ search: String(new FormData(event.currentTarget).get("search")).trim() });
          }}
        >
          <input key={search} name="search" type="search" className="input input-bordered input-sm w-full min-w-40" placeholder="Search by title, then Enter" aria-label="Search by title" defaultValue={search} maxLength={100} />
        </form>
      </div>
      {!data ? (
        error ? (
          <Failure error={error} onRetry={refetch} />
        ) : (
          <Loading />
        )
      ) : (
        <div className={isPlaceholderData ? "opacity-50" : ""} aria-busy={isPlaceholderData}>
          {data.items.length > 0 ? <PostRows posts={data.items} /> : <Empty text={data.pagination.total > 0 ? "There is nothing on this page." : "No posts found."} />}
          <Pagination page={page} totalPages={data.pagination.totalPages} />
        </div>
      )}
    </main>
  );
}

export default DiscussPage;
