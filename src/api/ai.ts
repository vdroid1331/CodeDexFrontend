import { queryOptions } from "@tanstack/react-query";
import type { AIAllowance, AIFeedback, AskAI, FindAI, InterviewChat } from "codedex-shared/contracts";

import { AI_SERVICE_URL } from "./config";
import { sendAsUser } from "./session";

const url = (path: string) => `${AI_SERVICE_URL}/api/v1/ai${path}`;

export const askAI = async (question: AskAI): Promise<AIFeedback> => (await sendAsUser(url("/feedback"), { body: question })).data;
export const fetchFeedback = async (id: string): Promise<AIFeedback> => (await sendAsUser(url(`/feedback/${id}`))).data;
/** What the user last asked about something. Null if there is nothing. */
export const fetchLatestFeedback = async (about: FindAI): Promise<AIFeedback | null> => (await sendAsUser(url(`/feedback?${new URLSearchParams(about)}`))).data;

export const fetchInterviewChat = async (interviewId: string): Promise<InterviewChat> => (await sendAsUser(url(`/interviews/${interviewId}`))).data;

/** Whether the user can ask, and how often. Without the AI service, everything else still works. */
export const allowanceQuery = (userId: string | undefined) =>
  queryOptions({
    queryKey: ["ai", "allowance", userId],
    queryFn: async (): Promise<AIAllowance> => (await sendAsUser(url("/allowance"))).data,
    enabled: userId !== undefined,
    retry: false,
  });
