import { MAX_AI_CODE_LENGTH } from "codedex-shared/contracts";
import { useState } from "react";
import { Link, useLocation } from "react-router";

import type { Problem } from "../../api";
import { useUser } from "../../api/session";
import { AIDisclaimer, AINote, AIWaiting } from "../../components/AIFeedback";
import { Loading } from "../../components/States";
import UserText from "../../components/UserText";
import useAIFeedback from "../../hooks/useAIFeedback";
import type { Solution } from "../../hooks/useSolution";
import { loginPath } from "../../utils/nextPath";

const LEVELS = [
  { name: "A nudge", field: "nudge" },
  { name: "The approach", field: "approach" },
  { name: "The key step", field: "keyStep" },
] as const;

/** How many of them the user opened. All three arrive together, because that costs one request instead of three. */
const opened = new Map<string, number>();

function Hints({ problem, solution: { language, code } }: { problem: Problem; solution: Solution }) {
  const user = useUser();
  const { pathname } = useLocation();
  const { allowance, isLoading, isOn, feedback, ask, isBusy, error } = useAIFeedback({ problemId: problem._id });
  const [, setClicks] = useState(0);

  if (user === null) {
    return (
      <p className="ws-muted">
        <Link className="link" to={loginPath(pathname)}>
          Log in
        </Link>{" "}
        to get hints for your code.
      </p>
    );
  }
  if (user === undefined || isLoading) return <Loading rows={2} />;
  if (!allowance || !isOn) return <p className="ws-muted">AI hints are not available right now.</p>;
  if (isBusy) return <AIWaiting />;

  const content = feedback?.kind === "hints" && feedback.status === "DONE" ? feedback.content : undefined;
  const count = (feedback && opened.get(feedback.id)) ?? 1;
  const isTooLong = code.length > MAX_AI_CODE_LENGTH;
  return (
    <section aria-label="Hints">
      {content && feedback ? (
        <>
          {LEVELS.slice(0, count).map(({ name, field }) => (
            <div key={field} className="mb-5">
              <h2 className="ws-label">{name}</h2>
              <UserText markdown={content[field]} />
            </div>
          ))}
          {count < LEVELS.length && (
            <button
              className="btn btn-sm"
              onClick={() => {
                opened.set(feedback.id, count + 1);
                setClicks((clicks) => clicks + 1);
              }}
            >
              Show {LEVELS[count].name.toLowerCase()}
            </button>
          )}
          <AIDisclaimer model={feedback.model} />
        </>
      ) : (
        <p className="mb-4">Stuck? Get three hints that fit your code. You open them one by one, and none of them gives away the whole solution.</p>
      )}
      <div className={content ? "mt-6 border-t border-base-300 pt-4" : ""}>
        <button
          className="btn btn-sm"
          disabled={!language || isTooLong || allowance.left === 0}
          onClick={() => language && ask({ kind: "hints", problemId: problem._id, language, code })}
        >
          {content ? "New hints for my current code" : "Get hints"}
        </button>
        {(error || feedback?.message || isTooLong) && (
          <p role="alert" className="ws-bad mt-2 text-sm">
            {isTooLong ? "Your code is too long for AI hints." : error || feedback?.message}
          </p>
        )}
        <AINote allowance={allowance} />
      </div>
    </section>
  );
}

export default Hints;
