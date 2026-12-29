import type { PairMember } from "codedex-shared/contracts";

const COLORS = ["#2563eb", "#c2410c", "#7c3aed", "#0f766e", "#be185d", "#a16207"];

// eslint-disable-next-line react-refresh/only-export-components
export const colorOf = (members: PairMember[], clientId: number) => COLORS[members.findIndex((member) => member.clientId === clientId) % COLORS.length];

/** The editor marks the cursors of others with a class for each. The names come from our server, not from them. */
function PairCursors({ members, ownId }: { members: PairMember[]; ownId: number }) {
  const rules = members
    .filter(({ clientId }) => clientId !== ownId)
    .map(({ clientId, username }) => `.yRemoteSelection-${clientId}, .yRemoteSelectionHead-${clientId} { --cursor: ${colorOf(members, clientId)}; --cursor-name: "${username.replace(/[^\p{L}\p{N}_. -]/gu, "")}"; }`);
  return <style>{rules.join("\n")}</style>;
}

export default PairCursors;
