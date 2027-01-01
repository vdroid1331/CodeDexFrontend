import { useQuery } from "@tanstack/react-query";
import { PROBLEM_KINDS, PROBLEM_PROGRESS } from "codedex-shared/contracts";
import { useEffect } from "react";
import { Link, useSearchParams } from "react-router";

import type { ProblemQuery } from "../../api";
import { problemsQuery } from "../../api/queries";
import { useUser } from "../../api/session";
import DailyCard from "../../components/DailyCard";
import Pagination from "../../components/Pagination";
import ProblemRows from "../../components/ProblemRows";
import TopicTags from "../../components/TopicTags";
import { Empty, Failure, Loading } from "../../components/States";
import { DIFFICULTIES } from "../../constants/Difficulties";
import useTitle from "../../hooks/useTitle";
import { hasPremium } from "../../utils/premium";
import { readPage } from "../../utils/page";
import ProblemFilters from "./ProblemFilters";

/** Reads the page and filters from the URL, ignoring values that make no sense. */
function readQuery(searchParams: URLSearchParams): ProblemQuery {
  const read = (name: string) => (searchParams.get(name) ?? "").slice(0, 100);
  const oneOf = (name: string, values: readonly string[]) => (values.includes(read(name)) ? read(name) : "");
  return {
    page: readPage(searchParams),
    search: read("search"),
    difficulty: oneOf("difficulty", DIFFICULTIES.map(({ value }) => value)),
    kind: oneOf("kind", PROBLEM_KINDS),
    tag: read("tag"),
    company: read("company"),
    progress: oneOf("progress", PROBLEM_PROGRESS),
    bookmarked: oneOf("bookmarked", ["true"]),
  };
}

function ProblemList() {
  useTitle("Problems");
  const user = useUser();
  const [searchParams] = useSearchParams();
  const query = readQuery(searchParams);
  if (user === null) query.progress = query.bookmarked = ""; // guests have none
  if (!hasPremium(user)) query.company = "";
  const { data, error, isPlaceholderData, refetch } = useQuery(problemsQuery(user === null ? null : user?.id, query));

  // The page links are at the bottom
  useEffect(() => {
    // In braces: new browsers return a promise, which React would call to clean up
    window.scrollTo(0, 0);
  }, [query.page]);

  const renderResult = () => {
    if (error) return <Failure error={error} onRetry={refetch} />;
    if (!data) return <Loading rows={10} />;

    const { problems, pagination } = data;
    return (
      <div className={isPlaceholderData ? "opacity-50" : ""} aria-busy={isPlaceholderData}>
        <p className="ws-muted mb-2 text-sm" role="status">
          {pagination.total.toLocaleString("en")} {pagination.total === 1 ? "problem" : "problems"}
        </p>
        {problems.length > 0 ? (
          <ProblemRows problems={problems} />
        ) : (
          <Empty text={pagination.total > 0 ? "There is nothing on this page." : "No problem matches these filters."} />
        )}
        <Pagination page={query.page} totalPages={pagination.totalPages} />
      </div>
    );
  };

  return (
    <main className="page">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h1>Problems</h1>
        <div className="flex gap-2 lg:hidden">
          <Link className="btn btn-sm sm:hidden" to="/learn">
            Learn
          </Link>
          <Link className="btn btn-sm sm:hidden" to="/lists">
            Lists
          </Link>
          <Link className="btn btn-sm" to="/interviews">
            Interviews
          </Link>
        </div>
        <Link className="btn btn-sm ml-auto max-lg:hidden" to="/tests">
          Timed tests
        </Link>
      </div>
      <div className="mb-5">
        <DailyCard />
      </div>
      <TopicTags chosen={query.tag} />
      <ProblemFilters {...query} hasProgress={Boolean(user)} />
      {renderResult()}
    </main>
  );
}

export default ProblemList;
