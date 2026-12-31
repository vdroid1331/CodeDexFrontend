import type { Answer, SaveAnswer } from "codedex-shared/contracts";
import { useCallback, useEffect, useRef, useState } from "react";

import { type Assessment, saveAnswer } from "../api/questions";
import errorMessage from "../utils/errorMessage";

type Given = { answer: Answer | null; isFlagged: boolean };

const SAVE_DELAY_MS = 400;

/** The answers of a running test. Each change is saved a moment later, one after the other. */
export default function useTestAnswers({ id, questions }: Assessment) {
  const [given, setGiven] = useState(() => new Map(questions.map(({ problemId, answer, isFlagged }): [string, Given] => [problemId, { answer: answer ?? null, isFlagged }])));
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const waiting = useRef(new Map<string, SaveAnswer>());
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const saving = useRef<Promise<void>>(Promise.resolve());

  /** Sends what isn't saved yet. Throws if that doesn't work, and keeps it for the next time. */
  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const next = saving.current
      .catch(() => {})
      .then(async () => {
        for (const [problemId, answer] of waiting.current) {
          await saveAnswer(id, answer);
          // Unless it was changed while it was sent
          if (waiting.current.get(problemId) === answer) waiting.current.delete(problemId);
        }
        setError("");
        setIsSaving(waiting.current.size > 0);
      });
    saving.current = next;
    next.catch((error) => setError(errorMessage(error)));
    return next;
  }, [id]);

  const change = (problemId: string, changes: Partial<Given>) => {
    const next = { ...given.get(problemId)!, ...changes };
    setGiven(new Map(given).set(problemId, next));
    waiting.current.set(problemId, { problemId, ...next });
    setIsSaving(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => flush().catch(() => {}), SAVE_DELAY_MS);
  };

  useEffect(() => {
    // The page can close before the delay is over
    const save = () => void (waiting.current.size > 0 && flush().catch(() => {}));
    window.addEventListener("pagehide", save);
    return () => {
      window.removeEventListener("pagehide", save);
      save();
    };
  }, [flush]);

  return { given, change, flush, isSaving, error };
}
