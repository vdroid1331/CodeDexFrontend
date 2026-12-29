import type { AdminProblem } from "codedex-shared/contracts";

/** Those whose reference solution can run. */
export const solvedLanguages = ({ content: { solutions, codeStubs } }: AdminProblem) =>
  solutions.map(({ language }) => language).filter((language) => codeStubs.some((stub) => stub.language === language));
