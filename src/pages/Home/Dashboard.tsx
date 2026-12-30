import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";

import { contestsQuery } from "../../api/contests";
import { postsQuery } from "../../api/discussions";
import { activityQuery, companiesQuery, plansQuery, problemsQuery, solvedCountsQuery } from "../../api/queries";
import { useUser } from "../../api/session";
import DailyCard from "../../components/DailyCard";
import PostRows from "../../components/PostRows";
import ProblemRows from "../../components/ProblemRows";
import SolvedCounts from "../../components/SolvedCounts";
import { Empty, Failure, Loading } from "../../components/States";
import SubmissionList from "../../components/SubmissionList";
import TopicTags from "../../components/TopicTags";
import { pickFeatured } from "../../constants/plans";
import { fullTime, plural } from "../../utils/format";
import { hasPremium } from "../../utils/premium";
import Calendar from "./Calendar";
import { ALL, Section, Tile } from "./parts";

const SHOWN = 5;
const NEXT = 10;
const COMPANIES = 12;

/** What to do next, for users who are logged in. */
function Dashboard({ userId, username }: { userId: string; username: string }) {
  const attempted = useQuery(problemsQuery(userId, { ...ALL, progress: "attempted" }));
  const todo = useQuery(problemsQuery(userId, { ...ALL, progress: "todo" }));
  const posts = useQuery(postsQuery(userId, { page: 1, limit: SHOWN, kind: "general" }));
  const unfinished = attempted.data?.problems.slice(0, SHOWN) ?? [];

  return (
    <main className="page">
      <h1 className="mb-5">Hello, {username}</h1>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex min-w-0 flex-col gap-8">
          <Tiles userId={userId} />
          <div>
            <TopicTags />
            <DailyCard />
          </div>
          {unfinished.length > 0 && (
            <Section title="Not solved yet" more="/problems?progress=attempted">
              <ProblemRows problems={unfinished} />
            </Section>
          )}
          <Section title="Try next" more="/problems?progress=todo">
            {todo.error ? (
              <Failure error={todo.error} onRetry={todo.refetch} />
            ) : !todo.data ? (
              <Loading rows={SHOWN} />
            ) : todo.data.problems.length > 0 ? (
              <ProblemRows problems={todo.data.problems.slice(0, NEXT)} />
            ) : (
              <Empty text="You have tried every problem." />
            )}
          </Section>
          {posts.data && posts.data.items.length > 0 && (
            <Section title="From the discussions" more="/discuss">
              <PostRows posts={posts.data.items} />
            </Section>
          )}
          <Section title="Last submissions" more="/submissions">
            <SubmissionList limit={SHOWN} />
          </Section>
        </div>
        <Sidebar userId={userId} />
      </div>
    </main>
  );
}

/** Study plans, the next contest and interviews. */
function Tiles({ userId }: { userId: string }) {
  const { data: plans } = useQuery(plansQuery(userId));
  const { data: contests } = useQuery(contestsQuery(userId, "current", 1));
  const contest = contests?.items[0];
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {pickFeatured(plans?.lists ?? []).slice(0, 2).map(({ id, title, count }, i) => <Tile key={id} tone={i % 2 ? "blue" : "green"} icon="editorial" title={title} text={`Study plan, ${plural(count, "problem")}`} to={`/lists/${id}`} />)}
      <Tile tone="amber" icon="trophy" title={contest?.title ?? "Contests"} text={contest ? (contest.phase === "running" ? "Running now" : fullTime(contest.startsAt)) : "Replay a past one"} to={contest ? `/contests/${contest.id}` : "/contests"} />
      <Tile tone="violet" icon="people" title="Practice interview" text="Random problems and a clock" to="/interviews" />
    </div>
  );
}

function Sidebar({ userId }: { userId: string }) {
  const counts = useQuery(solvedCountsQuery(userId));
  const { data: activity } = useQuery(activityQuery(userId, 1));
  return (
    <aside className="flex min-w-0 flex-col gap-4">
      {activity && <Calendar activity={activity} />}
      <section className="card-box" aria-label="Solved problems">
        {counts.data ? <SolvedCounts counts={counts.data} /> : counts.error ? <Failure error={counts.error} onRetry={counts.refetch} /> : <Loading rows={2} />}
      </section>
      <Companies />
    </aside>
  );
}

/** That ask our problems. Which ones is part of premium. */
function Companies() {
  const { data = [] } = useQuery(companiesQuery);
  const isPremium = hasPremium(useUser());
  const [showsAll, setShowsAll] = useState(false);
  if (data.length === 0) return null;
  return (
    <section className="card-box" aria-label="Companies">
      <h2 className="mb-3">Companies</h2>
      <ul className="flex flex-wrap gap-2">
        {(showsAll ? data : data.slice(0, COMPANIES)).map(({ name, count }) => (
          <li key={name}>
            <Link className="ws-chip inline-block" to={isPremium ? `/problems?company=${encodeURIComponent(name)}` : "/premium"}>
              {name} <b>{count}</b>
            </Link>
          </li>
        ))}
      </ul>
      {data.length > COMPANIES && (
        <button className="ws-muted mt-3 text-sm hover:underline" aria-expanded={showsAll} onClick={() => setShowsAll(!showsAll)}>
          {showsAll ? "Show fewer" : `All ${data.length}`}
        </button>
      )}
    </section>
  );
}

export default Dashboard;
