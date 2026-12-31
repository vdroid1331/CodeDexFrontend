import type { ProblemProgress } from "codedex-shared/contracts";

import Icon from "./Icon";

/** In front of a problem: how far the user has come with it. */
function ProgressMark({ progress }: { progress?: ProblemProgress }) {
  if (progress === "attempted") {
    return (
      <span className="ws-warn" title="Attempted">
        <span className="ws-dot m-0" />
        <span className="sr-only">Attempted</span>
      </span>
    );
  }
  if (progress !== "solved" && progress !== "done") return null;
  const name = progress === "solved" ? "Solved" : "Done"; // nobody judges written answers
  return (
    <span className="ws-good" title={name}>
      <Icon name="solved" />
      <span className="sr-only">{name}</span>
    </span>
  );
}

export default ProgressMark;
