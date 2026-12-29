import type { ContestPhase } from "codedex-shared/contracts";

const PHASES: Record<ContestPhase, { name: string; tone: string }> = {
  upcoming: { name: "Coming up", tone: "ws-medium" },
  running: { name: "Running", tone: "ws-easy" },
  finishing: { name: "Judging the rest", tone: "ws-medium" },
  finished: { name: "Over", tone: "" },
};

function PhaseChip({ phase }: { phase: ContestPhase }) {
  return <span className={`ws-chip ${PHASES[phase].tone}`}>{PHASES[phase].name}</span>;
}

export default PhaseChip;
