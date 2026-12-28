import { VERDICT_NAMES } from "../constants/Verdicts";
import type { RunState } from "../hooks/useRun";

/** What a run printed, for the console of the classic view. */
function RunText({ state }: { state: RunState }) {
  if (state.phase === "idle") return <p>Run your code to see its output here.</p>;
  if (state.phase === "judging") return <p role="status">{state.text}</p>;
  if (state.phase === "error") return <p role="alert">{state.message}</p>;

  const { status, message, cases } = state.result;
  const blocks =
    status === "DONE"
      ? cases.map(({ verdict, input, output, expected, error }, i) => {
          const title = `Case ${i + 1}${verdict ? `: ${VERDICT_NAMES[verdict]}` : ""}`;
          const parts = [`Input:\n${input}`, `Output:\n${output}`];
          if (expected !== undefined) parts.push(`Expected:\n${expected}`);
          if (error) parts.push(`stderr:\n${error}`);
          return { title, text: parts.map((part) => part.trimEnd()).join("\n\n") };
        })
      : [{ title: VERDICT_NAMES[status], text: message }];

  return (
    <div role="status" className="max-h-80 overflow-auto">
      {blocks.map(({ title, text }) => (
        <div key={title} className="mb-3">
          <div className="font-bold">{title}</div>
          <pre className="whitespace-pre-wrap rounded bg-neutral p-3 text-sm text-white">{text}</pre>
        </div>
      ))}
    </div>
  );
}

export default RunText;
