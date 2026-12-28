import type { Difficulty } from "codedex-shared/contracts";

export const DIFFICULTIES: { value: Difficulty; name: string; color: string }[] = [
  { value: "easy", name: "Easy", color: "text-success" },
  { value: "medium", name: "Medium", color: "text-warning" },
  { value: "hard", name: "Hard", color: "text-error" },
];
