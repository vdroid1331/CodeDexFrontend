import type { SubmissionStatus } from "codedex-shared/contracts";

export const VERDICT_NAMES: Record<SubmissionStatus, string> = {
  PENDING: "Pending",
  RUNNING: "Running",
  AC: "Accepted",
  WA: "Wrong answer",
  TLE: "Time limit exceeded",
  MLE: "Memory limit exceeded",
  RE: "Runtime error",
  CE: "Compile error",
  IE: "Judge error, please try again",
};
