import { useQuery } from "@tanstack/react-query";
import { ARTICLE_TOPICS } from "codedex-shared/contracts";
import { useState } from "react";
import { Link } from "react-router";

import { articlesQuery, projectsQuery, roadmapsQuery } from "../../api/learn";
import { useUser } from "../../api/session";
import Pagination from "../../components/Pagination";
import { Empty, Failure, Loading } from "../../components/States";
import useFilters from "../../hooks/useFilters";
import useTitle from "../../hooks/useTitle";
import { plural } from "../../utils/format";
import { ArticleRows, Progress, ProjectCards } from "./parts";

function LearnPage() {
  useTitle("Learn");
  return (
    <main className="page flex flex-col gap-9">
      <div>
        <h1>Learn</h1>
        <p className="ws-muted mt-2">Roadmaps say what comes next. Articles explain it, and projects put it to use.</p>
      </div>
      <Roadmaps />
      <Projects />
      <Articles />
    </main>
  );
}

function Roadmaps() {
  const user = useUser();
  const [page, setPage] = useState(1);
  const { data, error, refetch } = useQuery(roadmapsQuery(user === null ? null : user?.id, page));
  return (
    <section aria-label="Roadmaps">
      <h2 className="mb-3">Roadmaps</h2>
      {error ? (
        <Failure error={error} onRetry={refetch} />
      ) : !data ? (
        <Loading rows={3} />
      ) : (
        <>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.roadmaps.map(({ slug, title, summary, duration, steps, done }) => (
              <li key={slug} className="min-w-0">
                <Link className="learn-card" to={`/roadmaps/${slug}`}>
                  <b className="text-base leading-snug">{title}</b>
                  <span className="ws-muted line-clamp-3 text-sm">{summary}</span>
                  <span className="ws-muted mt-auto pt-2 text-xs">
                    {[duration, done ? `${done} of ${plural(steps, "step")} done` : plural(steps, "step")].join(" · ")}
                  </span>
                  {done !== undefined && done > 0 && <Progress done={done} total={steps} />}
                </Link>
              </li>
            ))}
          </ul>
          <Pagination page={page} totalPages={data.pagination.totalPages} onChange={setPage} />
        </>
      )}
    </section>
  );
}

/** The first few. All of them have a page of their own. */
function Projects() {
  const user = useUser();
  const { data, error, refetch } = useQuery(projectsQuery(user === null ? null : user?.id, { page: 1, limit: 6 }));
  return (
    <section aria-label="Projects">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2>Projects</h2>
        <Link className="link text-sm" to="/projects">
          {data ? `All ${data.pagination.total} projects` : "All projects"}
        </Link>
      </div>
      {data ? <ProjectCards projects={data.projects} /> : error ? <Failure error={error} onRetry={refetch} /> : <Loading rows={3} />}
    </section>
  );
}

function Articles() {
  const user = useUser();
  const { page, get, oneOf, set } = useFilters();
  const topic = oneOf("topic", ARTICLE_TOPICS);
  const search = get("search").slice(0, 100);
  const { data, error, isPlaceholderData, refetch } = useQuery(articlesQuery(user === null ? null : user?.id, { page, topic, search }));
  return (
    <section aria-label="Articles">
      <h2 className="mb-3">Articles</h2>
      <form
        role="search"
        onSubmit={(event) => {
          event.preventDefault();
          set({ search: String(new FormData(event.currentTarget).get("search")).trim() });
        }}
      >
        <input key={search} name="search" type="search" className="input input-bordered input-sm w-full" placeholder="Search articles, then Enter" aria-label="Search articles" defaultValue={search} maxLength={100} />
      </form>
      <div className="my-3 flex flex-wrap gap-2" role="group" aria-label="Topic">
        {ARTICLE_TOPICS.map((name) => (
          <button key={name} className="ws-chip" aria-pressed={name === topic} onClick={() => set({ topic: name === topic ? "" : name })}>
            {name}
          </button>
        ))}
      </div>
      {error ? (
        <Failure error={error} onRetry={refetch} />
      ) : !data ? (
        <Loading />
      ) : (
        <div className={isPlaceholderData ? "opacity-50" : ""} aria-busy={isPlaceholderData}>
          {data.articles.length > 0 ? <ArticleRows articles={data.articles} withSummary /> : <Empty text={data.pagination.total > 0 ? "There is nothing on this page." : "No article matches."} />}
          <Pagination page={page} totalPages={data.pagination.totalPages} />
        </div>
      )}
    </section>
  );
}

export default LearnPage;
