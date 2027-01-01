import { useQuery } from "@tanstack/react-query";
import { MAX_AI_CODE_LENGTH, MAX_INTERVIEW_MESSAGE_LENGTH, type Language } from "codedex-shared/contracts";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Link } from "react-router";

import { interviewQuery } from "../../api/interviews";
import { useUser } from "../../api/session";
import { AINote } from "../../components/AIFeedback";
import { Loading } from "../../components/States";
import useInterviewChat from "../../hooks/useInterviewChat";
import { plural } from "../../utils/format";
import Conversation from "./Conversation";

/** What was written but not sent, because reading the problem closes this tab. */
const drafts = new Map<string, string>();

type InterviewerProps = {
  interviewId: string;
  problemId: string;
  /** The code so far. About system design, it is the design as text, without a language */
  solution: { language?: Language; code: string };
};

/** An AI that asks about the user's ideas and code, as an interviewer would. It gives no solutions. */
function Interviewer({ interviewId, problemId, solution: { language, code } }: InterviewerProps) {
  const { data: interview } = useQuery(interviewQuery(useUser()?.id, interviewId));
  const { allowance, chat, say, isBusy, error } = useInterviewChat(interviewId);
  const draftKey = `${interviewId}.${problemId}`;
  const [text, setText] = useState(drafts.get(draftKey) ?? "");
  const write = (value: string) => {
    drafts.set(draftKey, value);
    setText(value);
  };

  const messages = chat?.messages.filter((message) => message.problemId === problemId) ?? [];
  const last = messages.at(-1);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (last) end.current?.scrollIntoView({ block: "nearest" });
  }, [last?.id, last?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!allowance || !interview || (!chat && !error)) return <Loading rows={2} />;
  const isDesign = interview.kind === "design";
  const work = isDesign ? "design" : "code";
  if (!interview.isRunning) {
    return (
      <>
        <Conversation kind={interview.kind} messages={messages} />
        <p className="mt-5">
          This interview is over.{" "}
          <Link className="link" to={`/interviews/${interviewId}`}>
            See how it went
          </Link>
        </p>
      </>
    );
  }

  const isPaid = chat?.messages.some(({ status }) => status === "DONE") ?? false;
  const hasNone = !isPaid && allowance.left === 0;
  const isTooLong = code.length > MAX_AI_CODE_LENGTH;
  const canSend = (isDesign || language !== undefined) && !isBusy && !hasNone && !isTooLong && chat !== undefined && chat.left > 0;
  const send = async (words: string) => {
    if (!canSend || !words.trim()) return false;
    return say({ problemId, language, code, text: words });
  };
  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (await send(text)) write("");
  };

  return (
    <section aria-label="Interviewer">
      <Conversation kind={interview.kind} messages={messages} />
      {last?.status === "FAILED" && (
        <p role="alert" className="ws-bad mt-3 text-sm">
          {last.message}{" "}
          <button className="link" disabled={!canSend} onClick={() => send(last.text)}>
            Send it again
          </button>
        </p>
      )}
      <form className="mt-4 flex flex-col gap-2" onSubmit={submit}>
        <textarea
          className="textarea textarea-bordered w-full !font-sans"
          rows={3}
          aria-label="Your message"
          placeholder={isDesign ? "Ask what it has to do, or explain your design" : "Explain your idea, or ask about the problem"}
          maxLength={MAX_INTERVIEW_MESSAGE_LENGTH}
          value={text}
          onChange={(e) => write(e.target.value)}
          onKeyDown={(e) => {
            // Not while a letter is being put together, such as in Japanese
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
        />
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn btn-primary btn-sm" disabled={!canSend || !text.trim()}>
            Send
          </button>
          <button type="button" className="btn btn-sm" disabled={!canSend || !code.trim()} onClick={() => send(`Here is my ${work}. What would you ask me about it?`)}>
            Ask me about my {work}
          </button>
          {chat && <span className="ws-muted ml-auto text-sm">{plural(chat.left, "message")} left</span>}
        </div>
      </form>
      {(error || isTooLong) && (
        <p role="alert" className="ws-bad mt-2 text-sm">
          {isTooLong ? `Your ${work} is too long for the interviewer.` : error}
        </p>
      )}
      <AINote allowance={isPaid ? { ...allowance, left: undefined } : allowance} what={`What you say and your ${work} go`} />
      <p className="ws-muted mt-1 text-sm">{!isPaid && allowance.left !== undefined && "The whole interview counts as one request. "}{isDesign ? "It can be wrong, and sees only the names and arrows of your drawing." : "It can be wrong, and only the tests decide whether your code is right."}</p>
      <div ref={end} />
    </section>
  );
}

export default Interviewer;
