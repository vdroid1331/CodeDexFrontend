import { keepPreviousData, type QueryClient, queryOptions } from "@tanstack/react-query";
import type { Interview as InterviewDetails, InterviewAllowance, InterviewSummary, StartInterview } from "codedex-shared/contracts";

import type { PageInfo } from ".";
import { SUBMISSION_SERVICE_URL } from "./config";
import { sendAsUser } from "./session";

/** `ahead` is how many milliseconds the server's clock is ahead of the one here. */
export type Interview = InterviewDetails & { ahead: number };

const url = (path = "") => `${SUBMISSION_SERVICE_URL}/api/v1/interviews${path}`;
const toInterview = (details: InterviewDetails): Interview => ({ ...details, ahead: Date.parse(details.now) - Date.now() });

export const startInterview = async (options: StartInterview): Promise<Interview> => toInterview((await sendAsUser(url(), { body: options })).data);
export const endInterview = async (id: string): Promise<Interview> => toInterview((await sendAsUser(url(`/${id}/end`), { method: "POST" })).data);

export const allowanceQuery = (userId: string | undefined) =>
  queryOptions({
    queryKey: ["interviews", "allowance", userId],
    queryFn: async (): Promise<InterviewAllowance> => (await sendAsUser(url("/allowance"))).data,
    enabled: userId !== undefined,
  });
export const interviewsQuery = (userId: string | undefined, page: number) =>
  queryOptions({
    queryKey: ["interviews", "list", userId, page],
    queryFn: async (): Promise<{ items: InterviewSummary[]; pagination: PageInfo }> => {
      const { data, pagination } = await sendAsUser(url(`?page=${page}&limit=10`));
      return { items: data, pagination };
    },
    placeholderData: keepPreviousData,
    enabled: userId !== undefined,
  });
export const interviewQuery = (userId: string | undefined, id: string) =>
  queryOptions({
    queryKey: ["interviews", "one", userId, id],
    queryFn: async () => toInterview((await sendAsUser(url(`/${id}`))).data),
    enabled: userId !== undefined && id !== "",
    // When the time is over, and until everything is judged
    refetchInterval: ({ state: { data } }) => {
      if (data?.isRunning) return Math.max(Date.parse(data.endsAt) - Date.now() - data.ahead, 0) + 500;
      return data?.waiting ? 2000 : false;
    },
  });

/** After a verdict, and after one starts or ends. */
export const forgetInterviews = (client: QueryClient) => client.invalidateQueries({ queryKey: ["interviews"] });
