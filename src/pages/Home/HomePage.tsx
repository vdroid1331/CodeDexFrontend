import { useQuery } from "@tanstack/react-query";
import { type ReactNode } from "react";
import { Link, Navigate, useSearchParams } from "react-router";

import type { ProblemQuery } from "../../api";
import { problemsQuery, solvedCountsQuery } from "../../api/queries";
import { useUser } from "../../api/session";
import DailyCard from "../../components/DailyCard";
import Icon, { type IconName } from "../../components/Icon";
import ProblemRows from "../../components/ProblemRows";
import SolvedCounts from "../../components/SolvedCounts";
import { Empty, Failure, Loading } from "../../components/States";
import SubmissionList from "../../components/SubmissionList";
import useTitle from "../../hooks/useTitle";

const ALL: ProblemQuery = { page: 1, search: "", difficulty: "", tag: "", company: "", progress: "", bookmarked: "" };
const SHOWN = 5;

function HomePage() {
  useTitle();
  const user = useUser();
  const [searchParams] = useSearchParams();

  // Links from before there were routes look like /?problem=<id>
  const id = searchParams.get("problem");
  if (id) return <Navigate to={`/problems/${encodeURIComponent(id)}`} replace />;

  if (user === undefined) {
    return (
      <main className="page">
        <Loading />
      </main>
    );
  }
  return user ? <Dashboard userId={user.id} username={user.username} /> : <Landing />;
}

function Dashboard({ userId, username }: { userId: string; username: string }) {
  const counts = useQuery(solvedCountsQuery(userId));
  const attempted = useQuery(problemsQuery(userId, { ...ALL, progress: "attempted" }));
  const todo = useQuery(problemsQuery(userId, { ...ALL, progress: "todo" }));
  const unfinished = attempted.data?.problems.slice(0, SHOWN) ?? [];

  return (
    <main className="page flex flex-col gap-8">
      <h1>Hello, {username}</h1>
      <section className="card-box -mt-3" aria-label="Solved problems">
        {counts.data ? <SolvedCounts counts={counts.data} /> : counts.error ? <Failure error={counts.error} onRetry={counts.refetch} /> : <Loading rows={2} />}
      </section>
      <DailyCard />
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
          <ProblemRows problems={todo.data.problems.slice(0, SHOWN)} />
        ) : (
          <Empty text="You have tried every problem." />
        )}
      </Section>
      <Section title="Last submissions" more="/submissions">
        <SubmissionList limit={SHOWN} />
      </Section>
    </main>
  );
}

function Section({ title, more, children }: { title: string; more: string; children: ReactNode }) {
  return (
    <section>
      <div className="mb-3 flex items-baseline justify-between">
        <h2>{title}</h2>
        <Link className="ws-muted text-sm hover:underline" to={more} aria-label={`${title}: show all`}>
          Show all
        </Link>
      </div>
      {children}
    </section>
  );
}

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  { icon: "run", title: "Run before you submit", text: "Try your code on the sample tests or on your own input." },
  { icon: "testcase", title: "Verdicts as they happen", text: "Follow the judge test by test in C, C++, Go, Java, Python, JavaScript and TypeScript." },
  { icon: "history", title: "Pick up where you left", text: "Every submission is kept, ready to be edited and sent again." },
];

function Landing() {
  const { data } = useQuery(problemsQuery(null, ALL));
  return (
    <main className="page flex flex-col gap-12">
      <div className="pt-6 sm:pt-14">
        <p className="max-w-xl text-4xl font-bold leading-tight sm:text-5xl">Solve problems. See your code judged live.</p>
        <p className="ws-muted mt-4 max-w-lg text-lg">
          {data ? `${data.pagination.total} coding problems` : "Coding problems"} with an editor, a judge and a record of what you solved.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link className="btn btn-primary" to="/problems">
            Browse problems
          </Link>
          <Link className="btn" to="/register">
            Create an account
          </Link>
        </div>
      </div>
      <ul className="grid gap-4 sm:grid-cols-3">
        {FEATURES.map(({ icon, title, text }) => (
          <li key={title} className="card-box">
            <span className="ws-good">
              <Icon name={icon} />
            </span>
            <h2 className="mt-3">{title}</h2>
            <p className="ws-muted mt-1 text-sm">{text}</p>
          </li>
        ))}
      </ul>
      <DailyCard />
      {data && data.problems.length > 0 && (
        <Section title="Start with one of these" more="/problems">
          <ProblemRows problems={data.problems.slice(0, SHOWN)} />
        </Section>
      )}
    </main>
  );
}

export default HomePage;
