import { useQuery, useQueryClient } from "@tanstack/react-query";
import { FREE_INTERVIEW_DAYS, type LoopDetails } from "codedex-shared/contracts";
import { useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";

import { forgetInterviews } from "../../api/interviews";
import { loopAllowanceQuery, loopQuery, runsQuery, startLoop } from "../../api/loops";
import { companiesQuery } from "../../api/queries";
import { useUser } from "../../api/session";
import Icon from "../../components/Icon";
import { Failure, Loading } from "../../components/States";
import useAction from "../../hooks/useAction";
import useTitle from "../../hooks/useTitle";
import { formatMinutes, fullDate, plural } from "../../utils/format";
import { loginPath } from "../../utils/nextPath";
import { hasPremium } from "../../utils/premium";
import { describeRound } from "./describeRound";
import Plans from "./Plans";

function LoopPage() {
  const { slug = "" } = useParams();
  const { data, error, refetch } = useQuery(loopQuery(slug));
  useTitle(data?.title ?? "Interview loop");
  return (
    <main className="page page-text">
      <Link className="ws-muted mb-4 inline-flex items-center gap-1 text-sm hover:underline" to="/loops">
        <Icon name="back" />
        All loops
      </Link>
      {data ? <Loop key={slug} loop={data} /> : error ? <Failure error={error} onRetry={refetch} /> : <Loading />}
    </main>
  );
}

function Loop({ loop }: { loop: LoopDetails }) {
  const { title, role, company, summary, roundCount, minutes, rounds, plan } = loop;
  return (
    <>
      <h1>{title}</h1>
      <p className="ws-muted mt-1 text-sm">{[company && role, plural(roundCount, "round"), `${formatMinutes(minutes)} in all`].filter(Boolean).join(" · ")}</p>
      <p className="mt-3">{summary}</p>
      {company && <Sources loop={loop} company={company} />}
      <Start loop={loop} />
      {plan && (
        <p className="mt-4 text-sm">
          Not ready yet? Practice each round without a clock:{" "}
          <Link className="link" to={`/lists/${plan.id}`}>
            {plan.title}
          </Link>
          .
        </p>
      )}
      <h2 className="mb-3 mt-8">The rounds</h2>
      <ol className="flex flex-col gap-3">
        {rounds.map((round, i) => (
          <li key={round.title} className="card-box">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4">
              <h3 className="text-base font-semibold">
                {i + 1}. {round.title}
              </h3>
              <span className="ws-muted text-sm">{formatMinutes(round.minutes)}</span>
            </div>
            <ul className="ws-muted mt-1 text-sm">
              {describeRound(round).map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
            <p className="mt-2">{round.text}</p>
            <Plans plans={round.plans} />
          </li>
        ))}
      </ol>
    </>
  );
}

/** Companies don't publish this, so nobody should take it for a fact. */
const Sources = ({ loop: { sources, asOf }, company }: { loop: LoopDetails; company: string }) => (
  <aside className="card-box mt-4 text-sm" aria-label="Where this comes from">
    <p>
      <b>As reported by candidates,</b> not by {company}. Teams, countries and years differ, so ask your recruiter which rounds you will have.
    </p>
    <ul className="mt-2 list-disc pl-5">
      {sources.map(({ url, title }) => (
        <li key={url}>
          <a className="link [overflow-wrap:anywhere]" href={url} target="_blank" rel="noopener noreferrer">
            {title}
          </a>
        </li>
      ))}
    </ul>
    <p className="ws-muted mt-2">
      {asOf && `Read on ${fullDate(asOf)}. `}
      <Link className="link" to={`/discuss?topic=interview&company=${encodeURIComponent(company)}`}>
        What others here were asked
      </Link>
    </p>
  </aside>
);

function Start({ loop: { slug, company } }: { loop: LoopDetails }) {
  const user = useUser();
  const isPremium = hasPremium(user);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const queryClient = useQueryClient();
  const { run, isBusy, error } = useAction();
  const { data: allowance } = useQuery(loopAllowanceQuery(user?.id));
  const { data: runs } = useQuery(runsQuery(user?.id, 1));
  const { data: companies = [] } = useQuery(companiesQuery);
  const [chosen, setChosen] = useState("");
  // There is only one, and it is the newest
  const open = runs?.runs.find(({ isOpen }) => isOpen);

  if (user === null) {
    return (
      <p className="mt-4">
        <Link className="btn btn-primary btn-sm" to={loginPath(pathname)}>
          Log in to start
        </Link>
      </p>
    );
  }
  if (open) {
    return (
      <div className="card-box mt-4 flex flex-wrap items-center gap-4">
        <p className="mr-auto">
          {open.slug === slug ? "You are in the middle of this loop." : <>You are in the middle of another loop: {open.title}.</>}
        </p>
        <Link className="btn btn-primary btn-sm" to={`/loops/runs/${open.id}`}>
          Go on with it
        </Link>
      </div>
    );
  }
  if (company && user && !isPremium) {
    return (
      <p className="card-box mt-4">
        Loops of a company are part of{" "}
        <Link className="link" to="/premium">
          premium
        </Link>
        . The general ones are free.
      </p>
    );
  }
  const start = () =>
    run(async () => {
      const { id } = await startLoop({ slug, ...(chosen && { company: chosen }) });
      forgetInterviews(queryClient);
      navigate(`/loops/runs/${id}`);
    });
  return (
    <div className="card-box mt-4 flex flex-col gap-3">
      {!company && isPremium && (
        <label className="flex flex-col gap-1 text-sm">
          Problems of a company
          <select className="select select-bordered select-sm max-w-xs" value={chosen} onChange={(e) => setChosen(e.target.value)}>
            <option value="">Any company</option>
            {companies.map(({ name }) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          {chosen && <span className="ws-muted">The rounds stay the usual ones of this role, as too little is known about those of {chosen}. Where it has problems here, they come first.</span>}
        </label>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn btn-primary btn-sm" disabled={isBusy || !allowance || allowance.left === 0} onClick={start}>
          Start this loop
        </button>
        <p className="ws-muted text-sm">
          {allowance?.left === undefined ? "No clock runs until you start a round." : allowance.left > 0 ? `One loop in ${FREE_INTERVIEW_DAYS} days is free. No clock runs until you start a round.` : `You have had your free loop of these ${FREE_INTERVIEW_DAYS} days.`}
          {allowance?.left === 0 && (
            <>
              {" "}
              <Link className="link" to="/premium">
                With premium
              </Link>
              , there is no limit.
            </>
          )}
        </p>
      </div>
      {error && (
        <p role="alert" className="ws-bad text-sm">
          {error}
        </p>
      )}
    </div>
  );
}

export default LoopPage;
