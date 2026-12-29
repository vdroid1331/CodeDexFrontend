import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router";

import type { SubmissionQuery } from "../api";
import { submissionsQuery, titlesQuery } from "../api/queries";
import { useUser } from "../api/session";
import { toneOf, VERDICT_NAMES } from "../constants/Verdicts";
import { fullTime, languageName, timeAgo } from "../utils/format";
import { loginPath } from "../utils/nextPath";
import { readPage } from "../utils/page";
import Pagination from "./Pagination";
import { Empty, Failure, Loading } from "./States";

type SubmissionListProps = Omit<SubmissionQuery, "page" | "limit"> & {
  limit?: number;
  /** Where the page number is kept: in the address, or only here. Without it, there is only the first page */
  pages?: "address" | "here";
};

/** The user's own submissions, for one problem or with the title of each. */
function SubmissionList({ problemId, status, language, limit = 20, pages }: SubmissionListProps) {
  const user = useUser();
  const { pathname } = useLocation();
  const [searchParams] = useSearchParams();
  const [pageHere, setPageHere] = useState(1);
  const page = pages === "address" ? readPage(searchParams) : pageHere;

  const { data, error, isPlaceholderData, refetch } = useQuery(submissionsQuery(user?.id, { page, limit, problemId, status, language }));
  const submissions = data?.submissions ?? [];
  const { data: titles } = useQuery(titlesQuery(problemId ? [] : submissions.map((submission) => submission.problemId)));

  if (user === null) {
    return (
      <p className="ws-muted">
        <Link className="link" to={loginPath(pathname)}>
          Log in
        </Link>{" "}
        to see your submissions.
      </p>
    );
  }
  if (error) return <Failure error={error} onRetry={refetch} />;
  if (!data) return <Loading rows={Math.min(limit, 8)} />;
  const { total, totalPages } = data.pagination;
  if (total === 0) return <Empty text={status || language ? "Nothing matches these filters." : "Nothing submitted yet."} />;

  return (
    <div className={isPlaceholderData ? "opacity-50" : ""} aria-busy={isPlaceholderData}>
      {pages && (
        <p className="ws-muted mb-2 text-sm" role="status">
          {total.toLocaleString("en")} {total === 1 ? "submission" : "submissions"}
        </p>
      )}
      {submissions.length === 0 && <Empty text="There is nothing on this page." />}
      <ul className={submissions.length > 0 ? "row-list" : ""}>
        {submissions.map((submission) => (
          <li key={submission.submissionId}>
            <Link className="row-link flex-wrap" to={`/submissions/${submission.submissionId}`}>
              {!problemId && <span className="w-full font-semibold sm:w-auto sm:flex-1">{titles?.[submission.problemId]?.title ?? (submission.contestId ? "Problem of a contest" : "Problem")}</span>}
              <span className={`${toneOf(submission.status)} ${problemId ? "flex-1" : "flex-1 sm:w-44 sm:flex-none"}`}>{VERDICT_NAMES[submission.status]}</span>
              <span className="ws-muted w-14">{languageName(submission.language)}</span>
              <time className="ws-muted w-24 text-right" dateTime={submission.createdAt} title={fullTime(submission.createdAt)}>
                {timeAgo(submission.createdAt)}
              </time>
            </Link>
          </li>
        ))}
      </ul>
      {pages && <Pagination page={page} totalPages={totalPages} onChange={pages === "here" ? setPageHere : undefined} />}
    </div>
  );
}

export default SubmissionList;
