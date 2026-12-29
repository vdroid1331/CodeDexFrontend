import { isTableLanguage, type SubmissionResult } from "codedex-shared/contracts";

import { VERDICT_NAMES } from "../constants/Verdicts";
import { formatMemory } from "../utils/format";
import ResultTable from "./ResultTable";

type VerdictOf = Pick<SubmissionResult, "status" | "language" | "passed" | "total" | "timeMs" | "memoryKb" | "message">;

/** The verdict, how far it got and what went wrong. */
export function Verdict({ result: { status, language, passed = 0, total = 0, timeMs, memoryKb, message } }: { result: VerdictOf }) {
  const hasRun = status !== "CE" && status !== "IE";
  const hasTables = isTableLanguage(language);
  const failed = message && hasRun ? readFailure(message) : null;
  return (
    <div role="status">
      <h2 className={`ws-verdict ${status === "AC" ? "ws-good" : "ws-bad"}`}>{VERDICT_NAMES[status]}</h2>
      {hasRun && (
        <>
          <p className="ws-muted mt-1 text-sm">
            {passed} of {total} tests passed · slowest {timeMs} ms{memoryKb !== undefined && ` · ${formatMemory(memoryKb)}`}
          </p>
          <div className="ws-bar" aria-hidden="true">
            <div
              className={status === "AC" ? "ws-bar-good" : "ws-bar-bad"}
              style={{ width: `${total ? (passed / total) * 100 : 0}%` }}
            />
          </div>
        </>
      )}
      {failed ? (
        <>
          <p className="ws-muted my-3 text-sm">{failed.title}</p>
          {failed.error && <Block name="Error" text={failed.error} tone="bad" />}
          {failed.input !== undefined && <Block name={hasTables ? "Tables" : "Input"} text={failed.input} />}
          {failed.actual !== undefined && <Output hasTables={hasTables} name="Your output" text={failed.actual} tone="bad" />}
          {failed.expected !== undefined && <Output hasTables={hasTables} name="Expected output" text={failed.expected} tone="good" />}
        </>
      ) : (
        message && <pre className={`ws-block mt-3 ${hasRun ? "" : "ws-bad"}`}>{message}</pre>
      )}
    </div>
  );
}

type BlockProps = { name: string; text: string; tone?: "good" | "bad" };

/** What a program printed, or the table that a solution found. */
export function Output({ hasTables, text, ...props }: BlockProps & { hasTables: boolean }) {
  return hasTables ? <ResultTable csv={text} {...props} /> : <Block text={text} {...props} />;
}

export function Block({ name, text, tone }: BlockProps) {
  return (
    <div className="mb-3">
      <div className="ws-label">{name}</div>
      <pre className={`ws-block ${tone ? `ws-${tone}` : ""}`}>{text || <span className="ws-muted">(empty)</span>}</pre>
    </div>
  );
}

type Failure = { title: string; error?: string; input?: string; expected?: string; actual?: string };

/**
 * Splits the evaluator's message, see describeFailure there. The first line says what happened. For
 * sample tests, the error, the input, the expected output and the user's output can follow.
 */
function readFailure(message: string): Failure {
  const wrong = message.match(/^(.*)\n\nInput:\n([\s\S]*?)\n\nExpected:\n([\s\S]*?)\n\nYour output:\n?([\s\S]*)$/);
  if (wrong) return { title: wrong[1], input: wrong[2], expected: wrong[3], actual: wrong[4] };
  const [title, ...rest] = message.split("\n\n");
  const details = rest.join("\n\n");
  const input = details.match(/^(?:([\s\S]*)\n\n)?Input:\n([\s\S]*)$/);
  return input ? { title, error: input[1], input: input[2] } : { title, error: details };
}
