import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";

import { fetchProblems, ProblemPage, ProblemQuery } from "../../api";
import Pagination from "../../components/Pagination";
import { DIFFICULTIES } from "../../constants/Difficulties";
import errorMessage from "../../utils/errorMessage";
import ProblemFilters from "./ProblemFilters";

/** Reads the page and filters from the URL, ignoring values that make no sense. */
function readQuery(searchParams: URLSearchParams): ProblemQuery {
  const page = searchParams.get("page") ?? "";
  const difficulty = searchParams.get("difficulty") ?? "";
  return {
    page: /^[1-9]\d{0,5}$/.test(page) ? Number(page) : 1,
    search: (searchParams.get("search") ?? "").slice(0, 100),
    difficulty: DIFFICULTIES.some(({ value }) => value === difficulty) ? difficulty : "",
    tag: (searchParams.get("tag") ?? "").slice(0, 100),
  };
}

function ProblemList() {
  const [searchParams] = useSearchParams();
  const query = readQuery(searchParams);
  const queryKey = JSON.stringify(query);

  // Both remember which query they are for, to tell when the URL has moved on
  const [result, setResult] = useState<{ queryKey: string; data: ProblemPage } | null>(null);
  const [failed, setFailed] = useState<{ queryKey: string; message: string } | null>(null);

  useEffect(() => {
    // A slow answer for a query the user already left must not replace the current one
    let left = false;
    setFailed(null);
    window.scrollTo(0, 0); // the page links are at the bottom
    fetchProblems(JSON.parse(queryKey))
      .then((data) => !left && setResult({ queryKey, data }))
      .catch((error) => !left && setFailed({ queryKey, message: errorMessage(error) }));
    return () => {
      left = true;
    };
  }, [queryKey]);

  const renderResult = () => {
    if (failed?.queryKey === queryKey) return <p>{failed.message}</p>;
    if (!result) return <p>Loading…</p>;

    const { problems, pagination } = result.data;
    const loading = result.queryKey !== queryKey;
    return (
      <div className={loading ? "opacity-50" : ""} aria-busy={loading}>
        <p className="opacity-70" role="status">
          {pagination.total.toLocaleString()} {pagination.total === 1 ? "problem" : "problems"}
        </p>
        {problems.length > 0 && (
          <table className="table">
            <thead>
              <tr>
                <th>Title</th>
                <th className="w-32">Difficulty</th>
              </tr>
            </thead>
            <tbody>
              {problems.map(({ _id, slug, title, difficulty }) => {
                const { name, color } = DIFFICULTIES.find(({ value }) => value === difficulty) ?? {};
                return (
                  <tr key={_id} className="hover">
                    <td>
                      <Link className="link link-hover block" to={`/problems/${slug ?? _id}`}>
                        {title}
                      </Link>
                    </td>
                    <td className={color}>{name ?? difficulty}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        {problems.length === 0 && pagination.total > 0 && <p>There is nothing on this page.</p>}
        <Pagination page={query.page} totalPages={pagination.totalPages} />
      </div>
    );
  };

  return (
    <main className="max-w-4xl mx-auto p-4 sm:p-8">
      <h1 className="mb-4">Problems</h1>
      <ProblemFilters search={query.search} difficulty={query.difficulty} tag={query.tag} />
      {renderResult()}
    </main>
  );
}

export default ProblemList;
