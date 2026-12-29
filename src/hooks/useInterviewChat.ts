import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { type AIFeedback, type AskAI, type InterviewChat, SOCKET_EVENTS } from "codedex-shared/contracts";
import { useEffect } from "react";

import { allowanceQuery, askAI, fetchInterviewChat } from "../api/ai";
import { useUser } from "../api/session";
import useAction from "./useAction";
import useSocket from "./useSocket";

const POLL_INTERVAL_MS = 3000;

const chatQuery = (userId: string | undefined, interviewId: string, isOn: boolean) =>
  queryOptions({
    queryKey: ["ai", "interview", userId, interviewId],
    queryFn: () => fetchInterviewChat(interviewId),
    enabled: isOn,
    // In case the socket is down
    refetchInterval: ({ state }) => (state.data?.messages.at(-1)?.status === "PENDING" ? POLL_INTERVAL_MS : false),
  });

/** What the user and the AI interviewer say to each other. */
export default function useInterviewChat(interviewId: string) {
  const user = useUser();
  const client = useQueryClient();
  const socket = useSocket();
  const { run, isBusy, error } = useAction();
  const { data: allowance } = useQuery(allowanceQuery(user?.id));
  const isOn = allowance?.isOn === true;
  const { queryKey } = chatQuery(user?.id, interviewId, isOn);
  const { data: chat, error: loadError } = useQuery(chatQuery(user?.id, interviewId, isOn));
  const isWaiting = chat?.messages.at(-1)?.status === "PENDING";

  const userId = user?.id;
  useEffect(() => {
    if (!socket || !isWaiting) return;
    const onResult = (result: AIFeedback) => {
      if (result.kind !== "interview" || result.interviewId !== interviewId) return;
      client.invalidateQueries({ queryKey: ["ai", "interview", userId, interviewId] });
    };
    socket.on(SOCKET_EVENTS.aiResult, onResult);
    return () => void socket.off(SOCKET_EVENTS.aiResult, onResult);
  }, [socket, isWaiting, client, userId, interviewId]);

  // The first message counts, and a failure gives it back
  useEffect(() => {
    client.invalidateQueries({ queryKey: ["ai", "allowance"] });
  }, [isWaiting, client]);

  /** Returns whether it was sent. The answer comes later. */
  const say = (message: Omit<Extract<AskAI, { kind: "interview" }>, "kind" | "interviewId">) =>
    run(async () => {
      const sent = await askAI({ ...message, kind: "interview", interviewId });
      if (sent.kind !== "interview") return;
      client.setQueryData<InterviewChat>(queryKey, (old) => ({
        messages: [...(old?.messages ?? []).filter(({ id, status }) => id !== sent.id && status !== "FAILED"), sent],
        left: Math.max((old?.left ?? 1) - 1, 0),
      }));
    });
  return { allowance, isOn, chat, say, isBusy: isBusy || isWaiting, error: error || (loadError ? "The conversation could not be loaded." : "") };
}
