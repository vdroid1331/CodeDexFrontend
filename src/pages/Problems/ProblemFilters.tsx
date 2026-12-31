import { useQuery } from "@tanstack/react-query";
import { PROBLEM_PROGRESS, type ProblemProgress } from "codedex-shared/contracts";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";

import type { ProblemQuery } from "../../api";
import { companiesQuery, tagsQuery } from "../../api/queries";
import Icon from "../../components/Icon";
import { useUser } from "../../api/session";
import { DIFFICULTIES } from "../../constants/Difficulties";
import { KINDS } from "../../constants/kinds";
import { hasPremium } from "../../utils/premium";

const SEARCH_DELAY_MS = 300;

const PROGRESS_NAMES: Record<ProblemProgress, string> = { solved: "Solved", done: "Done (written answers)", attempted: "Attempted", todo: "Not tried yet" };

type ProblemFiltersProps = Omit<ProblemQuery, "page"> & {
  /** Whether there is a user, who can filter by what they solved */
  hasProgress: boolean;
};

/** Changes the filters in the URL, which the list reads. */
function ProblemFilters({ search, difficulty, kind, tag, company, progress, bookmarked, hasProgress }: ProblemFiltersProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchText, setSearchText] = useState(search);
  // Without the tags the list still works, and it shows its own error if the service is down
  const { data: tags = [] } = useQuery(tagsQuery);
  const { data: companies = [] } = useQuery(companiesQuery);
  const isPremium = hasPremium(useUser());
  const searchField = useRef<HTMLInputElement>(null);

  const setFilter = useCallback(
    (name: string, value: string, replace = false) => {
      const next = new URLSearchParams(searchParams);
      if (value) next.set(name, value);
      else next.delete(name);
      next.delete("page"); // other filters, other pages
      setSearchParams(next, { replace });
    },
    [searchParams, setSearchParams]
  );

  // "/" goes to the search, like on many sites
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const isTyping = e.target instanceof HTMLElement && e.target.closest("input, select, textarea");
      if (e.key !== "/" || isTyping || e.metaKey || e.ctrlKey || e.altKey) return;
      e.preventDefault();
      searchField.current?.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  // The URL can change without typing, such as with the back button
  useEffect(() => setSearchText(search), [search]);

  // Search once the user stops typing, without a history entry for each pause
  useEffect(() => {
    if (searchText === search) return;
    const timer = setTimeout(() => setFilter("search", searchText, true), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchText, search, setFilter]);

  // Shows the tag from the URL even before the tags are loaded
  const tagOptions = tag && !tags.includes(tag) ? [tag, ...tags] : tags;

  return (
    <div className="flex flex-wrap gap-2 mb-4" role="search">
      <input
        ref={searchField}
        type="search"
        className="input input-bordered input-sm flex-1 min-w-48"
        placeholder="Search by title or number (press /)"
        aria-label="Search by title"
        maxLength={100}
        value={searchText}
        onChange={(e) => setSearchText(e.target.value)}
      />
      <select
        className="select select-bordered select-sm"
        aria-label="Difficulty"
        value={difficulty}
        onChange={(e) => setFilter("difficulty", e.target.value)}
      >
        <option value="">Any difficulty</option>
        {DIFFICULTIES.map(({ value, name }) => (
          <option key={value} value={value}>
            {name}
          </option>
        ))}
      </select>
      <select className="select select-bordered select-sm" aria-label="Kind" value={kind} onChange={(e) => setFilter("kind", e.target.value)}>
        <option value="">Any kind</option>
        {KINDS.map(({ value, name }) => (
          <option key={value} value={value}>
            {name}
          </option>
        ))}
      </select>
      <select
        className="select select-bordered select-sm max-w-52"
        aria-label="Tag"
        value={tag}
        onChange={(e) => setFilter("tag", e.target.value)}
      >
        <option value="">Any tag</option>
        {tagOptions.map((tag) => (
          <option key={tag}>{tag}</option>
        ))}
      </select>
      {companies.length > 0 &&
        (isPremium ? (
          <select className="select select-bordered select-sm max-w-52" aria-label="Company" value={company} onChange={(e) => setFilter("company", e.target.value)}>
            <option value="">Any company</option>
            {company && !companies.some(({ name }) => name === company) && <option>{company}</option>}
            {companies.map(({ name, count }) => (
              <option key={name} value={name}>
                {name} ({count})
              </option>
            ))}
          </select>
        ) : (
          <Link className="btn btn-sm" to="/premium" title={`Such as ${companies.slice(0, 3).map(({ name }) => name).join(", ")}. Part of premium`}>
            By company
          </Link>
        ))}
      {hasProgress && (
        <select
          className="select select-bordered select-sm"
          aria-label="Progress"
          value={progress}
          onChange={(e) => setFilter("progress", e.target.value)}
        >
          <option value="">Any progress</option>
          {PROBLEM_PROGRESS.map((value) => (
            <option key={value} value={value}>
              {PROGRESS_NAMES[value]}
            </option>
          ))}
        </select>
      )}
      {hasProgress && (
        <button className={`btn btn-sm ${bookmarked ? "btn-active" : ""}`} aria-pressed={Boolean(bookmarked)} onClick={() => setFilter("bookmarked", bookmarked ? "" : "true")}>
          <Icon name="bookmark" />
          Bookmarked
        </button>
      )}
      {(search || difficulty || kind || tag || company || progress || bookmarked) && (
        <button className="btn btn-ghost btn-sm" onClick={() => setSearchParams({})}>
          Clear
        </button>
      )}
    </div>
  );
}

export default ProblemFilters;
