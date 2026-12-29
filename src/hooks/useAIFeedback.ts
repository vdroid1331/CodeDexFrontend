import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type AIFeedback, type AskAI, type FindAI, SOCKET_EVENTS } from "codedex-shared/contracts";
import { useEffect } from "react";

import { allowanceQuery, askAI, fetchFeedback, fetchLatestFeedback } from "../api/ai";
import { useUser } from "../api/session";
import useAction from "./useAction";
import useSocket from "./useSocket";

const POLL_INTERVAL_MS = 3000;

/** What the AI says about a submission, a problem or something else. Stays while other tabs are open. */
export default function useAIFeedback(about: FindAI) {
  const user = useUser();
  const client = useQueryClient();
  const socket = useSocket();
  const { run, isBusy, error } = useAction();
  const { data: allowance, isLoading } = useQuery(allowanceQuery(user?.id));
  const isOn = allowance?.isOn === true;

  const subject = new URLSearchParams(about).toString();
  const queryKey = ["ai", "feedback", user?.id, subject];
  const { data: feedback = null } = useQuery({
    queryKey,
    queryFn: () => {
      const known = client.getQueryData<AIFeedback | null>(queryKey);
      return known ? fetchFeedback(known.id) : fetchLatestFeedback(about);
    },
    enabled: isOn,
    staleTime: Infinity,
    // In case the socket is down
    refetchInterval: ({ state }) => (state.data?.status === "PENDING" ? POLL_INTERVAL_MS : false),
  });

  const pendingId = feedback?.status === "PENDING" ? feedback.id : null;
  useEffect(() => {
    if (!socket || !pendingId) return;
    const onResult = (result: AIFeedback) => {
      if (result.id === pendingId) client.setQueryData(["ai", "feedback", user?.id, subject], result);
    };
    socket.on(SOCKET_EVENTS.aiResult, onResult);
    return () => void socket.off(SOCKET_EVENTS.aiResult, onResult);
  }, [socket, pendingId, client, user?.id, subject]);

  // Asking costs one, and a failure gives it back
  const status = feedback?.status;
  useEffect(() => {
    if (status) client.invalidateQueries({ queryKey: ["ai", "allowance"] });
  }, [status, client]);

  const ask = (question: AskAI) => run(async () => client.setQueryData(queryKey, await askAI(question)));
  return { allowance, isLoading, isOn, feedback, ask, isBusy: isBusy || pendingId !== null, error };
}
