import { type AdminStats, VERDICTS } from "codedex-shared/contracts";
import { type ReactNode, useState } from "react";
import { Link } from "react-router";

import { useStats } from "../../api/admin";
import { Failure, Loading } from "../../components/States";
import { VERDICT_NAMES } from "../../constants/Verdicts";
import useTitle from "../../hooks/useTitle";

const number = (value: number) => value.toLocaleString("en");
const percent = (part: number, total: number) => `${((part / total) * 100).toFixed(part && part / total < 0.1 ? 1 : 0)}%`;
const duration = (ms: number | undefined) => (ms === undefined ? "–" : ms < 10000 ? `${(ms / 1000).toFixed(1)} s` : `${number(Math.round(ms / 1000))} s`);
const hourName = (hour: string) => new Date(hour).toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

function Tile({ name, value, children }: { name: string; value: string; children: ReactNode }) {
  return (
    <div className="card-box">
      <p className="ws-muted text-sm">{name}</p>
      <p className="my-1 text-3xl font-semibold">{value}</p>
      <p className="ws-muted text-sm">{children}</p>
    </div>
  );
}

function Hours({ perHour }: { perHour: AdminStats["perHour"] }) {
  const [active, setActive] = useState<number | null>(null);
  const highest = Math.max(...perHour.map(({ count }) => count));
  // An even number, so that the line in the middle has a whole one too
  const top = Math.max(2, Math.ceil(highest / 2) * 2);
  const name = ({ hour, count }: AdminStats["perHour"][number]) => `${hourName(hour)}: ${number(count)} ${count === 1 ? "submission" : "submissions"}`;

  return (
    <section className="card-box" aria-label="Submissions per hour">
      <h2 className="mb-4">Submissions per hour</h2>
      <div className="flex gap-2">
        <div className="ws-muted flex h-[180px] flex-col justify-between text-right text-xs" aria-hidden="true">
          <span>{number(top)}</span>
          <span>{number(top / 2)}</span>
          <span>0</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="columns" onMouseLeave={() => setActive(null)}>
            {perHour.map((item, i) => (
              <button key={item.hour} aria-label={name(item)} onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)}>
                <i style={{ height: `${(item.count / top) * 100}%` }} />
              </button>
            ))}
            {active !== null && (
              <div className="columns-tip" style={active < perHour.length / 2 ? { left: `${((active + 1) / perHour.length) * 100}%` } : { right: `${(1 - active / perHour.length) * 100}%` }}>
                {name(perHour[active])}
              </div>
            )}
          </div>
          <div className="ws-muted mt-1 flex text-xs" aria-hidden="true">
            {perHour.map(({ hour }, i) => (
              <span key={hour} className="flex-1 overflow-visible whitespace-nowrap">
                {i % 6 === 0 && hourName(hour)}
              </span>
            ))}
          </div>
        </div>
      </div>
      <details className="mt-3 text-sm">
        <summary className="ws-muted cursor-pointer">Show as a table</summary>
        <div className="table-box mt-2 max-h-60">
          <table className="table table-xs">
            <thead>
              <tr>
                <th scope="col">Hour</th>
                <th scope="col">Submissions</th>
              </tr>
            </thead>
            <tbody>
              {perHour.map(({ hour, count }) => (
                <tr key={hour}>
                  <td>{hourName(hour)}</td>
                  <td>{number(count)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

function VerdictMix({ verdicts, total }: { verdicts: AdminStats["verdicts"]; total: number }) {
  const from = new Date(Math.floor(Date.now() / 60000) * 60000 - 24 * 3600 * 1000).toISOString();
  return (
    <section className="card-box" aria-label="Verdicts">
      <h2 className="mb-3">Verdicts</h2>
      {total === 0 && <p className="ws-muted">Nothing was judged in the last 24 hours.</p>}
      {VERDICTS.filter((verdict) => verdicts[verdict]).map((verdict) => (
        <Link key={verdict} className="share hover:underline" to={`/admin/submissions?${new URLSearchParams({ status: verdict, from })}`}>
          <span>{verdict === "IE" ? "Judge error" : VERDICT_NAMES[verdict]}</span>
          <div aria-hidden="true">
            <i style={{ width: percent(verdicts[verdict]!, Math.max(...Object.values(verdicts))) }} />
          </div>
          <span>
            {number(verdicts[verdict]!)} <span className="ws-muted">({percent(verdicts[verdict]!, total)})</span>
          </span>
        </Link>
      ))}
    </section>
  );
}

/** How the site is doing right now. */
function DashboardPage() {
  useTitle("Dashboard");
  const { data, error, refetch } = useStats();
  if (!data) return error ? <Failure error={error} onRetry={refetch} /> : <Loading rows={6} />;

  const { perHour, verdicts, activeUsers, p95Ms, waiting } = data;
  const judged = Object.values(verdicts).reduce((sum, count) => sum + count, 0);
  const submitted = perHour.reduce((sum, { count }) => sum + count, 0);
  return (
    <>
      <h1 className="mb-1">Dashboard</h1>
      <p className="ws-muted mb-5 text-sm">The last 24 hours, up to date every 15 seconds</p>
      <div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Tile name="Active users" value={number(activeUsers.day)}>
          {number(activeUsers.week)} in 7 days
        </Tile>
        <Tile name="Submissions" value={number(submitted)}>
          {number(perHour.at(-1)?.count ?? 0)} this hour
        </Tile>
        <Tile name="In the queue" value={number(waiting)}>
          <Link className="link" to="/admin/judge">
            Open the judge
          </Link>
        </Tile>
        <Tile name="Time to a verdict" value={duration(p95Ms)}>
          95 of 100 are faster
        </Tile>
        <Tile name="Judge errors" value={judged ? percent(verdicts.IE ?? 0, judged) : "–"}>
          {number(verdicts.IE ?? 0)} of {number(judged)} judged
        </Tile>
      </div>
      <div className="admin-pair">
        <Hours perHour={perHour} />
        <VerdictMix verdicts={verdicts} total={judged} />
      </div>
    </>
  );
}

export default DashboardPage;
