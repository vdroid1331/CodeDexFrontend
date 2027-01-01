import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";

import { postsQuery } from "../../api/discussions";
import { plansQuery, problemsQuery } from "../../api/queries";
import DailyCard from "../../components/DailyCard";
import Icon, { type IconName } from "../../components/Icon";
import PostRows from "../../components/PostRows";
import ProblemRows from "../../components/ProblemRows";
import TopicTags from "../../components/TopicTags";
import { pickFeatured } from "../../constants/plans";
import { plural } from "../../utils/format";
import CodeSample from "./CodeSample";
import { ALL, Section, Tile } from "./parts";

const SHOWN = 5;

const FEATURES: { icon: IconName; title: string; text: string }[] = [
  { icon: "run", title: "Run before you submit", text: "Try your code on the sample tests or on your own input." },
  { icon: "testcase", title: "Verdicts as they happen", text: "Follow the judge test by test, and see which one failed and why." },
  { icon: "history", title: "Pick up where you left", text: "Every submission is kept, ready to be edited and sent again." },
  { icon: "coin", title: "Earn coins", text: "For every visit, daily problem and contest. Swap them for premium." },
];

const FOOTER: { title: string; links: [string, string][] }[] = [
  { title: "Practice", links: [["All problems", "/problems"], ["Roadmaps and articles", "/learn"], ["Study plans", "/lists"], ["Practice interviews", "/interviews"], ["Interview loops", "/loops"]] },
  { title: "Compete", links: [["All contests", "/contests"], ["Best users", "/ratings"], ["Earn coins", "/coins"]] },
  { title: "Community", links: [["Interview experiences", "/discuss?topic=interview"], ["Offers and packages", "/discuss?topic=compensation"], ["Career", "/discuss?topic=career"]] },
];

/** What CodeDex is, for guests. */
function Landing() {
  const { data } = useQuery(problemsQuery(null, ALL));
  const { data: plans } = useQuery(plansQuery(null));
  const { data: posts } = useQuery(postsQuery(null, { page: 1, limit: 3, kind: "general" }));
  return (
    <main>
      <div className="hero">
        <div className="hero-inner">
          <CodeSample />
          <div>
            <h1 className="text-4xl font-bold leading-tight sm:text-5xl">Solve problems. See your code judged live.</h1>
            <p className="mt-4 max-w-lg text-lg opacity-80">{data ? plural(data.pagination.total, "coding problem") : "Coding problems"} with an editor, a judge, and people who prepare for the same interviews.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link className="btn btn-primary" to="/register">
                Create an account
              </Link>
              <Link className="btn hero-button" to="/problems">
                Browse problems
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="page flex flex-col gap-14">
        <section>
          <h2 className="mb-4 !text-2xl">Start exploring</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {pickFeatured(plans?.lists ?? []).slice(0, 2).map(({ id, title, count }, i) => <Tile key={id} tone={i % 2 ? "blue" : "green"} icon="editorial" title={title} text={`Study plan, ${plural(count, "problem")}`} to={`/lists/${id}`} />)}
            <Tile tone="amber" icon="trophy" title="Contests" text="Everyone gets the same problems and the same time" to="/contests" />
            <Tile tone="violet" icon="briefcase" title="Interviews and offers" text="What others were asked, and what they got" to="/discuss?topic=interview" />
          </div>
        </section>

        <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ icon, title, text }) => (
            <li key={title}>
              <span className="ws-good">
                <Icon name={icon} />
              </span>
              <h2 className="mt-3">{title}</h2>
              <p className="ws-muted mt-1">{text}</p>
            </li>
          ))}
        </ul>

        <div className="flex flex-col gap-5">
          <DailyCard />
          {data && data.problems.length > 0 && (
            <Section title="Start with one of these" more="/problems">
              <TopicTags />
              <ProblemRows problems={data.problems.slice(0, SHOWN)} />
            </Section>
          )}
        </div>

        {posts && posts.items.length > 0 && (
          <Section title="From the discussions" more="/discuss">
            <PostRows posts={posts.items} />
          </Section>
        )}
      </div>

      <footer className="border-t border-base-300 bg-base-100">
        <div className="mx-auto grid max-w-[1120px] grid-cols-2 gap-8 px-4 py-10 text-sm sm:grid-cols-4">
          <p className="ws-logo self-start !p-0">
            <Icon name="code" />
            CodeDex
          </p>
          {FOOTER.map(({ title, links }) => (
            <nav key={title} aria-label={title}>
              <p className="mb-2 font-semibold">{title}</p>
              <ul className="flex flex-col gap-1.5">
                {links.map(([name, to]) => (
                  <li key={to}>
                    <Link className="ws-muted hover:underline" to={to}>
                      {name}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </footer>
    </main>
  );
}

export default Landing;
