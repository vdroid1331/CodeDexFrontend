import { useQuery } from "@tanstack/react-query";
import type { PublicUser } from "codedex-shared/contracts";
import { useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";

import { postsQuery } from "../../api/discussions";
import { activityQuery, solvedCountsQuery, titlesQuery, userQuery } from "../../api/queries";
import { useUser } from "../../api/session";
import DifficultyChip from "../../components/DifficultyChip";
import Pagination from "../../components/Pagination";
import PostRows from "../../components/PostRows";
import SolvedCounts from "../../components/SolvedCounts";
import { Empty, Failure, Loading } from "../../components/States";
import useTitle from "../../hooks/useTitle";
import { fullTime, timeAgo } from "../../utils/format";
import { readPage } from "../../utils/page";
import Badges from "./Badges";
import Heatmap from "./Heatmap";
import RatingCard from "./RatingCard";
import problemName from "../../utils/problemName";

/** What everyone can see of a user. */
function Profile({ user: { id, username, createdAt } }: { user: PublicUser }) {
  const [searchParams] = useSearchParams();
  const page = readPage(searchParams);
  const isOwn = useUser()?.id === id;
  const counts = useQuery(solvedCountsQuery(id));
  const activity = useQuery(activityQuery(id, page));
  const solved = activity.data?.solved ?? [];
  const titles = useQuery(titlesQuery(solved.map(({ problemId }) => problemId)));

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-center gap-4">
        <span className="grid h-14 w-14 flex-none place-items-center rounded-full bg-primary text-2xl font-bold uppercase text-primary-content" aria-hidden="true">
          {username[0]}
        </span>
        <div className="mr-auto min-w-0">
          <h1 className="truncate">{username}</h1>
          <p className="ws-muted text-sm">Joined {new Date(createdAt).toLocaleDateString("en", { month: "long", year: "numeric" })}</p>
        </div>
        <Link className="btn btn-sm" to={`/discuss?author=${id}`}>
          Posts
        </Link>
        {isOwn && (
          <Link className="btn btn-sm" to="/settings">
            Settings
          </Link>
        )}
      </header>

      <section className="card-box" aria-label="Solved problems">
        {counts.data ? <SolvedCounts counts={counts.data} /> : counts.error ? <Failure error={counts.error} onRetry={counts.refetch} /> : <Loading rows={2} />}
      </section>

      <RatingCard userId={id} />
      <Projects userId={id} />

      {activity.error && <Failure error={activity.error} onRetry={activity.refetch} />}
      {activity.isPending && <Loading rows={4} />}
      {activity.data && (
        <>
          <section className="card-box" aria-label="Activity">
            <Heatmap days={activity.data.days} today={activity.data.today} />
          </section>
          {activity.data.stats && <Badges stats={activity.data.stats} />}
          <section>
            <h2 className="mb-3">Solved problems</h2>
            {solved.length === 0 ? (
              <Empty text={activity.data.pagination.total > 0 ? "There is nothing on this page." : "Nothing solved yet."} />
            ) : (
              <ul className={`row-list ${activity.isPlaceholderData ? "opacity-50" : ""}`} aria-busy={activity.isPlaceholderData}>
                {solved.map(({ problemId, solvedAt }) => {
                  const problem = titles.data?.[problemId];
                  return (
                    <li key={problemId}>
                      <Link className="row-link" to={`/problems/${problem?.slug ?? problemId}`}>
                        <span className="flex-1">{problem ? problemName(problem) : "Problem"}</span>
                        {problem && <DifficultyChip difficulty={problem.difficulty} />}
                        <time className="ws-muted w-24 text-right text-sm" dateTime={solvedAt} title={fullTime(solvedAt)}>
                          {timeAgo(solvedAt)}
                        </time>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
            <Pagination page={page} totalPages={activity.data.pagination.totalPages} />
          </section>
        </>
      )}
    </div>
  );
}

/** That this user has finished and shown. Without any, nothing. */
function Projects({ userId }: { userId: string }) {
  const user = useUser();
  const [page, setPage] = useState(1);
  const { data } = useQuery(postsQuery(user === null ? null : user?.id, { page, limit: 5, topic: "project", author: userId, sort: "new" }));
  if (!data || data.pagination.total === 0) return null;
  return (
    <section aria-label="Projects">
      <h2 className="mb-3">Projects</h2>
      <PostRows posts={data.items} />
      <Pagination page={page} totalPages={data.pagination.totalPages} onChange={setPage} />
    </section>
  );
}

function ProfilePage() {
  const { username = "" } = useParams();
  const { data, error, refetch } = useQuery(userQuery(username));
  useTitle(username);
  return (
    <main className="page">
      {data ? <Profile key={data.id} user={data} /> : error ? <Failure error={error} onRetry={refetch} /> : <Loading rows={6} />}
    </main>
  );
}

export default ProfilePage;
