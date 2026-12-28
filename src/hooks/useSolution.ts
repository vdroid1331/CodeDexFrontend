import type { Language } from "codedex-shared/contracts";
import { useState } from "react";

import { Problem } from "../api";
import Languages from "../constants/Languages";
import { readSaved, save } from "../utils/storage";

const LANGUAGE_KEY = "codedex.language";

function readDrafts(key: string): Partial<Record<Language, string>> {
  const saved = readSaved(key);
  if (typeof saved !== "object" || saved === null) return {};
  return Object.fromEntries(Object.entries(saved).filter(([, code]) => typeof code === "string"));
}

/** The chosen language, and the user's code in each one. Both are kept after leaving the page. */
export default function useSolution(problem: Problem) {
  // Only languages this problem has driver code for can be judged
  const languages = Languages.filter(({ value }) =>
    problem.codeStubs.some((stub) => stub.language === value)
  );
  const draftsKey = `codedex.code.${problem._id}`;
  const [drafts, setDrafts] = useState(() => readDrafts(draftsKey));
  const [chosen, setChosen] = useState(() => readSaved(LANGUAGE_KEY));

  const current = languages.find(({ value }) => value === chosen) ?? languages[0];
  const language = current?.value;
  const stub = problem.codeStubs.find((stub) => stub.language === language)?.userSnippet ?? "";

  const saveDrafts = (next: typeof drafts) => {
    setDrafts(next);
    save(draftsKey, next);
  };

  return {
    languages,
    language,
    editorMode: current?.editorMode ?? "text",
    monacoLanguage: current?.monacoLanguage ?? "plaintext",
    code: (language && drafts[language]) ?? stub,
    isChanged: language !== undefined && drafts[language] !== undefined && drafts[language] !== stub,
    setLanguage: (value: string) => {
      setChosen(value);
      save(LANGUAGE_KEY, value);
    },
    setCode: (code: string) => language && saveDrafts({ ...drafts, [language]: code }),
    reset: () => language && saveDrafts({ ...drafts, [language]: undefined }),
  };
}

export type Solution = ReturnType<typeof useSolution>;
