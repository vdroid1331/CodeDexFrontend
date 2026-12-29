import { type Language, PAIR_DOCUMENT } from "codedex-shared/contracts";
import { useCallback, useSyncExternalStore } from "react";

import type { Problem } from "../api";
import type { Pair } from "./usePairRoom";
import { languagesOf, type Solution } from "./useSolution";

/** Like useSolution, but the code and the language belong to a room. */
export default function usePairSolution(problem: Problem, pair: Pair): Solution {
  const { doc, roomId } = pair;
  const languages = languagesOf(problem);
  const subscribe = useCallback(
    (listener: () => void) => {
      doc.on("update", listener);
      return () => doc.off("update", listener);
    },
    [doc]
  );
  const chosen = useSyncExternalStore(subscribe, () => doc.getMap(PAIR_DOCUMENT.room).get("language"));
  const current = languages.find(({ value }) => value === chosen) ?? languages[0];
  const language: Language | undefined = current?.value;
  const code = useSyncExternalStore(subscribe, () => (language ? pair.textOf(language).toString() : ""));
  const stub = problem.codeStubs.find((stub) => stub.language === language)?.userSnippet ?? "";

  return {
    loaded: null,
    path: `pair.${roomId}`,
    languages,
    language,
    editorMode: current?.editorMode ?? "text",
    monacoLanguage: current?.monacoLanguage ?? "plaintext",
    code,
    isChanged: code !== stub,
    setLanguage: (value) => doc.getMap(PAIR_DOCUMENT.room).set("language", value),
    setCode: () => {}, // the editor writes into the document
    reset: () => {
      if (!language) return;
      const text = pair.textOf(language);
      doc.transact(() => {
        text.delete(0, text.length);
        text.insert(0, stub);
      });
    },
  };
}
