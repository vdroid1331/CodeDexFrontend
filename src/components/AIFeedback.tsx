import type { AIAllowance, AIFeedback as Feedback, SubmissionStatus } from "codedex-shared/contracts";
import { type ReactNode } from "react";

import useAIFeedback from "../hooks/useAIFeedback";
import UserText from "./UserText";

/** Who gets to see the code, and what it costs. `what` is what is sent, with "goes" or "go". */
export function AINote({ allowance: { sentTo, left, limit }, what = "Your code goes" }: { allowance: AIAllowance; what?: string }) {
  return (
    <p className="ws-muted mt-2 text-sm">
      {sentTo.length > 0
        ? `${what} to ${sentTo.join(" or ")}, who may use it to improve their models, so leave out anything private.`
        : "Test mode: the answers are made up, and nothing is sent anywhere."}
      {left !== undefined && ` ${left} of ${limit} AI requests left today.`}
    </p>
  );
}

/** Below every answer. */
export function AIDisclaimer({ model, note = "The verdict comes from the tests alone." }: { model?: string; note?: string }) {
  return <p className="ws-muted mt-3 text-xs">Written by an AI{model && ` (${model})`}, which can be wrong. {note}</p>;
}

export function AIWaiting({ what = "reading your code" }: { what?: string }) {
  return (
    <p role="status" className="flex items-center gap-3">
      <span className="ws-spinner" />
      The AI is {what}. This can take a minute…
    </p>
  );
}

function Part({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="mt-3">
      <h4 className="ws-label">{name}</h4>
      {children}
    </div>
  );
}

const SEVERITIES = { bug: "Bug", warning: "Warning", info: "Tip" };

function Answer({ feedback }: { feedback: Feedback }) {
  if (feedback.kind === "explain" && feedback.content) {
    const { summary, cause, line, nextStep } = feedback.content;
    return (
      <>
        <UserText markdown={summary} />
        <Part name={line ? `Why, in line ${line}` : "Why"}>
          <UserText markdown={cause} />
        </Part>
        <Part name="What to try next">
          <UserText markdown={nextStep} />
        </Part>
      </>
    );
  }
  if (feedback.kind === "review" && feedback.content) {
    const { timeComplexity, spaceComplexity, summary, issues, nextStep } = feedback.content;
    return (
      <>
        <UserText markdown={summary} />
        <div className="flex flex-wrap gap-x-8">
          <Part name="Time, estimated">
            <UserText markdown={timeComplexity} />
          </Part>
          <Part name="Extra space, estimated">
            <UserText markdown={spaceComplexity} />
          </Part>
        </div>
        {issues.length > 0 && (
          <Part name="Worth a look">
            <ul className="flex flex-col gap-2">
              {issues.map(({ line, severity, message }, i) => (
                <li key={i}>
                  <span className={`ws-chip ${severity === "bug" ? "ws-bad" : ""}`}>
                    {SEVERITIES[severity]}
                    {line && ` in line ${line}`}
                  </span>
                  <UserText markdown={message} />
                </li>
              ))}
            </ul>
          </Part>
        )}
        <Part name="What to learn next">
          <UserText markdown={nextStep} />
        </Part>
      </>
    );
  }
  return null;
}

/** Explains why a submission failed, or reviews one that was accepted. Shows nothing if there is no AI. */
function AIFeedback({ submissionId, status }: { submissionId: string; status: SubmissionStatus }) {
  const { allowance, isOn, feedback, ask, isBusy, error } = useAIFeedback({ submissionId });
  if (!isOn || !allowance || status === "IE") return null;
  const isAccepted = status === "AC";
  const name = isAccepted ? "Review my code" : "Explain my failure";
  const isDone = feedback?.status === "DONE";

  return (
    <section className="mt-5 border-t border-base-300 pt-4" aria-label="AI feedback">
      {isDone ? (
        <>
          <h3 className="mb-2 !text-base font-semibold">{isAccepted ? "Code review" : "Why it failed"}</h3>
          <Answer feedback={feedback} />
          <AIDisclaimer model={feedback.model} />
        </>
      ) : isBusy ? (
        <AIWaiting />
      ) : (
        <>
          <button className="btn btn-sm" disabled={allowance.left === 0} onClick={() => ask({ kind: isAccepted ? "review" : "explain", submissionId })}>
            {name}
          </button>
          {(error || feedback?.message) && (
            <p role="alert" className="ws-bad mt-2 text-sm">
              {error || feedback?.message}
            </p>
          )}
          <AINote allowance={allowance} />
        </>
      )}
    </section>
  );
}

export default AIFeedback;
