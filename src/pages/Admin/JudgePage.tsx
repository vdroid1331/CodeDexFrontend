import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AI_QUEUE, COIN_QUEUE, EVALUATION_QUEUE, type Language, LANGUAGES, NOTIFICATION_QUEUE, PROJECT_RUN_QUEUE, type QueueInfo, RUN_QUEUE, SUBMISSION_QUEUE, VALIDATION_QUEUE } from "codedex-shared/contracts";
import { useState } from "react";

import { pauseQueue, retryAllJobs, retryJob, saveLanguages, useFailedJobs, useQueues } from "../../api/admin";
import { settingsQuery } from "../../api/queries";
import { Failure, Loading } from "../../components/States";
import useAction from "../../hooks/useAction";
import useTitle from "../../hooks/useTitle";
import { languageName } from "../../utils/format";
import { ConfirmDialog, ErrorText, Table, Time } from "./parts";

/** What each queue is for. */
const QUEUES: Record<string, { name: string; text: string }> = {
  [SUBMISSION_QUEUE]: { name: "Submissions", text: "Code that waits for its verdict" },
  [RUN_QUEUE]: { name: "Runs", text: "Code that users try out" },
  [PROJECT_RUN_QUEUE]: { name: "Projects", text: "Programs and tests of projects" },
  [EVALUATION_QUEUE]: { name: "Verdicts", text: "From the judge to the submissions" },
  [VALIDATION_QUEUE]: { name: "Problem checks", text: "Reference solutions of problems" },
  RejudgeQueue: { name: "Judge again", text: "Puts many old submissions into the first queue" },
  [NOTIFICATION_QUEUE]: { name: "Notifications", text: "On their way to users, also by email" },
  [COIN_QUEUE]: { name: "Coins", text: "For daily problems and contests" },
  [AI_QUEUE]: { name: "AI feedback", text: "Questions that wait for a language model" },
  ContestQueue: { name: "Contests", text: "Final standings, comparisons and ratings" },
};
const queueName = (name: string) => QUEUES[name]?.name ?? name;

function FailedJobs({ queue, onRetried }: { queue: string; onRetried: () => Promise<unknown> }) {
  const [page, setPage] = useState(1);
  const query = useFailedJobs(queue, page);
  const { run, isBusy, error } = useAction();
  const [isAsking, setIsAsking] = useState(false);
  const total = query.data?.pagination.total ?? 0;
  return (
    <section className="mt-6" aria-label="Failed jobs">
      <div className="mb-3 flex items-center justify-between">
        <h2>Failed in “{queueName(queue)}”</h2>
        <button className="btn btn-sm" disabled={total === 0} onClick={() => setIsAsking(true)}>
          Try all again
        </button>
      </div>
      <ErrorText>{error}</ErrorText>
      <Table
        query={query}
        page={page}
        onChangePage={setPage}
        name={["job", "jobs"]}
        empty="No job has failed."
        columns={["Error", "Job", "Tries", "Failed", ""]}
        row={(job) => (
          <tr key={job.id}>
            <td className="admin-text">{job.error}</td>
            <td className="admin-text admin-mono">{job.data}</td>
            <td>{job.attempts}</td>
            <td>{job.failedAt ? <Time date={job.failedAt} /> : "–"}</td>
            <td>
              <button className="btn btn-xs" disabled={isBusy} onClick={() => run(() => retryJob(queue, job.id).then(onRetried))}>
                Try again
              </button>
            </td>
          </tr>
        )}
      />
      {isAsking && (
        <ConfirmDialog title="Try failed jobs again" confirm={`Try ${total} again`} onConfirm={() => retryAllJobs(queue).then(onRetried)} onClose={() => setIsAsking(false)}>
          <p>
            {total} {total === 1 ? "job has" : "jobs have"} failed in “{queueName(queue)}”. They run again in the background.
          </p>
        </ConfirmDialog>
      )}
    </section>
  );
}

function Languages() {
  const { data } = useQuery(settingsQuery);
  const queryClient = useQueryClient();
  const { run, isBusy, error } = useAction();
  const [turningOff, setTurningOff] = useState<Language | null>(null);
  if (!data) return null;
  const change = async (language: Language, isOn: boolean) => {
    const languages = LANGUAGES.filter((name) => (name === language ? isOn : data.languages.includes(name)));
    queryClient.setQueryData(settingsQuery.queryKey, await saveLanguages(languages));
  };
  return (
    <section className="card-box admin-form" aria-label="Languages">
      <h2>Languages</h2>
      {LANGUAGES.map((language) => (
        <label key={language} className="ws-check">
          <input
            type="checkbox"
            className="toggle toggle-success toggle-sm"
            checked={data.languages.includes(language)}
            disabled={isBusy}
            onChange={(e) => (e.target.checked ? run(() => change(language, true)) : setTurningOff(language))}
          />
          {languageName(language)}
        </label>
      ))}
      <ErrorText>{error}</ErrorText>
      {turningOff && (
        <ConfirmDialog title={`Turn off ${languageName(turningOff)}`} confirm="Turn off" isDangerous onConfirm={() => change(turningOff, false)} onClose={() => setTurningOff(null)}>
          <p>Nobody can run or submit {languageName(turningOff)} until it is turned on again. What is already in the queue is still judged.</p>
        </ConfirmDialog>
      )}
    </section>
  );
}

function JudgePage() {
  useTitle("Judge");
  const { data, error: loadError, refetch } = useQueues();
  const queryClient = useQueryClient();
  const { run, isBusy, error } = useAction();
  const [pausing, setPausing] = useState<QueueInfo | null>(null);
  const [failedIn, setFailedIn] = useState<string | null>(null);
  if (!data) return loadError ? <Failure error={loadError} onRetry={refetch} /> : <Loading rows={6} />;

  const { queues, workers } = data;
  const reload = () => queryClient.invalidateQueries({ queryKey: ["admin"] });
  return (
    <>
      <h1 className="mb-5">Judge</h1>
      <ErrorText>{error}</ErrorText>
      <div className="table-box mb-4">
        <table className="table table-sm">
          <thead>
            <tr>
              {["Queue", "Waiting", "Running", "Later", "Failed", "State"].map((name) => (
                <th key={name} scope="col">
                  {name}
                </th>
              ))}
              <th scope="col">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {queues.map((queue) => (
              <tr key={queue.name}>
                <td>
                  <span className="font-medium">{queueName(queue.name)}</span>
                  <span className="ws-muted block text-xs">{QUEUES[queue.name]?.text}</span>
                </td>
                <td>{queue.waiting}</td>
                <td>{queue.active}</td>
                <td title="Waiting for another try">{queue.delayed}</td>
                <td>
                  <button className="link" aria-expanded={failedIn === queue.name} aria-label={`${queue.failed} failed in ${queueName(queue.name)}`} onClick={() => setFailedIn(failedIn === queue.name ? null : queue.name)}>
                    {queue.failed}
                  </button>
                </td>
                <td>{queue.paused ? <span className="ws-chip ws-medium">Paused</span> : <span className="ws-chip ws-easy">Working</span>}</td>
                <td className="text-right">
                  <button className="btn btn-xs" disabled={isBusy} onClick={() => (queue.paused ? run(() => pauseQueue(queue.name, false).then(reload)) : setPausing(queue))}>
                    {queue.paused ? "Resume" : "Pause"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {failedIn && <FailedJobs key={failedIn} queue={failedIn} onRetried={reload} />}
      <div className="admin-pair mt-6">
        <section className="card-box" aria-label="Evaluators">
          <h2 className="mb-3">Evaluators</h2>
          {workers.length === 0 && <p className="ws-bad">None is running, so nothing is judged.</p>}
          <ul className="flex flex-col gap-3">
            {workers.map((worker) => (
              <li key={worker.name}>
                <p className="flex flex-wrap items-center gap-2">
                  <span className="admin-mono">{worker.name}</span>
                  {worker.docker ? <span className="ws-chip ws-easy">Healthy</span> : <span className="ws-chip ws-hard">Can't reach Docker</span>}
                </p>
                <p className="ws-muted text-sm">
                  {worker.active} running, up to {worker.concurrency} submissions at once · {worker.memoryMb} MB · started <Time date={worker.startedAt} />
                </p>
              </li>
            ))}
          </ul>
        </section>
        <Languages />
      </div>
      {pausing && (
        <ConfirmDialog title={`Pause “${queueName(pausing.name)}”`} confirm="Pause" isDangerous onConfirm={() => pauseQueue(pausing.name, true).then(reload)} onClose={() => setPausing(null)}>
          <p>New jobs wait in the queue until you resume it. What is running now is finished.</p>
        </ConfirmDialog>
      )}
    </>
  );
}

export default JudgePage;
