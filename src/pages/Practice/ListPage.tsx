import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { ProblemListDetails } from "codedex-shared/contracts";
import { useEffect } from "react";
import { Link, useLocation, useParams } from "react-router";

import { setListCurated, setListHidden } from "../../api/practice";
import { forgetLists, listQuery } from "../../api/queries";
import { useUser } from "../../api/session";
import Icon from "../../components/Icon";
import Pagination from "../../components/Pagination";
import ProblemRows from "../../components/ProblemRows";
import { Empty, Failure, Loading } from "../../components/States";
import useAction from "../../hooks/useAction";
import useFilters from "../../hooks/useFilters";
import useTitle from "../../hooks/useTitle";
import { plural } from "../../utils/format";

const PAGE_SIZE = 20;

/** Problems next to each other with the same section belong together. */
function toSections(problems: ProblemListDetails["problems"]) {
  const sections: { name?: string; problems: ProblemListDetails["problems"] }[] = [];
  for (const problem of problems) {
    const last = sections[sections.length - 1];
    if (last && last.name === problem.section) last.problems.push(problem);
    else sections.push({ name: problem.section, problems: [problem] });
  }
  return sections;
}

/** Where to find each section, and how much of it is solved. */
function Sections({ sections }: { sections: ProblemListDetails["sections"] }) {
  return (
    <nav className="mb-8" aria-label="Sections">
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {sections.map(({ name = "Others", start, count, solved }) => (
          <li key={start}>
            <Link className="flex h-full items-center gap-3 rounded-lg border border-base-300 bg-base-200 px-3 py-2 text-sm hover:border-base-content/30" to={`?page=${Math.floor(start / PAGE_SIZE) + 1}#section-${start}`}>
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{name}</span>
              <span className={solved === count ? "ws-good flex-none" : "ws-muted flex-none"}>{solved === undefined ? count : `${solved} / ${count}`}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

const toTitle = (slug: string) => slug.replace(/-/g, " ").replace(/\b(ii|iii|iv|bst|lru|lfu)\b/g, (word) => word.toUpperCase()).replace(/^./, (first) => first.toUpperCase());

/** Plans should show what they lack, instead of looking complete. */
function Missing({ missing }: { missing: NonNullable<ProblemListDetails["missing"]> }) {
  return (
    <details className="card-box mt-8">
      <summary className="cursor-pointer font-semibold">{plural(missing.length, "problem")} of this plan {missing.length === 1 ? "isn't" : "aren't"} on CodeDex yet</summary>
      <p className="ws-muted my-3 text-sm">You can solve them on LeetCode. A few need its premium.</p>
      <ul className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        {missing.map(({ slug, section }) => (
          <li key={slug}>
            <a className="link" href={`https://leetcode.com/problems/${slug}/`} target="_blank" rel="noreferrer">
              {toTitle(slug)}
            </a>
            {section && <span className="ws-muted"> · {section}</span>}
          </li>
        ))}
      </ul>
    </details>
  );
}

function List({ list, page }: { list: ProblemListDetails; page: number }) {
  const { id, title, description, count, solved, ownerName, isPublic, isCurated, isHidden, isOwn, mayEdit, problems, sections } = list;
  const { hash } = useLocation();
  const isLong = count > PAGE_SIZE;
  const start = (page - 1) * PAGE_SIZE;
  const user = useUser();
  const queryClient = useQueryClient();
  const { run, isBusy, error } = useAction();
  const may = (permission: string) => user?.permissions.includes(permission);
  const change = (action: () => Promise<unknown>) =>
    run(async () => {
      await action();
      await forgetLists(queryClient);
    });
  // A link to a section can lead to another page, which has to be there first
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash, page]);
  const state = [ownerName && !isOwn && `by ${ownerName}`, plural(count, "problem"), isCurated && "Recommended", isOwn && !isHidden && (isPublic ? "Public" : "Private")];

  return (
    <>
      <div className="mb-5 flex flex-wrap items-start gap-3">
        <div className="mr-auto min-w-0">
          <h1 className="[overflow-wrap:anywhere]">{title}</h1>
          <p className="ws-muted mt-1 text-sm">{state.filter(Boolean).join(" · ")}</p>
        </div>
        {may("problem:publish") && isPublic && !isHidden && (
          <button className="btn btn-sm" disabled={isBusy} onClick={() => change(() => setListCurated(id, !isCurated))}>
            {isCurated ? "Stop recommending" : "Recommend"}
          </button>
        )}
        {may("discussion:moderate") && isPublic && (
          <button className="btn btn-sm" disabled={isBusy} onClick={() => change(() => setListHidden(id, !isHidden))}>
            {isHidden ? "Show to everyone" : "Hide"}
          </button>
        )}
        {mayEdit && (
          <Link className="btn btn-sm" to={`/lists/${id}/edit`}>
            <Icon name="edit" />
            Edit
          </Link>
        )}
      </div>
      {error && (
        <p role="alert" className="ws-bad mb-4">
          {error}
        </p>
      )}
      {isHidden && <p className="ws-warn mb-4">A moderator has hidden this list, so others can't see it.</p>}
      {description && <p className="mb-5 whitespace-pre-line [overflow-wrap:anywhere]">{description}</p>}
      {solved !== undefined && count > 0 && (
        <div className="mb-6 flex items-center gap-3 text-sm">
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-base-300">
            <span className="bar-easy block h-full rounded-full" style={{ width: `${(solved / count) * 100}%` }} />
          </span>
          <span className="ws-muted">
            {solved} of {count} solved
          </span>
        </div>
      )}
      {isLong && sections.length > 1 && <Sections sections={sections} />}
      {problems.length === 0 && <Empty text={count > 0 ? "There is nothing on this page." : "This list is still empty."} />}
      <div className="flex flex-col gap-6">
        {toSections(problems).map(({ name, problems: inSection }) => (
          <section key={inSection[0]._id} id={`section-${start + problems.indexOf(inSection[0])}`} className="scroll-mt-20">
            {name && <h2 className="mb-3">{name}</h2>}
            <ProblemRows problems={inSection} />
          </section>
        ))}
      </div>
    </>
  );
}

function ListPage() {
  const { id = "" } = useParams();
  const user = useUser();
  const { page } = useFilters();
  const { data, error, isPlaceholderData, refetch } = useQuery(listQuery(user === null ? null : user?.id, id, page, PAGE_SIZE));
  useTitle(data?.title ?? "List");
  return (
    <main className="page">
      <Link className="ws-muted mb-4 inline-flex items-center gap-1 text-sm hover:underline" to="/lists">
        <Icon name="back" />
        All lists
      </Link>
      {data ? (
        <div className={isPlaceholderData ? "opacity-50" : ""} aria-busy={isPlaceholderData}>
          <List key={id} list={data} page={data.pagination.page} />
          <Pagination page={page} totalPages={data.pagination.totalPages} />
          {data.missing && <Missing missing={data.missing} />}
        </div>
      ) : error ? (
        <Failure error={error} onRetry={refetch} />
      ) : (
        <Loading rows={6} />
      )}
    </main>
  );
}

export default ListPage;
