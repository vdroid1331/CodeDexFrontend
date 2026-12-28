import { VERDICT_NAMES } from "../constants/Verdicts";
import { SubmissionState } from "../hooks/useSubmission";

function SubmissionStatus({ state }: { state: SubmissionState }) {
  if (state.phase === "idle") return null;

  if (state.phase === "judging") {
    return (
      <div role="status" className="flex items-center gap-2 px-4 py-3">
        <span className="loading loading-spinner loading-sm" />
        {state.text}
      </div>
    );
  }

  if (state.phase === "error") {
    return (
      <div role="alert" className="px-4 py-3 text-error">
        {state.message}
      </div>
    );
  }

  const { status, passed, total, timeMs, message } = state.result;
  return (
    <div role="status" className="px-4 py-3">
      <div className={`font-bold ${status === "AC" ? "text-success" : "text-error"}`}>
        {VERDICT_NAMES[status]}
      </div>
      {status !== "CE" && status !== "IE" && (
        <div className="text-sm">
          {passed} of {total} tests passed, slowest {timeMs} ms
        </div>
      )}
      {message && (
        <pre className="mt-2 max-h-60 overflow-auto rounded bg-base-200 p-3 text-sm">
          {message}
        </pre>
      )}
    </div>
  );
}

export default SubmissionStatus;
