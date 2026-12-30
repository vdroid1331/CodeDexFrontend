import { type Job, totalPay } from "codedex-shared/contracts";

import { RESULT_NAMES } from "../constants/Topics";
import { formatPay, plural } from "../utils/format";

/** In a list: company, role and what matters most. */
export function JobLine({ job: { company, role, location, experience, result, pay } }: { job: Job }) {
  const facts = [role, location, experience !== undefined && plural(experience, "year"), result && RESULT_NAMES[result]].filter(Boolean);
  return (
    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      <b>{company}</b>
      <span className="ws-muted">{facts.join(" · ")}</span>
      {pay && <b className="ws-good">{formatPay(totalPay(pay), pay.currency)} a year</b>}
    </span>
  );
}

/** Everything that is known, above the text. */
function JobFacts({ job: { company, role, location, experience, result, pay } }: { job: Job }) {
  const facts: [string, string | undefined][] = [
    ["Company", company],
    ["Role", role],
    ["Location", location],
    ["Experience", experience === undefined ? undefined : plural(experience, "year")],
    ["Result", result && RESULT_NAMES[result]],
  ];
  const amounts: [string, number][] = pay ? [["Base", pay.base], ["Bonus", pay.bonus], ["Stock", pay.stock], ["Total", totalPay(pay)]] : [];
  return (
    <section className="mb-6 rounded-lg border border-base-300 p-4" aria-label="The job">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
        {facts.map(
          ([name, value]) =>
            value && (
              <div key={name} className="min-w-0">
                <dt className="ws-muted text-xs">{name}</dt>
                <dd className="font-semibold [overflow-wrap:anywhere]">{value}</dd>
              </div>
            )
        )}
      </dl>
      {pay && (
        <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-base-300 pt-4 sm:grid-cols-4">
          {amounts.map(([name, amount]) => (
            <div key={name}>
              <dt className="ws-muted text-xs">{name} a year</dt>
              <dd className={`text-lg font-bold ${name === "Total" ? "ws-good" : ""}`} title={`${amount.toLocaleString("en")} ${pay.currency}`}>
                {amount > 0 ? formatPay(amount, pay.currency) : "None"}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

export default JobFacts;
