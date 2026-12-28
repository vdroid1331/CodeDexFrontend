import type { Solution } from "../hooks/useSolution";

/** Tells that the editor has the code of an earlier submission, and brings back what was there. */
function LoadedNotice({ loaded }: { loaded: Solution["loaded"] }) {
  if (!loaded) return null;
  return (
    <div className="ws-notice" role="status">
      <span className="mr-auto">This is the code of your earlier submission. Change it if you like, then submit it.</span>
      {loaded.canUndo && <button onClick={loaded.undo}>Bring back my draft</button>}
      <button onClick={loaded.dismiss}>OK</button>
    </div>
  );
}

export default LoadedNotice;
