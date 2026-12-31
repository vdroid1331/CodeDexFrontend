import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { PROBLEM_PROGRESS } from "codedex-shared/contracts";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router";

import type { ListFilters, ProblemSummary } from "../../../api";
import { problemPagesQuery, solvedCountsQuery, tagsQuery } from "../../../api/queries";
import { useUser } from "../../../api/session";
import Icon from "../../../components/Icon";
import { Empty, Failure, Loading } from "../../../components/States";
import { DIFFICULTIES } from "../../../constants/Difficulties";
import useMenu from "../../../hooks/useMenu";
import problemName from "../../../utils/problemName";
import problemPath from "../../../utils/problemPath";
import { NO_FILTERS } from "./useListFilters";

const SEARCH_DELAY_MS = 300;
const SORT_NAMES: Record<ListFilters["sort"], string> = { number: "Number, lowest first", "-number": "Number, highest first", title: "Title, A to Z", "-title": "Title, Z to A" };
const PROGRESS_NAMES = { solved: "Solved", attempted: "Attempted", todo: "Not tried yet" };
const SHORT_NAMES = { easy: "Easy", medium: "Med.", hard: "Hard" };

type FiltersProps = { filters: ListFilters; onChange: (changes: Partial<ListFilters>) => void };

function SortMenu({ filters, onChange }: FiltersProps) {
  const { isOpen, setIsOpen, root } = useMenu();
  return (
    <div className="relative" ref={root}>
      <button className="ws-round-button" onClick={() => setIsOpen(!isOpen)} aria-expanded={isOpen} aria-label="Order" title={SORT_NAMES[filters.sort]}>
        <Icon name="sort" />
        {filters.sort !== "number" && <span className="ws-mark" />}
      </button>
      {isOpen && (
        <div className="ws-menu" role="group" aria-label="Order">
          {Object.entries(SORT_NAMES).map(([value, name]) => (
            <button key={value} className="ws-case w-full text-left" aria-pressed={filters.sort === value} onClick={() => (onChange({ sort: value as ListFilters["sort"] }), setIsOpen(false))}>
              {name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function FilterMenu({ filters, onChange }: FiltersProps) {
  const user = useUser();
  const { isOpen, setIsOpen, root } = useMenu();
  const { data: tags = [] } = useQuery({ ...tagsQuery, enabled: isOpen });
  const isActive = Boolean(filters.difficulty || filters.tag || filters.progress);
  return (
    <div className="relative" ref={root}>
      <button className="ws-round-button" onClick={() => setIsOpen(!isOpen)} aria-expanded={isOpen} aria-label={isActive ? "Filters, some are on" : "Filters"} title="Filters">
        <Icon name="filter" />
        {isActive && <span className="ws-mark" />}
      </button>
      {isOpen && (
        <div className="ws-menu" role="group" aria-label="Filters">
          <label>
            Difficulty
            <select className="ws-select" value={filters.difficulty} onChange={(e) => onChange({ difficulty: e.target.value })}>
              <option value="">Any</option>
              {DIFFICULTIES.map(({ value, name }) => (
                <option key={value} value={value}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Tag
            <select className="ws-select max-w-36" value={filters.tag} onChange={(e) => onChange({ tag: e.target.value })}>
              <option value="">Any</option>
              {(filters.tag && !tags.includes(filters.tag) ? [filters.tag, ...tags] : tags).map((tag) => (
                <option key={tag}>{tag}</option>
              ))}
            </select>
          </label>
          {user && (
            <label>
              Progress
              <select className="ws-select" value={filters.progress} onChange={(e) => onChange({ progress: e.target.value })}>
                <option value="">Any</option>
                {PROBLEM_PROGRESS.map((value) => (
                  <option key={value} value={value}>
                    {PROGRESS_NAMES[value]}
                  </option>
                ))}
              </select>
            </label>
          )}
          <button className="ws-case w-full" disabled={!isActive} onClick={() => onChange({ difficulty: "", tag: "", progress: "" })}>
            Clear
          </button>
        </div>
      )}
    </div>
  );
}

function SearchField({ filters, onChange }: FiltersProps) {
  const [text, setText] = useState(filters.search);
  const change = useRef(onChange);
  useEffect(() => {
    change.current = onChange;
  });
  useEffect(() => setText(filters.search), [filters.search]); // it can be cleared elsewhere
  useEffect(() => {
    if (text === filters.search) return;
    const timer = setTimeout(() => change.current({ search: text }), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text, filters.search]);
  return <input type="search" className="ws-search" placeholder="Search by title or number" aria-label="Search problems" maxLength={100} value={text} onChange={(e) => setText(e.target.value)} />;
}

function Row({ problem, isCurrent, onClose }: { problem: ProblemSummary; isCurrent: boolean; onClose: () => void }) {
  const { progress, difficulty } = problem;
  return (
    <li>
      <Link className="ws-list-row" to={problemPath(problem)} aria-current={isCurrent ? "page" : undefined} onClick={(e) => !(e.metaKey || e.ctrlKey || e.shiftKey) && onClose()}>
        <span className="grid w-4 place-items-center">
          {progress === "solved" && (
            <span className="ws-good" title="Solved">
              <Icon name="solved" />
              <span className="sr-only">Solved</span>
            </span>
          )}
          {progress === "attempted" && (
            <span className="ws-warn" title="Attempted">
              <span className="ws-dot m-0" />
              <span className="sr-only">Attempted</span>
            </span>
          )}
        </span>
        <span className="min-w-0 flex-1 truncate" title={problemName(problem)}>
          {problemName(problem)}
        </span>
        <span className={`ws-text-${difficulty}`}>{SHORT_NAMES[difficulty] ?? difficulty}</span>
      </Link>
    </li>
  );
}

type RowsProps = { currentId: string; filters: ListFilters; start: number | { near: string }; onClear: () => void; onClose: () => void };

/** Scrolling to either end adds the page before or after. */
function Rows({ currentId, filters, start, onClear, onClose }: RowsProps) {
  const user = useUser();
  const { data, error, isFetching, isFetchPreviousPageError, isFetchNextPageError, hasPreviousPage, hasNextPage, fetchPreviousPage, fetchNextPage, refetch } = useInfiniteQuery(
    problemPagesQuery(user === null ? null : user?.id, filters, start)
  );
  const box = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const before = useRef<{ firstPage: number; height: number } | null>(null);
  const firstPage = data?.pages[0].pagination.page;
  const pages = data?.pages.length;

  // Before it is drawn: at first, the current problem is in the middle. Later, what the user looks at stays where it is.
  useLayoutEffect(() => {
    const element = box.current;
    if (!element || firstPage === undefined) return;
    if (!before.current) element.querySelector("[aria-current]")?.scrollIntoView({ block: "center" });
    else if (firstPage < before.current.firstPage) element.scrollTop += element.scrollHeight - before.current.height;
    before.current = { firstPage, height: element.scrollHeight };
  }, [firstPage, pages]);

  // Again after each page: an end that is still in sight wouldn't report itself
  const hasFailed = isFetchPreviousPageError || isFetchNextPageError;
  useEffect(() => {
    if (!box.current || !pages || isFetching || hasFailed) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const isNear = (end: Element | null) => entries.some(({ target, isIntersecting }) => isIntersecting && target === end);
        if (isNear(bottom.current)) fetchNextPage();
        else if (isNear(top.current)) fetchPreviousPage();
      },
      { root: box.current, rootMargin: "300px 0px" }
    );
    for (const end of [top.current, bottom.current]) if (end) observer.observe(end);
    return () => observer.disconnect();
  }, [pages, isFetching, hasFailed, fetchNextPage, fetchPreviousPage]);

  if (!data) return <div className="p-4">{error ? <Failure error={error} onRetry={refetch} /> : <Loading rows={10} />}</div>;
  if (data.pages[0].pagination.total === 0) {
    return (
      <div className="flex flex-col items-center gap-3 p-4">
        <Empty text="No problem matches." />
        <button className="btn btn-sm" onClick={onClear}>
          Clear search and filters
        </button>
      </div>
    );
  }
  const end = (hasFailed: boolean, retry: () => void) =>
    hasFailed ? (
      <button className="btn btn-sm" onClick={retry}>
        Try again
      </button>
    ) : (
      <span className="ws-spinner" />
    );
  return (
    <div className="ws-list" ref={box} aria-busy={isFetching} tabIndex={-1}>
      {hasPreviousPage && (
        <div className="ws-list-end" ref={top}>
          {end(isFetchPreviousPageError, fetchPreviousPage)}
        </div>
      )}
      <ul aria-label="Problems">
        {data.pages.flatMap(({ problems }) =>
          problems.map((problem) => <Row key={problem._id} problem={problem} isCurrent={problem._id === currentId} onClose={onClose} />)
        )}
      </ul>
      {hasNextPage && (
        <div className="ws-list-end" ref={bottom}>
          {end(isFetchNextPageError, fetchNextPage)}
        </div>
      )}
    </div>
  );
}

function SolvedOfAll({ userId }: { userId: string }) {
  const { data } = useQuery(solvedCountsQuery(userId));
  if (!data) return null;
  const sum = (of: "solved" | "total") => Object.values(data).reduce((sum, count) => sum + count[of], 0);
  const [solved, total] = [sum("solved"), sum("total")];
  return (
    <span className="ws-muted flex items-center gap-2 text-sm tabular-nums">
      <span className="ws-ring" style={{ background: `conic-gradient(var(--good) ${total ? (solved / total) * 100 : 0}%, var(--hover) 0)` }} />
      {solved}/{total} solved
    </span>
  );
}

type ProblemDrawerProps = { currentId: string; filters: ListFilters; onChangeFilters: (changes: Partial<ListFilters>) => void; onClose: () => void };

/** The list of problems, which slides in from the left. It opens where the current problem is. */
function ProblemDrawer({ currentId, filters, onChangeFilters, onClose }: ProblemDrawerProps) {
  const user = useUser();
  const dialog = useRef<HTMLDialogElement>(null);
  // Whoever changes the filters wants to see the first matches
  const [start, setStart] = useState<number | { near: string }>(filters.search ? 1 : { near: currentId });
  const change = (changes: Partial<ListFilters>) => {
    setStart(1);
    onChangeFilters(changes);
  };

  useEffect(() => {
    const element = dialog.current!;
    if (!element.open) element.showModal();
    element.focus(); // and not the first link
    return () => element.close();
  }, []);

  return (
    <dialog ref={dialog} className="ws-drawer" tabIndex={-1} aria-label="Problem list" onCancel={(e) => (e.preventDefault(), onClose())} onClick={(e) => e.target === dialog.current && onClose()}>
      <div className="ws-drawer-box">
        <header className="flex items-center gap-3 border-b border-[var(--line)] px-4 py-3">
          <Link className="flex items-center gap-1 text-lg font-bold hover:underline" to="/problems">
            Problem list
            <Icon name="next" />
          </Link>
          <span className="ml-auto">{user && <SolvedOfAll userId={user.id} />}</span>
          <button className="ws-icon-button" onClick={onClose} aria-label="Close" title="Close">
            <Icon name="remove" />
          </button>
        </header>
        <div className="flex items-center gap-2 px-4 py-3" role="search">
          <SearchField filters={filters} onChange={change} />
          <SortMenu filters={filters} onChange={change} />
          <FilterMenu filters={filters} onChange={change} />
        </div>
        <Rows key={JSON.stringify([filters, start])} currentId={currentId} filters={filters} start={start} onClear={() => change({ ...NO_FILTERS, sort: filters.sort })} onClose={onClose} />
      </div>
    </dialog>
  );
}

export default ProblemDrawer;
