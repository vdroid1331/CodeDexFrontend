import type { AdminProblem, ProblemContent } from "codedex-shared/contracts";
import { useEffect, useState } from "react";

import { readSaved, save } from "../../../utils/storage";

type Draft = {
  content: ProblemContent;
  /** What was saved when the changes began, to notice when somebody else changes it */
  base: string;
};

/**
 * What was typed but not saved yet. It is also kept in the browser, so that leaving the page or a
 * reload loses nothing.
 */
export default function useDraft(problem: AdminProblem) {
  const key = `codedex.problemDraft.${problem.id}`;
  const saved = JSON.stringify(problem.content);
  const [draft, setDraft] = useState(() => readSaved(key) as Draft | null);

  useEffect(() => {
    const timer = setTimeout(() => save(key, draft), 300);
    return () => clearTimeout(timer);
  }, [key, draft]);

  const isChanged = draft !== null && JSON.stringify(draft.content) !== saved;
  return {
    content: draft?.content ?? problem.content,
    isChanged,
    /** Somebody else saved something in the meantime */
    isOutdated: isChanged && draft.base !== saved,
    /** Editors can call this late, so it always starts from the newest state. */
    change: (changes: (content: ProblemContent) => Partial<ProblemContent>) =>
      setDraft((draft) => {
        const content = draft?.content ?? problem.content;
        return { base: draft?.base ?? saved, content: { ...content, ...changes(content) } };
      }),
    discard: () => {
      setDraft(null);
      save(key, null);
    },
    /** Saving will replace what the other person did. */
    keepMine: () => setDraft((draft) => draft && { ...draft, base: saved }),
  };
}

export type DraftState = ReturnType<typeof useDraft>;
