import { DIFFICULTIES } from "../constants/Difficulties";

function DifficultyChip({ difficulty }: { difficulty: string }) {
  const name = DIFFICULTIES.find(({ value }) => value === difficulty)?.name ?? difficulty;
  return <span className={`ws-chip ws-${difficulty}`}>{name}</span>;
}

export default DifficultyChip;
