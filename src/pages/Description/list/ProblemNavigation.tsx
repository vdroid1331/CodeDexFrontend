import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";

import { fetchRandomProblem, type Problem, type ProblemSummary } from "../../../api";
import { neighborsQuery } from "../../../api/queries";
import { useUser } from "../../../api/session";
import Icon, { type IconName } from "../../../components/Icon";
import errorMessage from "../../../utils/errorMessage";
import problemName from "../../../utils/problemName";
import problemPath from "../../../utils/problemPath";
import ProblemDrawer from "./ProblemDrawer";
import useListFilters from "./useListFilters";

const IS_MAC = /Mac|iPhone|iPad/.test(navigator.userAgent);
const SHORTCUT = IS_MAC ? "⌘ ]" : "Ctrl ]";

function NeighborLink({ name, icon, problem }: { name: string; icon: IconName; problem?: ProblemSummary | null }) {
  if (!problem) {
    return (
      <button className="ws-group-button" disabled aria-label={name}>
        <Icon name={icon} />
      </button>
    );
  }
  return (
    <Link className="ws-group-button" to={problemPath(problem)} aria-label={name} title={`${name}: ${problemName(problem)}`}>
      <Icon name={icon} />
    </Link>
  );
}

/** Opens the list of problems next to this one, and leads to the previous, the next or any other problem of that list. */
function ProblemNavigation({ problem }: { problem: Problem }) {
  const user = useUser();
  const navigate = useNavigate();
  const [filters, changeFilters] = useListFilters();
  const [isOpen, setIsOpen] = useState(false);
  const [isPicking, setIsPicking] = useState(false);
  const { data: neighbors } = useQuery(neighborsQuery(user === null ? null : user?.id, problem._id, filters));

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "]" || !(e.metaKey || e.ctrlKey) || e.altKey || e.repeat) return;
      // Browsers use it to go forward, and the editor to indent, which Tab does, too
      e.preventDefault();
      e.stopPropagation();
      setIsOpen((isOpen) => !isOpen);
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => document.removeEventListener("keydown", onKeyDown, true);
  }, []);

  const openRandom = async () => {
    setIsPicking(true);
    try {
      const other = await fetchRandomProblem(problem._id, filters);
      if (other) navigate(problemPath(other));
      else window.alert("There is no other problem with the filters of your list.");
    } catch (error) {
      window.alert(errorMessage(error));
    } finally {
      setIsPicking(false);
    }
  };

  return (
    <div className="ws-group" role="group" aria-label="Problems">
      <button className="ws-group-button" onClick={() => setIsOpen(true)} aria-haspopup="dialog" aria-label="Problem list" title={`Open the problem list (${SHORTCUT})`}>
        <Icon name="list" />
        <span className="max-lg:hidden">Problem list</span>
      </button>
      <Link className="ws-group-button" to="/problems" target="_blank" aria-label="All problems in a new tab" title="All problems in a new tab">
        <Icon name="open" />
      </Link>
      <NeighborLink name="Previous problem" icon="back" problem={neighbors?.previous} />
      <NeighborLink name="Next problem" icon="next" problem={neighbors?.next} />
      <button className="ws-group-button" onClick={openRandom} disabled={isPicking} aria-label="Random problem" title="Random problem">
        <Icon name="shuffle" />
      </button>
      {isOpen && <ProblemDrawer currentId={problem._id} filters={filters} onChangeFilters={changeFilters} onClose={() => setIsOpen(false)} />}
    </div>
  );
}

export default ProblemNavigation;
