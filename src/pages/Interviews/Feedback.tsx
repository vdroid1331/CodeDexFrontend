import { RUBRIC_AREAS, type Rubric } from "codedex-shared/contracts";

import type { Interview } from "../../api/interviews";
import { AIDisclaimer, AINote, AIWaiting } from "../../components/AIFeedback";
import UserText from "../../components/UserText";
import useAIFeedback from "../../hooks/useAIFeedback";
import useInterviewChat from "../../hooks/useInterviewChat";
import Conversation from "./Conversation";

const AREA_NAMES = { understanding: "Understanding the problem", problemSolving: "Finding a solution", coding: "Writing code", communication: "Explaining yourself" };
const DESIGN_AREA_NAMES = { understanding: "Asking and estimating", problemSolving: "Finding a design", coding: "Going into detail", communication: "Leading the conversation" };

function Points({ name, points }: { name: string; points: string[] }) {
  if (points.length === 0) return null;
  return (
    <div>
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

function Scores({ rubric, names }: { rubric: Rubric; names: typeof AREA_NAMES }) {
  return (
    <dl className="grid gap-4 sm:grid-cols-2">
      {RUBRIC_AREAS.map((area) => {
        const { score, comment } = rubric[area];
        return (
          <div key={area}>
            <dt className="flex items-baseline justify-between gap-3 font-semibold">
              {names[area]}
              <span className="flex-none tabular-nums">{score === null ? <span className="ws-muted font-normal">No score</span> : `${score} of 5`}</span>
            </dt>
            <dd>
              {score !== null && (
                <span className="rubric-bar" aria-hidden="true">
                  <span style={{ width: `${score * 20}%` }} />
                </span>
              )}
              <UserText markdown={comment} />
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

/** After an interview: what the AI interviewer thinks of it, and what was said. Shows nothing if there is no AI. */
function Feedback({ interview: { id, kind, problems, waiting } }: { interview: Interview }) {
  const { isOn, allowance, chat } = useInterviewChat(id);
  const { feedback, ask, isBusy, error } = useAIFeedback({ interviewId: id });
  const isDesign = kind === "design";
  if (!isOn || !allowance || !chat) return null;
  if (!chat.messages.some(({ status }) => status === "DONE")) {
    return <p className="ws-muted mb-5 text-sm">In your next interview, talk to the AI interviewer next to each problem. Then you get feedback here on how you explain and solve things.</p>;
  }
  const rubric = feedback?.kind === "rubric" && feedback.status === "DONE" ? feedback.content : undefined;
  return (
    <section className="card-box mb-5 flex flex-col gap-4" aria-label="Interviewer's feedback">
      <h2>How you did in the conversation</h2>
      {rubric ? (
        <>
          <UserText markdown={rubric.summary} />
          <Scores rubric={rubric} names={isDesign ? DESIGN_AREA_NAMES : AREA_NAMES} />
          <Points name="What went well" points={rubric.strengths} />
          <Points name="For your next interview" points={rubric.improvements} />
          <AIDisclaimer model={feedback?.model} note={isDesign ? "Another interviewer may see it differently." : "It doesn't change your score, which comes from the tests."} />
        </>
      ) : isBusy ? (
        <AIWaiting what="thinking about your interview" />
      ) : (
        <div>
          <button className="btn btn-primary btn-sm" disabled={waiting > 0} onClick={() => ask({ kind: "rubric", interviewId: id })}>
            Get feedback
          </button>
          {(error || feedback?.message) && (
            <p role="alert" className="ws-bad mt-2 text-sm">
              {error || feedback?.message}
            </p>
          )}
          <AINote allowance={{ ...allowance, left: undefined }} what={`What you said and your ${isDesign ? "design" : "code"} go`} />
        </div>
      )}
      {problems.map(({ problemId, title }) => {
        const messages = chat.messages.filter((message) => message.problemId === problemId);
        return (
          messages.length > 0 && (
            <details key={problemId}>
              <summary className="cursor-pointer font-semibold">What you said about {title}</summary>
              <div className="mt-3">
                <Conversation kind={kind} messages={messages} />
              </div>
            </details>
          )
        );
      })}
    </section>
  );
}

export default Feedback;
