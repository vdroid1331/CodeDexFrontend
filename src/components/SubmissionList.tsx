import { useInfiniteQuery, useQueries } from "@tanstack/react-query";
import { Link, useLocation } from "react-router";

import type { ProblemSummary, SubmissionFilter } from "../api";
import { submissionsQuery, titlesQuery } from "../api/queries";
import { useUser } from "../api/session";
import { toneOf, VERDICT_NAMES } from "../constants/Verdicts";
import { fullTime, languageName, timeAgo } from "../utils/format";
import { loginPath } from "../utils/nextPath";
import { Empty, Failure, Loading } from "./States";

/** The user's own submissions, for one problem or with the title of each. */
function SubmissionList({ problemId, status, language, limit }: SubmissionFilter & { limit?: number }) {
  const user = useUser();
  const { pathname } = useLocation();
  const { data, error, hasNextPage, fetchNextPage, isFetchingNextPage, refetch } = useInfiniteQuery(submissionsQuery(user?.id, { problemId, status, language }));
  const submissions = data?.pages.flatMap((page) => page.submissions).slice(0, limit) ?? [];
  // One query for each page, so that showing more doesn't load all titles again
  const pages = problemId ? [] : data?.pages ?? [];
  const titles = useQueries({
    queries: pages.map((page) => titlesQuery(page.submissions.map((submission) => submission.problemId))),
    combine: (results) => Object.assign({}, ...results.map((result) => result.data)) as Record<string, ProblemSummary>,
  });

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
  if (!data) return <Loading rows={limit} />;
  if (submissions.length === 0) return <Empty text={status || language ? "Nothing matches these filters." : "Nothing submitted yet."} />;

  return (
    <>
      <ul className="row-list">
        {submissions.map((submission) => (
          <li key={submission.submissionId}>
            <Link className="row-link flex-wrap" to={`/submissions/${submission.submissionId}`}>
              {!problemId && <span className="w-full font-semibold sm:w-auto sm:flex-1">{titles[submission.problemId]?.title ?? "Problem"}</span>}
              <span className={`${toneOf(submission.status)} ${problemId ? "flex-1" : "flex-1 sm:w-44 sm:flex-none"}`}>{VERDICT_NAMES[submission.status]}</span>
              <span className="ws-muted w-14">{languageName(submission.language)}</span>
              <time className="ws-muted w-24 text-right" dateTime={submission.createdAt} title={fullTime(submission.createdAt)}>
                {timeAgo(submission.createdAt)}
              </time>
            </Link>
          </li>
        ))}
      </ul>
      {!limit && hasNextPage && (
        <button className="btn btn-sm mt-4" disabled={isFetchingNextPage} onClick={() => fetchNextPage()}>
          {isFetchingNextPage ? "Loading…" : "Show more"}
        </button>
      )}
    </>
  );
}

export default SubmissionList;
