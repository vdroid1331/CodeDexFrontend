import { DESIGN_OPENER, INTERVIEW_OPENER, type InterviewChat, type InterviewKind } from "codedex-shared/contracts";
import type { ReactNode } from "react";

import UserText from "../../components/UserText";

function Said({ by, children }: { by: "Interviewer" | "You"; children: ReactNode }) {
  return (
    <li className={`chat-said ${by === "You" ? "chat-mine" : ""}`}>
      <span className="ws-label">{by}</span>
      {children}
    </li>
  );
}

/** What was said about one problem. It always starts with the same question, which costs nothing. */
function Conversation({ kind, messages }: { kind: InterviewKind; messages: InterviewChat["messages"] }) {
  return (
    <ol className="flex flex-col gap-3" aria-label="Conversation" aria-live="polite">
      <Said by="Interviewer">
        <p>{kind === "design" ? DESIGN_OPENER : INTERVIEW_OPENER}</p>
      </Said>
      {messages.flatMap(({ id, text, status, content }) => [
        <Said key={id} by="You">
          <p className="whitespace-pre-wrap">{text}</p>
        </Said>,
        ...(status === "FAILED"
          ? []
          : [
              <Said key={`${id}.reply`} by="Interviewer">
                {content ? (
                  <UserText markdown={content.reply} />
                ) : (
                  <p role="status" className="flex items-center gap-3">
                    <span className="ws-spinner" />
                    Thinking…
                  </p>
                )}
              </Said>,
            ]),
      ])}
    </ol>
  );
}

export default Conversation;
