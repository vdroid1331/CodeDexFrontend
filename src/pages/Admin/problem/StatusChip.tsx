import type { ProblemStatus } from "codedex-shared/contracts";

// eslint-disable-next-line react-refresh/only-export-components
export const STATUS_NAMES: Record<ProblemStatus, string> = { draft: "Draft", review: "In review", reserved: "Reserved", published: "Published", archived: "Archived" };
const TONES: Record<ProblemStatus, string> = { draft: "", review: "ws-medium", reserved: "ws-medium", published: "ws-easy", archived: "" };

function StatusChip({ status }: { status: ProblemStatus }) {
  return <span className={`ws-chip ${TONES[status]}`}>{STATUS_NAMES[status]}</span>;
}

export default StatusChip;
