import { INTERVIEW_RESULTS, PAY_CURRENCIES, type PostTopic } from "codedex-shared/contracts";

import { RESULT_NAMES } from "../../constants/Topics";
import { formatPay } from "../../utils/format";
import type { JobDraft } from "../../utils/jobDraft";

type JobFieldsProps = { topic: PostTopic; draft: JobDraft; onChange: (draft: JobDraft) => void };

/** The company and job that a post is about, and the pay of an offer. */
function JobFields({ topic, draft, onChange }: JobFieldsProps) {
  const field = (name: keyof JobDraft) => ({ value: draft[name], onChange: (e: { target: { value: string } }) => onChange({ ...draft, [name]: e.target.value }) });
  const total = [draft.base, draft.bonus, draft.stock].reduce((sum, amount) => sum + Number(amount), 0);
  return (
    <fieldset className="grid gap-4 rounded-lg border border-base-300 p-4 sm:grid-cols-2">
      <legend className="px-1 font-semibold">The job</legend>
      <label className="flex min-w-0 flex-col gap-1">
        Company
        <input className="input input-bordered w-full" required maxLength={60} {...field("company")} />
      </label>
      <label className="flex min-w-0 flex-col gap-1">
        Role
        <input className="input input-bordered w-full" required maxLength={80} placeholder="Such as SDE 1 or Backend Intern" {...field("role")} />
      </label>
      <label className="flex min-w-0 flex-col gap-1">
        Location
        <input className="input input-bordered w-full" maxLength={60} placeholder="If you like" {...field("location")} />
      </label>
      <label className="flex min-w-0 flex-col gap-1">
        Years of experience
        <input className="input input-bordered w-full" type="number" min={0} max={60} step={0.5} placeholder="If you like" {...field("experience")} />
      </label>
      {topic === "interview" && (
        <label className="flex min-w-0 flex-col gap-1">
          Result
          <select className="select select-bordered w-full" {...field("result")}>
            <option value="">Not said</option>
            {INTERVIEW_RESULTS.map((value) => (
              <option key={value} value={value}>
                {RESULT_NAMES[value]}
              </option>
            ))}
          </select>
        </label>
      )}
      {topic === "compensation" && (
        <>
          <label className="flex min-w-0 flex-col gap-1">
            Currency
            <select className="select select-bordered w-full" {...field("currency")}>
              {PAY_CURRENCIES.map((currency) => (
                <option key={currency}>{currency}</option>
              ))}
            </select>
          </label>
          {(
            [
              ["base", "Base salary a year"],
              ["bonus", "Bonus a year"],
              ["stock", "Stock a year"],
            ] as const
          ).map(([name, label]) => (
            <label key={name} className="flex min-w-0 flex-col gap-1">
              {label}
              <input className="input input-bordered w-full" type="number" inputMode="numeric" min={name === "base" ? 1 : 0} max={1e10} step={1} required={name === "base"} placeholder={name === "base" ? "" : "0"} {...field(name)} />
            </label>
          ))}
          <p className="self-end pb-3" role="status">
            Together <b className="ws-good">{formatPay(total, draft.currency)}</b> a year
          </p>
        </>
      )}
    </fieldset>
  );
}

export default JobFields;
