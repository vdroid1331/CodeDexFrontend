import type { Language } from "codedex-shared/contracts";

type Given = { problemId: string; language: Language; code: string };

let given: Given | null = null;

/** Gives code to the editor of a problem. Go to the page of the problem right after. */
export function giveCode(code: Given) {
  given = code;
}

/** The code given to this problem. Not in the address or the history, or going back would replace newer code. */
export const peekCode = (problemId: string) => (given?.problemId === problemId ? given : null);

/** Once an editor has it, so that it is used only once. */
export function forgetCode() {
  given = null;
}
