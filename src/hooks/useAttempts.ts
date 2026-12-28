import type { SubmissionResult } from "codedex-shared/contracts";
import { useEffect, useState } from "react";

import Languages from "../constants/Languages";
import type { SubmissionState } from "./useSubmission";

export type Attempt = { result: SubmissionResult; languageName: string; time: string };

/** What was judged since the page was opened, newest first. */
export default function useAttempts(state: SubmissionState) {
  const [attempts, setAttempts] = useState<Attempt[]>([]);

  useEffect(() => {
    if (state.phase !== "done") return;
    const { result } = state;
    const languageName = Languages.find(({ value }) => value === result.language)?.languageName ?? result.language;
    const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    setAttempts((earlier) =>
      earlier.some((attempt) => attempt.result.submissionId === result.submissionId)
        ? earlier
        : [{ result, languageName, time }, ...earlier]
    );
  }, [state]);

  return attempts;
}
