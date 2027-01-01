import { useQuery } from "@tanstack/react-query";
import { JOB_TOPICS, POST_KINDS, POST_SORTS, POST_TOPICS, type PostKind, type PostSort, type PostTopic } from "codedex-shared/contracts";
import { useState } from "react";
import { Link } from "react-router";

import { postCompaniesQuery, postsQuery } from "../../api/discussions";
import { useUser } from "../../api/session";
import Icon, { type IconName } from "../../components/Icon";
import Pagination from "../../components/Pagination";
import PostRows from "../../components/PostRows";
import { Empty, Failure, Loading } from "../../components/States";
import { TOPICS } from "../../constants/Topics";
import useFilters from "../../hooks/useFilters";
import useTitle from "../../hooks/useTitle";

const SORT_NAMES: Record<PostSort, string> = { active: "Last active", new: "Newest", top: "Most points" };

type Section = { name: string; icon: IconName; topic?: PostTopic; kind?: PostKind };
const SECTIONS: Section[] = [
  { name: "Everything", icon: "list" },
  ...(Object.entries(TOPICS) as [PostTopic, (typeof TOPICS)[PostTopic]][]).map(([topic, { name, icon }]) => ({ name, icon, topic })),
  { name: "Questions", icon: "question", kind: "question" },
  { name: "Solutions", icon: "code", kind: "solution" },
];

/** Posts about interviews, offers and careers, and about all problems. */
function DiscussPage() {
  useTitle("Discuss");
  const user = useUser();
  const { page, get, oneOf, set } = useFilters();
  const topic = oneOf("topic", POST_TOPICS);
  const kind = topic ? undefined : oneOf("kind", POST_KINDS);
  const sort = oneOf("sort", POST_SORTS) ?? "active";
  const [search, author, company, tag] = ["search", "author", "company", "tag"].map((name) => get(name).slice(0, 100));
  const { data, error, isPlaceholderData, refetch } = useQuery(postsQuery(user === null ? null : user?.id, { page, kind, topic, company, tag, sort, search, author }));
  const authorName = author === user?.id ? "you" : (data?.items[0]?.authorName ?? "one user");
  const chosen = [
    { name: "company", label: company },
    { name: "tag", label: tag },
    { name: "author", label: author && `By ${authorName}` },
  ].filter(({ label }) => label);

  return (
    <main className="page">
      <div className="mb-5 flex items-center justify-between gap-4">
        <h1>Discuss</h1>
        {/* A project is shown from its own page */}
        <Link className="btn btn-primary btn-sm" to={topic === "project" ? "/projects" : topic ? `/discuss/new?topic=${topic}` : "/discuss/new"}>
          {topic === "project" ? "Projects to build" : "New post"}
        </Link>
      </div>
      <div className="section-tabs mb-5" role="group" aria-label="What posts are about">
        {SECTIONS.map((section) => {
          const isShown = section.topic === topic && section.kind === kind;
          return (
            <button key={section.name} aria-pressed={isShown} onClick={() => set({ topic: section.topic ?? "", kind: section.kind ?? "", company: "" })}>
              <Icon name={section.icon} />
              {section.name}
            </button>
          );
        })}
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="min-w-0">
          <div className="mb-4 flex flex-wrap gap-2">
            <form
              className="flex-1"
              role="search"
              onSubmit={(event) => {
                event.preventDefault();
                set({ search: String(new FormData(event.currentTarget).get("search")).trim() });
              }}
            >
              <input key={search} name="search" type="search" className="input input-bordered input-sm w-full min-w-40" placeholder="Search titles and companies, then Enter" aria-label="Search titles and companies" defaultValue={search} maxLength={100} />
            </form>
            <select className="select select-bordered select-sm" aria-label="Order" value={sort} onChange={(e) => set({ sort: e.target.value === "active" ? "" : e.target.value })}>
              {POST_SORTS.map((value) => (
                <option key={value} value={value}>
                  {SORT_NAMES[value]}
                </option>
              ))}
            </select>
            {user && !author && (
              <button className="btn btn-sm" onClick={() => set({ author: user.id })}>
                Yours
              </button>
            )}
          </div>
          {chosen.length > 0 && (
            <div className="mb-4 flex flex-wrap gap-2">
              {chosen.map(({ name, label }) => (
                <button key={name} className="btn btn-sm" title="Remove this filter" onClick={() => set({ [name]: "" })}>
                  {label} <span aria-hidden="true">×</span>
                </button>
              ))}
            </div>
          )}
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
        </div>
        <aside className="flex flex-col gap-4">
          <Companies key={topic} topic={topic && JOB_TOPICS.includes(topic) ? topic : undefined} chosen={company} onChoose={(company) => set({ company, ...(topic && !JOB_TOPICS.includes(topic) && { topic: "" }), kind: "" })} />
          <section className="card-box" aria-label="Share something">
            <h2>Share your experience</h2>
            <p className="ws-muted mb-3 mt-1 text-sm">Others prepare with what you write. You can post without your name.</p>
            <div className="flex flex-col gap-2">
              {JOB_TOPICS.map((topic) => (
                <Link key={topic} className="btn btn-sm justify-start" to={`/discuss/new?topic=${topic}`}>
                  <Icon name={TOPICS[topic].icon} />
                  {topic === "interview" ? "An interview" : "An offer"}
                </Link>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </main>
  );
}

const COMPANIES = 12;

/** That interviews and offers are about. Without any, nothing. */
function Companies({ topic, chosen, onChoose }: { topic?: PostTopic; chosen: string; onChoose: (company: string) => void }) {
  const [page, setPage] = useState(1);
  const { data } = useQuery(postCompaniesQuery(topic, page, COMPANIES));
  if (!data || data.pagination.total === 0) return null;
  const { totalPages } = data.pagination;
  return (
    <section className="card-box" aria-label="Companies">
      <h2 className="mb-3">Companies</h2>
      <ul className="flex flex-wrap gap-2">
        {data.items.map(({ name, count }) => (
          <li key={name}>
            <button className="ws-chip" aria-pressed={name.toLowerCase() === chosen.toLowerCase()} onClick={() => onChoose(name)}>
              {name} <b>{count}</b>
            </button>
          </li>
        ))}
      </ul>
      {totalPages > 1 && (
        <div className="mt-3 flex items-center justify-between text-sm">
          <button className="btn btn-xs" disabled={page === 1} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          <span className="ws-muted">
            {page} of {totalPages}
          </span>
          <button className="btn btn-xs" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
            Next
          </button>
        </div>
      )}
    </section>
  );
}

export default DiscussPage;
