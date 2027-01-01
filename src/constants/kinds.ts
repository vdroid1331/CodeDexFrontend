import type { ProblemKind } from "codedex-shared/contracts";

/** What users answer a problem with. */
export const KINDS: { value: ProblemKind; name: string; chip?: string }[] = [
  { value: "code", name: "Coding problems" },
  { value: "choice", name: "Quiz questions", chip: "Quiz" },
  { value: "written", name: "Written answers", chip: "Written" },
  { value: "page", name: "Pages in the browser", chip: "Page" },
];
