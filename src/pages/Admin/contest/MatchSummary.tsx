import { AIDisclaimer, AIWaiting } from "../../../components/AIFeedback";
import UserText from "../../../components/UserText";
import useAIFeedback from "../../../hooks/useAIFeedback";
import { AskButton } from "../AIParts";

function Points({ name, points }: { name: string; points: string[] }) {
  return (
    <div>
      <h3 className="ws-label">{name}</h3>
      {points.length > 0 ? (
        <ul className="list-disc pl-5">
          {points.map((point, i) => (
            <li key={i}>
              <UserText markdown={point} />
            </li>
          ))}
        </ul>
      ) : (
        <p>Nothing special</p>
      )}
    </div>
  );
}

/** Helps to compare two solutions. It says nothing about who did what, and decides nothing. */
function MatchSummary({ contestId, matchId }: { contestId: string; matchId: string }) {
  const ai = useAIFeedback({ matchId });
  const { isOn, feedback, isBusy, ask } = ai;
  if (!isOn) return null;
  const summary = feedback?.kind === "match" && feedback.status === "DONE" ? feedback.content : undefined;
  return (
    <section className="card-box mb-5 flex flex-col gap-3" aria-label="AI summary">
      <h2>What they have in common</h2>
      {summary ? (
        <>
          <UserText markdown={summary.summary} />
          <div className="admin-pair">
            <Points name="Alike" points={summary.alike} />
            <Points name="Different" points={summary.different} />
          </div>
          <div>
            <h3 className="ws-label">If nobody copied</h3>
            <UserText markdown={summary.innocent} />
          </div>
          <AIDisclaimer model={feedback?.model} note="The first solution is the one on the left. What it means is up to you." />
        </>
      ) : isBusy ? (
        <AIWaiting what="comparing them" />
      ) : (
        <AskButton ai={ai} sends="The statement and both solutions go, without names," onAsk={() => ask({ kind: "match", contestId, matchId })}>
          Compare them with AI
        </AskButton>
      )}
    </section>
  );
}

export default MatchSummary;
