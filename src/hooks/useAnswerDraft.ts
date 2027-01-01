import type { Answer } from "codedex-shared/contracts";
import { useState } from "react";

import type { Problem } from "../api";
import { useUser } from "../api/session";
import { readSaved, save } from "../utils/storage";

export type Question = NonNullable<Problem["question"]>;

export const dayOf = (question: Question) => (question.type === "options" || question.type === "number" ? question.day : undefined);

/** What a user has answered so far. Long texts would be a pity to lose, so it is kept in this browser. */
export default function useAnswerDraft(problemId: string, question: Question) {
  const user = useUser();
  // It also survives logging in, unless the user gets other numbers then
  const day = dayOf(question);
  const key = `codedex.answer.${problemId}${day ? `.${day}.${user?.id ?? ""}` : ""}`;
  const [answer, setAnswer] = useState<Answer | null>(() => {
    const saved = readSaved(key) as Answer | null;
    if (saved?.type === question.type) return saved;
    return question.type === "design" ? { type: "design", texts: {}, estimates: question.estimates.map(() => null) } : null;
  });
  return {
    answer,
    change: (answer: Answer | null) => {
      setAnswer(answer);
      save(key, answer);
    },
    /** Once it was sent. It stays on the page */
    forget: () => save(key, null),
  };
}

export type AnswerDraft = ReturnType<typeof useAnswerDraft>;
