import { type CreatePair, type JoinedPair, PAIR_DOCUMENT, PAIR_EVENTS, type PairAnswer, type PairMember, type PairResult, type PairRoom } from "codedex-shared/contracts";
import { useEffect, useRef, useState } from "react";
import type { Socket } from "socket.io-client";
import { applyAwarenessUpdate, Awareness, encodeAwarenessUpdate, removeAwarenessStates } from "y-protocols/awareness";
import * as Y from "yjs";

const TIMEOUT_MS = 10000;
const RETRY_MS = 2000;
/** Changes from the server aren't sent back to it */
const SERVER = "server";

/** Throws the reason if the server refuses. */
async function ask<T>(socket: Socket, event: string, payload?: unknown): Promise<T> {
  const { data, error }: PairAnswer<T> = await socket.timeout(TIMEOUT_MS).emitWithAck(event, payload);
  if (error !== undefined) throw new Error(error);
  return data as T;
}

export const createRoom = async (socket: Socket, room: CreatePair) => (await ask<PairRoom>(socket, PAIR_EVENTS.create, room)).id;

export type PairStatus = "joining" | "joined" | "offline" | "ended" | "refused";

/**
 * The code of a room, the same for everyone in it. Without a connection, it can still be edited:
 * after joining again, both sides send each other what they missed.
 */
export default function usePairRoom(socket: Socket | null, roomId: string) {
  const [status, setStatus] = useState<PairStatus>("joining");
  const [error, setError] = useState("");
  const [room, setRoom] = useState<PairRoom | null>(null);
  const [members, setMembers] = useState<PairMember[]>([]);
  const [shared, setShared] = useState<PairResult | null>(null);
  const [{ doc, awareness }] = useState(() => {
    const doc = new Y.Doc();
    return { doc, awareness: new Awareness(doc) };
  });

  useEffect(() => {
    if (!socket) return;
    let isJoined = false;
    let isOver = false;
    let timer: number | undefined;

    const sendUpdate = (update: Uint8Array) =>
      ask(socket, PAIR_EVENTS.update, update).then(
        () => setError(""),
        (error: Error) => {
          if (isOver || !isJoined) return;
          // Joining again sends everything the server doesn't have yet
          isJoined = false;
          setError(error.message);
          timer = window.setTimeout(join, RETRY_MS);
        }
      );
    const sendAwareness = () => {
      if (isJoined) socket.volatile.emit(PAIR_EVENTS.awareness, encodeAwarenessUpdate(awareness, [doc.clientID]));
    };

    async function join() {
      clearTimeout(timer);
      if (isOver || !socket?.connected) return;
      try {
        const { room, state, members } = await ask<JoinedPair>(socket, PAIR_EVENTS.join, { roomId, clientId: doc.clientID });
        if (isOver) return;
        const known = new Uint8Array(state);
        Y.applyUpdate(doc, known, SERVER);
        isJoined = true;
        setRoom(room);
        setMembers(members);
        setStatus("joined");
        const missing = Y.encodeStateAsUpdate(doc, Y.encodeStateVectorFromUpdate(known));
        // An update without any change has two bytes
        if (missing.length > 2) sendUpdate(missing);
        sendAwareness();
      } catch (error) {
        if (isOver || !socket.connected) return; // joins again with the next connection
        setError((error as Error).message);
        setStatus("refused");
      }
    }

    const onDocument = (update: Uint8Array, origin: unknown) => {
      if (origin !== SERVER && isJoined) sendUpdate(update);
    };
    const onAwareness = ({ added, updated, removed }: Record<"added" | "updated" | "removed", number[]>, origin: unknown) => {
      if (origin !== SERVER && [...added, ...updated, ...removed].includes(doc.clientID)) sendAwareness();
    };
    const onDisconnect = () => {
      isJoined = false;
      setStatus((status) => (status === "joined" ? "offline" : status));
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const events: [string, (payload: any) => void][] = [
      ["connect", join],
      ["disconnect", onDisconnect],
      [PAIR_EVENTS.update, (update: ArrayBuffer) => Y.applyUpdate(doc, new Uint8Array(update), SERVER)],
      [PAIR_EVENTS.awareness, (update: ArrayBuffer) => applyAwarenessUpdate(awareness, new Uint8Array(update), SERVER)],
      [PAIR_EVENTS.result, setShared],
      [
        PAIR_EVENTS.members,
        (members: PairMember[]) => {
          setMembers(members);
          const gone = [...awareness.getStates().keys()].filter((id) => id !== doc.clientID && !members.some(({ clientId }) => clientId === id));
          removeAwarenessStates(awareness, gone, SERVER);
          sendAwareness(); // someone new hasn't seen the cursor here yet
        },
      ],
      [
        PAIR_EVENTS.ended,
        () => {
          isOver = true;
          setStatus("ended");
        },
      ],
    ];
    for (const [event, listener] of events) socket.on(event, listener);
    doc.on("update", onDocument);
    awareness.on("update", onAwareness);
    join();
    return () => {
      isOver = true;
      clearTimeout(timer);
      for (const [event, listener] of events) socket.off(event, listener);
      doc.off("update", onDocument);
      awareness.off("update", onAwareness);
      if (socket.connected) socket.emit(PAIR_EVENTS.leave);
    };
  }, [socket, roomId, doc, awareness]);

  // It has a timer. React runs effects twice during development, so not right away
  const ending = useRef<number>();
  useEffect(() => {
    clearTimeout(ending.current);
    return () => {
      ending.current = window.setTimeout(() => awareness.destroy());
    };
  }, [awareness]);

  return {
    roomId, status, error, room, members, shared, doc, awareness,
    textOf: (language: Parameters<typeof PAIR_DOCUMENT.code>[0]) => doc.getText(PAIR_DOCUMENT.code(language)),
    share: (result: Omit<PairResult, "username">) => {
      if (socket?.connected) socket.emit(PAIR_EVENTS.result, result);
    },
    end: async () => {
      if (!socket?.connected) throw new Error("There is no connection right now");
      await ask(socket, PAIR_EVENTS.end);
    },
  };
}

export type Pair = ReturnType<typeof usePairRoom>;
