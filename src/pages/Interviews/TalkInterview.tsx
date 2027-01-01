import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";

import type { Problem } from "../../api";
import { type Interview, interviewQuery } from "../../api/interviews";
import { useUser } from "../../api/session";
import Navbar from "../../components/Navbar";
import SiteBanner from "../../components/SiteBanner";
import Statement from "../../components/Statement";
import useAnswerDraft, { type Question } from "../../hooks/useAnswerDraft";
import InterviewBar from "../Description/InterviewBar";
import { Answering } from "../Questions/QuestionView";

/** A question to answer in writing against the clock, such as one of HR. The last answer ends the interview. */
function TalkInterview({ interview: loaded, problem, question }: { interview: Interview; problem: Problem; question: Question }) {
  const { data: interview = loaded } = useQuery(interviewQuery(useUser()?.id, loaded.id));
  const { id, isRunning, problems } = interview;
  const draft = useAnswerDraft(problem._id, question);
  const isSent = problems.some(({ problemId, attemptId }) => problemId === problem._id && attemptId);
  const next = problems.find(({ problemId, attemptId }) => problemId !== problem._id && !attemptId);
  return (
    <>
      <SiteBanner />
      <Navbar />
      <InterviewBar interview={interview} problemId={problem._id} />
      <main className="page page-text">
        <div className="card-box">
          <h1 className="mb-4">{problem.title}</h1>
          <Statement markdown={problem.description} />
          <hr className="my-5 border-[var(--line)]" />
          <Answering problem={problem} question={question} draft={draft} interviewId={id} canSend={isRunning && !isSent} />
          {isSent ? (
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <p className="mr-auto">Your answer was sent.</p>
              <Link className="btn btn-primary btn-sm" to={isRunning && next ? `/interviews/${id}/problems/${next.problemId}` : `/interviews/${id}`}>
                {isRunning && next ? "Next question" : "Back to the interview"}
              </Link>
            </div>
          ) : (
            isRunning && <p className="ws-muted mt-3 text-sm">You can send one answer. Then you see a model answer and a checklist.</p>
          )}
        </div>
      </main>
    </>
  );
}

export default TalkInterview;
