import { designToText } from "codedex-shared/contracts";

import type { Problem } from "../../api";
import type { Interview } from "../../api/interviews";
import Navbar from "../../components/Navbar";
import SiteBanner from "../../components/SiteBanner";
import Statement from "../../components/Statement";
import useAnswerDraft, { type Question } from "../../hooks/useAnswerDraft";
import InterviewBar from "../Description/InterviewBar";
import { Answering } from "../Questions/QuestionView";
import Interviewer from "./Interviewer";

/** Designing a system against the clock, with the interviewer next to it. Sending the answer ends the interview. */
function DesignInterview({ interview, problem, question }: { interview: Interview; problem: Problem; question: Extract<Question, { type: "design" }> }) {
  // The same as on the page of the problem, so that nothing is lost when the time is over
  const draft = useAnswerDraft(problem._id, question);
  const code = draft.answer?.type === "design" ? designToText(draft.answer, question.estimates) : "";
  return (
    <>
      <SiteBanner />
      <Navbar />
      <InterviewBar interview={interview} problemId={problem._id} />
      <main className="page design-interview">
        <div className="card-box min-w-0">
          <h1 className="mb-4">{problem.title}</h1>
          <Statement markdown={problem.description} />
          <hr className="my-5 border-[var(--line)]" />
          <Answering problem={problem} question={question} draft={draft} interviewId={interview.id} canSend={interview.isRunning} />
          {interview.isRunning && <p className="ws-muted mt-3 text-sm">Sending it ends the interview. Then you see a model answer and a checklist.</p>}
        </div>
        <aside className="card-box min-w-0">
          <h2 className="mb-3">Interviewer</h2>
          <Interviewer interviewId={interview.id} problemId={problem._id} solution={{ code }} />
        </aside>
      </main>
    </>
  );
}

export default DesignInterview;
