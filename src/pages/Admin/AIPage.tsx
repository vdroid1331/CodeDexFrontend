import { useQuery } from "@tanstack/react-query";
import type { AIUsage } from "codedex-shared/contracts";
import { Link } from "react-router";

import { useAIUsage } from "../../api/admin";
import { settingsQuery } from "../../api/queries";
import { Failure, Loading } from "../../components/States";
import useTitle from "../../hooks/useTitle";

const number = (value: number) => value.toLocaleString("en");
const KINDS = { explain: "Explanations", hints: "Hints", review: "Code reviews", answer: "Written answers", story: "Stories for interviews", interview: "Answers of the interviewer", rubric: "Feedback on interviews", tests: "Ideas for tests", draft: "Drafts of problems", match: "Compared solutions" };

function Usage({ usage: { models, kinds, embedding, perUser, perMinute, promptVersion, resetsAt } }: { usage: AIUsage }) {
  return (
    <>
      <section className="card-box mb-5" aria-label="Models">
        <h2>Models</h2>
        <p className="ws-muted mb-3 text-sm">Asked from top to bottom, until one has an answer. Google's day ends at {new Date(resetsAt).toLocaleTimeString("en", { hour: "2-digit", minute: "2-digit" })} your time.</p>
        {models.length === 0 ? (
          <p>There is no model, because no key is set. The README of codedex-ai-service says how to get a free one.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Model</th>
                  <th>Provider</th>
                  <th>Used today</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {models.map(({ name, provider, used, limit, unit, isSpent }) => (
                  <tr key={name}>
                    <td className="admin-mono">{name}</td>
                    <td>{provider}</td>
                    <td>
                      {number(used)} of {number(limit)} {unit}
                    </td>
                    <td>{isSpent && <span className="ws-chip ws-bad">Used up</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {embedding && (
          <p className="ws-muted mt-3 text-sm">
            Similar problems are found with <span className="admin-mono">{embedding.name}</span> from {embedding.provider}: {number(embedding.used)} of {number(embedding.limit)} requests used today, one for each new
            problem{embedding.isSpent && ". The rest has to wait until tomorrow"}.
          </p>
        )}
      </section>
      <section className="card-box mb-5" aria-label="Last 7 days">
        <h2 className="mb-3">Last 7 days</h2>
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th></th>
                <th>Answered</th>
                <th>Answered from before, for free</th>
                <th>Failed</th>
              </tr>
            </thead>
            <tbody>
              {kinds.map(({ kind, done, failed, cached }) => (
                <tr key={kind}>
                  <td>{KINDS[kind]}</td>
                  <td>{number(done)}</td>
                  <td>{number(cached)}</td>
                  <td>{number(failed)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <p className="ws-muted text-sm">
        Each user has {perUser} requests a day, and all users together {perMinute} a minute. Prompt version {promptVersion}. These are set in the .env file of the server.
      </p>
    </>
  );
}

function AIPage() {
  useTitle("AI feedback");
  const { data, error, refetch } = useAIUsage();
  const { data: settings } = useQuery(settingsQuery);
  return (
    <>
      <h1 className="mb-5">AI feedback</h1>
      {settings?.ai === false && (
        <p className="card-box mb-5" role="status">
          AI feedback is turned off in the{" "}
          <Link className="link" to="/admin/settings">
            settings
          </Link>
          .
        </p>
      )}
      {data ? <Usage usage={data} /> : error ? <Failure error={error} onRetry={refetch} /> : <Loading />}
    </>
  );
}

export default AIPage;
