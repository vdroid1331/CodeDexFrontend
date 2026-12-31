import { useQuery } from "@tanstack/react-query";
import { type Language, POST_SORTS, type PostSort } from "codedex-shared/contracts";
import { useState } from "react";
import { Link } from "react-router";

import type { Problem } from "../../api";
import { postQuery, postsQuery, threadQuery } from "../../api/discussions";
import { useUser } from "../../api/session";
import Icon from "../../components/Icon";
import Pagination from "../../components/Pagination";
import PostRows from "../../components/PostRows";
import { Empty, Failure, Loading } from "../../components/States";
import Languages from "../../constants/Languages";
import Comments from "../Discuss/Comments";
import PostView from "../Discuss/PostView";

const SORT_NAMES: Record<PostSort, string> = { top: "Most points", new: "Newest", active: "Last active" };

const newPostPath = ({ slug, _id }: Problem, kind: "question" | "solution") => `/discuss/new?${new URLSearchParams({ problem: slug ?? _id, kind })}`;

/** One post in the place of the list, so that the editor stays. */
function OpenPost({ id, onClose }: { id: string; onClose: () => void }) {
  const user = useUser();
  const { data, error, refetch } = useQuery(postQuery(user === null ? null : user?.id, id));
  return (
    <div className="post-in-panel">
      <button className="ws-muted mb-4 inline-flex items-center gap-1 text-sm hover:underline" onClick={onClose}>
        <Icon name="back" />
        Back to the list
      </button>
      {data ? <PostView post={data} onDeleted={onClose} /> : error ? <Failure error={error} onRetry={refetch} /> : <Loading rows={6} />}
    </div>
  );
}

/** What others did, by language, tag and title. */
export function Solutions({ problem }: { problem: Problem }) {
  const user = useUser();
  const [filters, setFilters] = useState<{ language?: Language; tag: string; search: string; sort: PostSort }>({ tag: "", search: "", sort: "top" });
  const [page, setPage] = useState(1);
  const [opened, setOpened] = useState<string | null>(null);
  const { data, error, isPlaceholderData, refetch } = useQuery(postsQuery(user === null ? null : user?.id, { problemId: problem._id, kind: "solution", page, ...filters }));
  const change = (changes: Partial<typeof filters>) => {
    setFilters({ ...filters, ...changes });
    setPage(1);
  };
  const { language, tag, search, sort } = filters;
  const languages = Languages.filter(({ value }) => problem.codeStubs.some((stub) => stub.language === value));
  const tags = [...new Set(data?.items.flatMap(({ tags }) => tags))].filter((name) => name !== tag).slice(0, 10);

  if (opened) return <OpenPost id={opened} onClose={() => setOpened(null)} />;
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <form
          className="min-w-40 flex-1"
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            change({ search: String(new FormData(event.currentTarget).get("search")).trim() });
          }}
        >
          <input name="search" type="search" className="input input-bordered input-sm w-full" placeholder="Search, then Enter" aria-label="Search solutions by title" maxLength={100} />
        </form>
        <select className="select select-bordered select-sm" aria-label="Order" value={sort} onChange={(e) => change({ sort: POST_SORTS.find((value) => value === e.target.value) })}>
          {(Object.keys(SORT_NAMES) as PostSort[]).map((value) => (
            <option key={value} value={value}>
              {SORT_NAMES[value]}
            </option>
          ))}
        </select>
        <Link className="btn btn-primary btn-sm" to={newPostPath(problem, "solution")}>
          Share a solution
        </Link>
      </div>
      <div className="mb-3 flex flex-wrap gap-2" role="group" aria-label="Language of the solution">
        {[{ value: undefined, languageName: "All" }, ...languages].map(({ value, languageName }) => (
          <button key={languageName} className="ws-chip" aria-pressed={value === language} onClick={() => change({ language: value })}>
            {languageName}
          </button>
        ))}
      </div>
      {(tag || tags.length > 0) && (
        <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Tags">
          {tag && (
            <button className="ws-chip" aria-pressed="true" title="Remove this filter" onClick={() => change({ tag: "" })}>
              {tag} <span aria-hidden="true">×</span>
            </button>
          )}
          {tags.map((name) => (
            <button key={name} className="ws-chip" onClick={() => change({ tag: name })}>
              {name}
            </button>
          ))}
        </div>
      )}
      {!data ? (
        error ? (
          <Failure error={error} onRetry={refetch} />
        ) : (
          <Loading rows={3} />
        )
      ) : (
        <div className={isPlaceholderData ? "opacity-50" : ""} aria-busy={isPlaceholderData}>
          {data.items.length > 0 ? (
            <PostRows posts={data.items} isBelowProblem onOpen={setOpened} />
          ) : (
            <Empty text={data.pagination.total > 0 ? "There is nothing on this page." : language || tag || search ? "No solution matches these filters." : "Nobody has shared a solution yet."} />
          )}
          <Pagination page={page} totalPages={data.pagination.totalPages} onChange={setPage} />
        </div>
      )}
    </>
  );
}

function Questions({ problem, onOpen }: { problem: Problem; onOpen: (id: string) => void }) {
  const user = useUser();
  const [page, setPage] = useState(1);
  const { data, error, refetch } = useQuery(postsQuery(user === null ? null : user?.id, { problemId: problem._id, kind: "question", page }));
  if (!data) return error ? <Failure error={error} onRetry={refetch} /> : <Loading rows={3} />;
  return (
    <>
      {data.items.length > 0 ? <PostRows posts={data.items} isBelowProblem onOpen={onOpen} /> : <Empty text={data.pagination.total > 0 ? "There is nothing on this page." : "Nobody has asked anything yet."} />}
      <Pagination page={page} totalPages={data.pagination.totalPages} onChange={setPage} />
    </>
  );
}

function Thread({ problemId }: { problemId: string }) {
  const user = useUser();
  const { data, error, refetch } = useQuery(threadQuery(user === null ? null : user?.id, problemId));
  if (!data) return error ? <Failure error={error} onRetry={refetch} /> : <Loading rows={3} />;
  return <Comments postId={data.id} count={data.commentCount} />;
}

/** Comments about the problem, and longer questions with a page of their own. */
export function ProblemDiscussion({ problem }: { problem: Problem }) {
  const [showsQuestions, setShowsQuestions] = useState(false);
  const [opened, setOpened] = useState<string | null>(null);
  if (opened) return <OpenPost id={opened} onClose={() => setOpened(null)} />;
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button className="ws-case" aria-pressed={!showsQuestions} onClick={() => setShowsQuestions(false)}>
          Comments
        </button>
        <button className="ws-case" aria-pressed={showsQuestions} onClick={() => setShowsQuestions(true)}>
          Questions
        </button>
        {showsQuestions && (
          <Link className="btn btn-sm ml-auto" to={newPostPath(problem, "question")}>
            Ask a question
          </Link>
        )}
      </div>
      {showsQuestions ? (
        <Questions problem={problem} onOpen={setOpened} />
      ) : (
        <>
          <p className="ws-muted mb-4 text-sm">{problem.question ? "Hints and tips are welcome. Please don't write the answer." : "Hints and tips are welcome. Whole solutions belong in the Solutions tab."}</p>
          <Thread problemId={problem._id} />
        </>
      )}
    </>
  );
}

/** Leads from the statement to the tab. */
export function DiscussionLink({ problemId, onOpen }: { problemId: string; onOpen: () => void }) {
  const user = useUser();
  const { data } = useQuery(threadQuery(user === null ? null : user?.id, problemId));
  return (
    <button className="mt-6 flex items-center gap-2 font-semibold hover:underline" onClick={onOpen}>
      <Icon name="comment" />
      Discussion{data ? ` (${data.commentCount.toLocaleString("en")})` : ""}
    </button>
  );
}
