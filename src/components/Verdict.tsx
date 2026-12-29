import type { SubmissionResult } from "codedex-shared/contracts";

import { VERDICT_NAMES } from "../constants/Verdicts";
import { formatMemory } from "../utils/format";
import ResultTable from "./ResultTable";

type VerdictOf = Pick<SubmissionResult, "status" | "language" | "passed" | "total" | "timeMs" | "memoryKb" | "message">;

/** The verdict, how far it got and what went wrong. */
export function Verdict({ result: { status, language, passed = 0, total = 0, timeMs, memoryKb, message } }: { result: VerdictOf }) {
  const hasRun = status !== "CE" && status !== "IE";
  const isSql = language === "SQL";
  const failed = message ? readWrongAnswer(message) : null;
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
          <Block name="Input" text={failed.input} />
          <Output isSql={isSql} name="Your output" text={failed.actual} tone="bad" />
          <Output isSql={isSql} name="Expected output" text={failed.expected} tone="good" />
        </>
      ) : (
        message && <pre className={`ws-block mt-3 ${hasRun ? "" : "ws-bad"}`}>{message}</pre>
      )}
    </div>
  );
}

type BlockProps = { name: string; text: string; tone?: "good" | "bad" };

/** What a program printed, or the table that a query found. */
export function Output({ isSql, text, ...props }: BlockProps & { isSql: boolean }) {
  return isSql ? <ResultTable csv={text} {...props} /> : <Block text={text} {...props} />;
}

export function Block({ name, text, tone }: BlockProps) {
  return (
    <div className="mb-3">
      <div className="ws-label">{name}</div>
      <pre className={`ws-block ${tone ? `ws-${tone}` : ""}`}>{text || <span className="ws-muted">(empty)</span>}</pre>
    </div>
  );
}

/** Splits the evaluator's message for a wrong answer on a sample test, see describeFailure there. */
function readWrongAnswer(message: string) {
  const match = message.match(/^(.*)\n\nInput:\n([\s\S]*?)\n\nExpected:\n([\s\S]*?)\n\nYour output:\n?([\s\S]*)$/);
  return match && { title: match[1], input: match[2], expected: match[3], actual: match[4] };
}
