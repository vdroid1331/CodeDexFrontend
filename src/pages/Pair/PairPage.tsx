import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router";

import type { Problem } from "../../api";
import { problemQuery } from "../../api/queries";
import { useUser } from "../../api/session";
import Navbar from "../../components/Navbar";
import SiteBanner from "../../components/SiteBanner";
import useAction from "../../hooks/useAction";
import usePairRoom, { type Pair } from "../../hooks/usePairRoom";
import usePairSolution from "../../hooks/usePairSolution";
import useSocket from "../../hooks/useSocket";
import useTitle from "../../hooks/useTitle";
import { giveCode } from "../../utils/handOver";
import { loginPath } from "../../utils/nextPath";
import { SolveWith, Waiting } from "../Description/ProblemPage";
import PairCursors, { colorOf } from "./PairCursors";
import problemName from "../../utils/problemName";

/** A problem that several people solve in the same editor. */
function PairPage() {
  const { roomId = "" } = useParams();
  const user = useUser();
  if (user === null) return <Navigate to={loginPath(`/pair/${roomId}`)} replace />;
  return <Room key={roomId} roomId={roomId} />;
}

function Room({ roomId }: { roomId: string }) {
  const pair = usePairRoom(useSocket(), roomId);
  const { status, error, room } = pair;
  const { data: problem, error: problemError, refetch } = useQuery({ ...problemQuery(room?.problemId ?? ""), enabled: room !== null });
  useTitle(problem ? `Together: ${problemName(problem)}` : "Room");

  if (status === "ended") return <Message title="This room was closed" link={problem ? <Link className="btn btn-sm" to={`/problems/${problem.slug ?? problem._id}`}>Go on alone</Link> : null} />;
  if (status === "refused") {
    return (
      <Message
        title="You can't join this room"
        text={/not found/i.test(error) ? "It was closed, or nobody has used it for a day." : error}
        link={
          <button className="btn btn-sm" onClick={() => window.location.reload()}>
            Try again
          </button>
        }
      />
    );
  }
  if (!problem) return <Waiting back={{ to: "/problems", name: "Problems" }} error={problemError} onRetry={refetch} />;
  return <Together problem={problem} pair={pair} />;
}

function Together({ problem, pair }: { problem: Problem; pair: Pair }) {
  const solution = usePairSolution(problem, pair);
  return (
    <>
      <PairCursors members={pair.members} ownId={pair.doc.clientID} />
      <SolveWith
        problem={problem}
        solution={solution}
        pair={pair}
        during={{ ids: {}, bar: <PairBar problem={problem} pair={pair} />, back: { to: `/problems/${problem.slug ?? problem._id}`, name: "Problem" }, hasHelp: true }}
      />
    </>
  );
}

/** Who is here, and what can be done with the room. */
function PairBar({ problem, pair }: { problem: Problem; pair: Pair }) {
  const { status, error, room, members, end, doc } = pair;
  const user = useUser();
  const navigate = useNavigate();
  const solution = usePairSolution(problem, pair);
  const ending = useAction();
  const [copied, setCopied] = useState("");

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied("Copied");
    } catch {
      setCopied("Copy it from the address bar");
    }
    setTimeout(() => setCopied(""), 3000);
  };
  const keep = () => {
    if (solution.language) giveCode({ problemId: problem._id, language: solution.language, code: solution.code });
    navigate(`/problems/${problem.slug ?? problem._id}`);
  };
  const close = () => {
    if (window.confirm("Close this room for everyone? Its code will be gone.")) ending.run(end);
  };

  return (
    <nav className="contest-bar" aria-label="Room">
      <ul className="flex flex-wrap gap-1" aria-label="In this room">
        {members.map(({ clientId, username }) => (
          <li key={clientId} className="ws-chip">
            <span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ background: colorOf(members, clientId) }} />
            {username}
            {clientId === doc.clientID && " (you)"}
          </li>
        ))}
      </ul>
      {status === "offline" && (
        <span role="status" className="ws-warn">
          No connection. You can go on, and your changes are sent later.
        </span>
      )}
      {(error || ending.error) && (
        <span role="alert" className="ws-bad">
          {error || ending.error}
        </span>
      )}
      <span className="ml-auto flex flex-wrap gap-1">
        <button className="ws-link" onClick={copyLink} title="Whoever has the link can join">
          {copied || "Copy the link"}
        </button>
        <button className="ws-link" onClick={keep} title="Leaves the room, and takes the code along">
          Go on alone
        </button>
        {room?.ownerId === user?.id && (
          <button className="ws-link" disabled={ending.isBusy} onClick={close}>
            Close the room
          </button>
        )}
      </span>
    </nav>
  );
}

function Message({ title, text, link }: { title: string; text?: string; link: ReactNode }) {
  return (
    <>
      <SiteBanner />
      <Navbar />
      <main className="page">
        <h1>{title}</h1>
        {text && <p className="mt-2">{text}</p>}
        <div className="mt-4 flex gap-2">
          {link}
          <Link className="btn btn-sm" to="/problems">
            All problems
          </Link>
        </div>
      </main>
    </>
  );
}

export default PairPage;
