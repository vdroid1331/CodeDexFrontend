import type { AssessmentSummary } from "codedex-shared/contracts";

import { DIFFICULTIES } from "../../constants/Difficulties";

/** Such as "Aptitude, easy". */
export function describeTest({ listTitle, tag, difficulty }: AssessmentSummary) {
  const level = DIFFICULTIES.find(({ value }) => value === difficulty)?.name.toLowerCase();
  return [listTitle, tag, level].filter(Boolean).join(", ").replace(/^./, (first) => first.toUpperCase()) || "Mixed questions";
}
