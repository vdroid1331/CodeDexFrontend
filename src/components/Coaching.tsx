import type { AskAI, FindAI } from "codedex-shared/contracts";
import { type ReactNode } from "react";

import useAIFeedback from "../hooks/useAIFeedback";
import { AIDisclaimer, AINote, AIWaiting } from "./AIFeedback";
import UserText from "./UserText";

type CoachingProps = {
  about: FindAI;
  question: AskAI;
  /** What is sent, with "goes" or "go" */
  what: string;
  /** Why it can't be asked now, such as when something isn't saved */
  blocked?: string;
};

function Points({ name, points }: { name: string; points: string[] }) {
  if (points.length === 0) return null;
  return (
    <div className="mt-3">
      <h3 className="ws-label">{name}</h3>
      <ul className="list-disc pl-5">
        {points.map((point, i) => (
          <li key={i}>
            <UserText markdown={point} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** What an AI would improve in a written answer or a story. Nothing is sent before the user asks. Shows nothing if there is no AI. */
function Coaching({ about, question, what, blocked }: CoachingProps) {
  const { allowance, isOn, feedback, ask, isBusy, error } = useAIFeedback(about);
  if (!isOn || !allowance) return null;
  const content = feedback && (feedback.kind === "answer" || feedback.kind === "story") ? feedback.content : undefined;
  const problem = error || feedback?.message;

  let result: ReactNode = null;
  if (isBusy) result = <AIWaiting what="reading your text" />;
  else if (content) {
    result = (
      <>
        <UserText markdown={content.summary} />
        <Points name="What works" points={content.strengths} />
        <Points name="What to improve" points={content.improvements} />
        <Points name="What they may ask next" points={content.questions} />
        <AIDisclaimer model={feedback?.model} note="Only you know what really happened." />
      </>
    );
  }
  return (
    <section className="border-t border-base-300 pt-4" aria-label="AI feedback">
      <h2 className="mb-2">AI feedback</h2>
      {result}
      {/* A story can change, and then there is something new to say */}
      {!isBusy && (!content || question.kind === "story") && (
        <div className={content ? "mt-4" : ""}>
          <button type="button" className="btn btn-sm" disabled={allowance.left === 0 || blocked !== undefined} onClick={() => ask(question)}>
            {content ? "Ask again" : "Ask for feedback"}
          </button>
          {blocked && <span className="ws-muted ml-3 text-sm">{blocked}</span>}
          {problem && (
            <p role="alert" className="ws-bad mt-2 text-sm">
              {problem}
            </p>
          )}
          <AINote allowance={allowance} what={what} />
        </div>
      )}
    </section>
  );
}

export default Coaching;
