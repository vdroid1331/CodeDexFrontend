import type { CreateProjectRun, ProjectRunResult } from "codedex-shared/contracts";

import { requestAsUser } from ".";
import { SUBMISSION_SERVICE_URL } from "./config";
import { ApiError } from "./http";

const URL = `${SUBMISSION_SERVICE_URL}/api/v1/project-runs`;
const ASK_EVERY_MS = 700;
/** A run that was left is still going for a while, and there is only one at a time */
const TRY_EVERY_MS = 3000;
const MAX_MS = 180_000;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Runs the saved files in the sandbox of the judge. Returns null if nobody waits for it any more. */
export default async function runProject(body: CreateProjectRun, signal: AbortSignal): Promise<ProjectRunResult | null> {
  const end = Date.now() + MAX_MS;
  let runId: string | undefined;
  while (!signal.aborted) {
    if (Date.now() > end) throw new Error("The judge is busy. Try it again in a moment.");
    if (runId) {
      const result: ProjectRunResult = await requestAsUser(`${URL}/${runId}`);
      if (result.status === "IE") throw new Error(result.message);
      if (result.status === "DONE") return signal.aborted ? null : result;
      await wait(ASK_EVERY_MS);
      continue;
    }
    try {
      ({ runId } = await requestAsUser<ProjectRunResult>(URL, body));
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 409) throw error;
      await wait(TRY_EVERY_MS);
    }
  }
  return null;
}
