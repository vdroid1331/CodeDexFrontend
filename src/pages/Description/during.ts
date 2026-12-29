import type { ReactNode } from "react";

/** What a problem is solved for, if not only for practice. */
export type During = {
  /** Sent with every run and submission */
  ids: { contestId?: string; interviewId?: string };
  /** Shown above the problem */
  bar: ReactNode;
  back: { to: string; name: string };
  /** In a contest and an interview, there is nothing that could help */
  hasHelp: boolean;
};
