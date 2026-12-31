import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { ProblemListDetails, RecentQuestions } from "codedex-shared/contracts";
import { type ReactNode, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router";

import { setListCurated, setListHidden } from "../../api/practice";
import { forgetLists, listQuery, plansQuery, recentPlansQuery, wholeListQuery } from "../../api/queries";
import { useUser } from "../../api/session";
import Icon from "../../components/Icon";
import Pagination from "../../components/Pagination";
import { PlanCard, PlanCover } from "../../components/PlanCards";
import ProblemRows from "../../components/ProblemRows";
import { Empty, Failure, Loading } from "../../components/States";
import { companyOf, groupOf, inGroup } from "../../constants/plans";
import useAction from "../../hooks/useAction";
import useFilters from "../../hooks/useFilters";
import useTitle from "../../hooks/useTitle";
import { fullDate, plural, signed } from "../../utils/format";

const PAGE_SIZE = 20;
const RELATED = 4;

type Section = ProblemListDetails["sections"][number];

/** All sections of a plan. Those of a long one are closed, but for the one to go on with. */
function Sections({ sections, problems }: { sections: Section[]; problems: ProblemListDetails["problems"] }) {
  const { hash } = useLocation();
  const [isOpen, setIsOpen] = useState<Record<number, boolean>>(() => {
    const next = sections.find(({ start }) => hash === `#section-${start}`) ?? sections.find(({ solved = 0, count }) => solved < count);
    return Object.fromEntries(sections.map(({ start }) => [start, problems.length <= PAGE_SIZE || start === next?.start]));
  });
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);
  return (
    <div className="flex flex-col gap-3">
      {sections.map(({ name = "Others", start, count, solved }) => (
        <section key={start} id={`section-${start}`} className="plan-section">
          <div className="plan-section-head">
            <h2>
              <button aria-expanded={isOpen[start]} onClick={() => setIsOpen({ ...isOpen, [start]: !isOpen[start] })}>
                {name}
              </button>
            </h2>
            <span className={`flex-none text-sm tabular-nums ${solved === count ? "ws-good" : "ws-muted"}`}>{solved === undefined ? count : `${solved} / ${count}`}</span>
            <Icon name={isOpen[start] ? "up" : "down"} />
          </div>
          {isOpen[start] && <ProblemRows problems={problems.slice(start, start + count)} />}
        </section>
      ))}
    </div>
  );
}

const RING = 2 * Math.PI * 48;

function Progress({ solved, count }: { solved: number; count: number }) {
  return (
    <section className="card-box flex items-center gap-5" aria-label="Your progress">
      <span className="relative grid place-items-center">
        <svg className="progress-ring" viewBox="0 0 104 104" aria-hidden="true">
          <circle cx="52" cy="52" r="48" />
          {solved > 0 && <circle cx="52" cy="52" r="48" strokeDasharray={`${(solved / count) * RING} ${RING}`} />}
        </svg>
        <b className="absolute text-xl tabular-nums">{Math.floor((solved / count) * 100)}%</b>
      </span>
      <span>
        <b className="block">{solved === count ? "Plan completed" : "Your progress"}</b>
        <span className="ws-muted text-sm">
          {solved} of {count} solved
        </span>
      </span>
    </section>
  );
}

/** Which topics the questions were about, and whether that has changed. */
function Patterns({ recent: { company, asOf, reported, patterns } }: { recent: RecentQuestions }) {
  const canCompare = patterns.some(({ before }) => before !== undefined);
  return (
    <section className="card-box max-lg:order-2" aria-label="Patterns">
      <p className="font-bold">What it is about</p>
      <p className="ws-muted mb-3 text-sm">
        {plural(reported, "problem")} in the six months before {fullDate(asOf)}
      </p>
      <table className="w-full text-sm">
        <thead className="ws-muted">
          <tr>
            <th className="pb-1 text-left font-normal">Topic</th>
            <th className="pb-1 text-right font-normal">Share</th>
            {canCompare && <th className="pb-1 pl-3 text-right font-normal">Change</th>}
          </tr>
        </thead>
        <tbody>
          {patterns.map(({ topic, share, before }) => (
            <tr key={topic}>
              <td className="py-1">
                <Link className="link" to={`/problems?tag=${encodeURIComponent(topic)}`}>
                  {topic}
                </Link>
              </td>
              <td className="py-1 text-right tabular-nums">{share}%</td>
              {canCompare && <td className="ws-muted py-1 pl-3 text-right tabular-nums">{before !== undefined && signed(share - before)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="ws-muted mt-3 text-xs">
        A problem can have several topics.{canCompare && ` The change is in percentage points, against what ${company ?? "they"} asked before that.`}
      </p>
    </section>
  );
}

/** Others of the same company first, then of the same group. */
function Related({ title, userId }: { title: string; userId: string | null | undefined }) {
  const company = companyOf(title);
  const isRecent = title.startsWith("Asked at ");
  const { data: plans } = useQuery(plansQuery(userId));
  const { data: recent } = useQuery({ ...recentPlansQuery(userId, isRecent ? "" : company), enabled: userId !== undefined && (isRecent || company !== undefined) });
  const curated = plans?.lists ?? [];
  const ofCompany = [...(recent?.lists ?? []), ...curated].filter((plan) => company !== undefined && companyOf(plan.title) === company);
  const ofGroup = isRecent ? (recent?.lists ?? []) : inGroup(curated, groupOf(title));
  const related = [...new Set([...ofCompany, ...ofGroup])].filter((plan) => plan.title !== title).slice(0, RELATED);
  if (related.length === 0) return null;
  return (
    <section aria-label="Similar plans">
      <p className="mb-3 font-bold">Similar plans</p>
      <ul className="flex flex-col gap-3">
        {related.map((plan) => (
          <li key={plan.id}>
            <PlanCard list={plan} isSmall />
          </li>
        ))}
      </ul>
    </section>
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

/** `list` has one page of its problems, or all of them if there are sections. */
function List({ list, children }: { list: ProblemListDetails; children: ReactNode }) {
  const { id, title, description, count, solved, ownerName, isPublic, isCurated, isHidden, isOwn, mayEdit, problems, sections, missing, recent } = list;
  const user = useUser();
  const queryClient = useQueryClient();
  const { run, isBusy, error } = useAction();
  const may = (permission: string) => user?.permissions.includes(permission);
  const change = (action: () => Promise<unknown>) =>
    run(async () => {
      await action();
      await forgetLists(queryClient);
    });
  const next = problems.length === count && problems.find(({ progress }) => progress !== "solved" && progress !== "done");
  const state = [ownerName && !isOwn && `by ${ownerName}`, plural(count, "problem"), sections.length > 1 && plural(sections.length, "section"), isCurated && "Recommended", isOwn && !isHidden && (isPublic ? "Public" : "Private")];

  return (
    <>
      <div className="mb-6 flex gap-5 max-sm:flex-col">
        <PlanCover title={title} className="plan-cover-large" />
        <div className="min-w-0 flex-1">
          <h1 className="[overflow-wrap:anywhere]">{title}</h1>
          <p className="ws-muted mt-1 text-sm">{state.filter(Boolean).join(" · ")}</p>
          {description && <p className="mt-3 whitespace-pre-line [overflow-wrap:anywhere]">{description}</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            {next && (
              <Link className="btn btn-primary btn-sm" to={`/problems/${next.slug ?? next._id}`}>
                {solved ? "Continue" : "Start"}
              </Link>
            )}
            {problems.some(({ kind }) => kind === "choice") && (
              <Link className="btn btn-sm" to={`/tests?list=${id}`}>
                Take a timed test
              </Link>
            )}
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
        </div>
      </div>
      {error && (
        <p role="alert" className="ws-bad mb-4">
          {error}
        </p>
      )}
      {isHidden && <p className="ws-warn mb-4">A moderator has hidden this list, so others can't see it.</p>}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 max-lg:order-1">
          {children}
          {missing && <Missing missing={missing} />}
        </div>
        <aside className="flex min-w-0 flex-col gap-6 max-lg:contents">
          {solved !== undefined && count > 0 && <Progress solved={solved} count={count} />}
          {recent && <Patterns recent={recent} />}
          {isCurated && (
            <div className="max-lg:hidden">
              <Related title={title} userId={user === null ? null : user?.id} />
            </div>
          )}
        </aside>
      </div>
    </>
  );
}

function ListPage() {
  const { id = "" } = useParams();
  const user = useUser();
  const { page } = useFilters();
  const userId = user === null ? null : user?.id;
  const { data, error, isPlaceholderData, refetch } = useQuery(listQuery(userId, id, page, PAGE_SIZE));
  useTitle(data?.title ?? "List");
  const isPlan = data !== undefined && data.sections.length > 0;
  // At most 500, of which only those in open sections are shown
  const whole = useQuery({ ...wholeListQuery(userId, id), enabled: isPlan });
  return (
    <main className="page">
      <Link className="ws-muted mb-4 inline-flex items-center gap-1 text-sm hover:underline" to={data?.recent ? "/lists?kind=recent" : "/lists"}>
        <Icon name="back" />
        {data?.recent ? "All recent plans" : "All study plans"}
      </Link>
      {!data ? (
        error ? (
          <Failure error={error} onRetry={refetch} />
        ) : (
          <Loading rows={6} />
        )
      ) : isPlan ? (
        <List key={id} list={whole.data ?? data}>
          {whole.data ? <Sections sections={whole.data.sections} problems={whole.data.problems} /> : whole.error ? <Failure error={whole.error} onRetry={whole.refetch} /> : <Loading rows={6} />}
        </List>
      ) : (
        <List key={id} list={data}>
          <div className={isPlaceholderData ? "opacity-50" : ""} aria-busy={isPlaceholderData}>
            {data.problems.length > 0 ? <ProblemRows problems={data.problems} /> : <Empty text={data.count > 0 ? "There is nothing on this page." : "This list is still empty."} />}
            <Pagination page={page} totalPages={data.pagination.totalPages} />
          </div>
        </List>
      )}
    </main>
  );
}

export default ListPage;
