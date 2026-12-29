import type { Language } from "codedex-shared/contracts";
import { useEffect, useState } from "react";

import { Problem } from "../api";
import Languages from "../constants/Languages";
import { forgetCode, peekCode } from "../utils/handOver";
import { readSaved, save } from "../utils/storage";

const LANGUAGE_KEY = "codedex.language";

function readDrafts(key: string): Partial<Record<Language, string>> {
  const saved = readSaved(key);
  if (typeof saved !== "object" || saved === null) return {};
  return Object.fromEntries(Object.entries(saved).filter(([, code]) => typeof code === "string"));
}

/** Only languages this problem has driver code for can be judged. */
export const languagesOf = ({ codeStubs }: Problem) => Languages.filter(({ value }) => codeStubs.some((stub) => stub.language === value));

/**
 * The chosen language, and the user's code in each one. Both are kept after leaving the page.
 * With `draftsOf`, such as an interview, it starts without the code from elsewhere.
 */
export default function useSolution(problem: Problem, draftsOf?: string) {
  const languages = languagesOf(problem);
  const draftsKey = `codedex.code.${draftsOf ? `${draftsOf}.` : ""}${problem._id}`;
  // An earlier submission that was opened to submit it again. From the very first render on, because
  // the editor would miss a change while it starts
  const [given] = useState(() => peekCode(problem._id));
  const [saved] = useState(() => readDrafts(draftsKey));
  const [drafts, setDrafts] = useState(() => (given ? { ...saved, [given.language]: given.code } : saved));
  const [chosen, setChosen] = useState(() => given?.language ?? readSaved(LANGUAGE_KEY));
  const [isLoaded, setIsLoaded] = useState(given !== null);
  const replaced = given && saved[given.language] !== given.code ? saved[given.language] : undefined;

  const current = languages.find(({ value }) => value === chosen) ?? languages[0];
  const language = current?.value;
  const stub = problem.codeStubs.find((stub) => stub.language === language)?.userSnippet ?? "";

  useEffect(() => {
    if (!given) return;
    forgetCode();
    save(draftsKey, { ...saved, [given.language]: given.code });
    save(LANGUAGE_KEY, given.language);
  }, [given, saved, draftsKey]);

  const saveDrafts = (next: typeof drafts) => {
    setDrafts(next);
    save(draftsKey, next);
  };

  return {
    /** Set while the editor starts with the code of an earlier submission */
    loaded:
      given && isLoaded
        ? {
            canUndo: replaced !== undefined,
            undo: () => {
              saveDrafts({ ...drafts, [given.language]: replaced });
              setIsLoaded(false);
            },
            dismiss: () => setIsLoaded(false),
          }
        : null,
    /** Where the editor keeps this code, together with the language */
    path: draftsKey,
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
    setCode: (code: string) => void (language && saveDrafts({ ...drafts, [language]: code })),
    reset: () => void (language && saveDrafts({ ...drafts, [language]: undefined })),
  };
}

type Loaded = { canUndo: boolean; undo: () => void; dismiss: () => void };
export type Solution = Omit<ReturnType<typeof useSolution>, "loaded"> & { loaded: Loaded | null };
