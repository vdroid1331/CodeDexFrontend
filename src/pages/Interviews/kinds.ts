import type { InterviewKind } from "codedex-shared/contracts";

export const KIND_NAMES: Record<InterviewKind, string> = {
  coding: "Coding interview",
  sql: "SQL interview",
  design: "System design interview",
  talk: "Interview about you",
  page: "Frontend interview",
};

/** The AI interviewer knows code and designs, but sees neither pages nor what is written in a talk. */
export const hasInterviewer = (kind: InterviewKind) => kind !== "talk" && kind !== "page";
/** Nothing judges these, so they are only sent. */
export const isOnlySent = (kind: InterviewKind) => kind === "design" || kind === "talk";

/** A round of a loop belongs to its loop. */
export const backFrom = (loopRunId: string | undefined, others: { to: string; name: string }) => (loopRunId ? { to: `/loops/runs/${loopRunId}`, name: "Back to the loop" } : others);
