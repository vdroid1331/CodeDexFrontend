import type { InterviewKind, LoopRound } from "codedex-shared/contracts";

import { plural } from "../../utils/format";

const PROBLEMS: Record<InterviewKind, [one: string, many: string]> = {
  coding: ["problem with code", "problems with code"],
  sql: ["SQL query", "SQL queries"],
  design: ["system to design", "systems to design"],
  talk: ["question to answer in writing", "questions to answer in writing"],
  page: ["page to build", "pages to build"],
};

/** "A, B or C" */
const either = (words: string[]) => (words.length > 1 ? `${words.slice(0, -1).join(", ")} or ${words.at(-1)}` : words[0]);

/** What a round asks, such as "2 problems with code, medium" and "20 questions: Aptitude, Logic". */
export function describeRound({ questions, problems }: LoopRound) {
  const count = questions?.reduce((sum, { count }) => sum + count, 0) ?? 0;
  const problemText =
    problems &&
    [plural(problems.count, ...PROBLEMS[problems.kind]), problems.difficulty, problems.tags && `about ${either(problems.tags)}`]
      .filter(Boolean)
      .join(", ");
  return [problemText, questions && `${plural(count, "question")}: ${questions.map(({ tag, count }) => `${count} ${tag}`).join(", ")}`].filter(Boolean) as string[];
}
