import type { AdminProblem, ProblemStatus } from "codedex-shared/contracts";
import { useState } from "react";

import { changeProblemStatus, checkProblem } from "../../../api/admin";
import { useUser } from "../../../api/session";
import { toneOf, VERDICT_NAMES } from "../../../constants/Verdicts";
import useAction from "../../../hooks/useAction";
import { languageName } from "../../../utils/format";
import { ConfirmDialog, ErrorText, Time } from "../parts";
import { can } from "../sections";
import type { Update } from "./TestsTab";

function Results({ validation }: { validation: NonNullable<AdminProblem["validation"]> }) {
  const { kind, startedAt, results } = validation;
  return (
    <div role="status" className="flex flex-col gap-3">
      <p className="ws-muted text-sm">
        {kind === "check" ? "Checked" : "Outputs generated"} <Time date={startedAt} />
      </p>
      {results.map(({ language, verdict, passed, total, timeMs, message }) => (
        <div key={language}>
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-medium">{languageName(language)}</span>
            {verdict ? <span className={toneOf(verdict)}>{verdict === "IE" ? "Judge error" : VERDICT_NAMES[verdict]}</span> : <span className="ws-spinner" role="img" aria-label="Running" />}
            {verdict && verdict !== "CE" && verdict !== "IE" && (
              <span className="ws-muted text-sm">
                {passed} of {total} tests, slowest {timeMs} ms
              </span>
            )}
          </p>
          {message && <pre className="ws-block mt-2">{message}</pre>}
        </div>
      ))}
    </div>
  );
}

const QUESTIONS: Record<ProblemStatus, { title: string; confirm: string; text: string }> = {
  published: { title: "Publish this version", confirm: "Publish", text: "Everyone sees it at once, and new submissions are judged with its tests. Old submissions keep their verdict until you judge them again." },
  reserved: { title: "Reserve it for a contest", confirm: "Reserve", text: "It stays a secret, but can be added to a contest. Once that contest is over, it gets its number and everyone sees it." },
  archived: { title: "Archive this problem", confirm: "Archive", text: "It leaves the list and takes no more submissions. The old ones stay, and you can publish it again." },
  review: { title: "Ask for a review", confirm: "Ask for a review", text: "An admin can then publish it." },
  draft: { title: "Back to a draft", confirm: "Back to a draft", text: "It leaves the list of problems that wait for a review." },
};

/** What is missing, and the way from a draft to a published problem. */
function PublishTab({ problem, update }: { problem: AdminProblem; update: Update }) {
  const user = useUser();
  const { run, isBusy, error } = useAction();
  const [asking, setAsking] = useState<ProblemStatus | null>(null);
  const { id, status, version, publishedVersion, validation, missing } = problem;
  const takesCode = problem.content.kind === "code";
  const isReady = missing.length === 0;
  const isLatest = status === "published" && publishedVersion === version;
  const isReserved = status === "reserved";

  return (
    <div className={takesCode ? "admin-pair" : ""}>
      {takesCode && <section className="card-box admin-form" aria-label="Checks">
        <h2>Checks</h2>
        <p className="ws-muted text-sm">Runs your reference solution on all tests, in every language. Only a version that passes can be published.</p>
        <button className="btn btn-sm self-start" disabled={isBusy} onClick={() => run(() => update((version) => checkProblem(id, version)))}>
          Check the solutions
        </button>
        <ErrorText>{error}</ErrorText>
        {validation && validation.kind !== "tests" && <Results validation={validation} />}
      </section>}
      <section className="card-box admin-form" aria-label="Publishing">
        <h2>Publishing</h2>
        {!takesCode && <ErrorText>{error}</ErrorText>}
        {isLatest ? (
          <p>Users see the latest version.</p>
        ) : isReady ? (
          <p className="ws-good">Version {version} is ready.</p>
        ) : (
          <div>
            <p className="mb-2">Before it can be published:</p>
            <ul className="list-disc pl-5">
              {missing.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          </div>
        )}
        {isReserved && (
          <p className="ws-muted text-sm">{publishedVersion === version ? "Contests use the latest version. It is published once a contest with it is over." : `Contests still use version ${publishedVersion}.`}</p>
        )}
        {status === "published" && !isLatest && <p className="ws-muted text-sm">Users still see version {publishedVersion}.</p>}
        <div className="flex flex-wrap gap-2">
          {can(user, "problem:publish") && !isLatest && (
            <button className="btn btn-primary btn-sm" disabled={!isReady} onClick={() => setAsking("published")}>
              Publish version {version}
            </button>
          )}
          {takesCode && can(user, "problem:publish") && (status === "draft" || status === "review" || (isReserved && publishedVersion !== version)) && (
            <button className="btn btn-sm" disabled={!isReady} onClick={() => setAsking("reserved")}>
              {isReserved ? `Use version ${version} in contests` : "Reserve for a contest"}
            </button>
          )}
          {status === "draft" && (
            <button className="btn btn-sm" disabled={!isReady} onClick={() => setAsking("review")}>
              Ask for a review
            </button>
          )}
          {(status === "review" || isReserved || (status === "archived" && !publishedVersion)) && (
            <button className="btn btn-sm" onClick={() => setAsking("draft")}>
              Back to a draft
            </button>
          )}
          {status !== "archived" && can(user, "problem:archive") && (
            <button className="btn btn-error btn-outline btn-sm" onClick={() => setAsking("archived")}>
              Archive
            </button>
          )}
        </div>
      </section>
      {asking && (
        <ConfirmDialog
          title={QUESTIONS[asking].title}
          confirm={QUESTIONS[asking].confirm}
          isDangerous={asking === "archived"}
          onConfirm={() => update((version) => changeProblemStatus(id, version, asking))}
          onClose={() => setAsking(null)}
        >
          <p>{!takesCode && asking === "published" ? "Everyone sees it at once. Old answers stay as they are." : QUESTIONS[asking].text}</p>
        </ConfirmDialog>
      )}
    </div>
  );
}

export default PublishTab;
