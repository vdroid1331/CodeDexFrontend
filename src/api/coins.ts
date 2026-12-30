import { type QueryClient, queryOptions } from "@tanstack/react-query";
import type { BuyItem, CoinEntry, Wallet } from "codedex-shared/contracts";

import type { PageInfo } from ".";
import { AUTH_SERVICE_URL } from "./config";
import { sameUser } from "./queries";
import { sendAsUser } from "./session";

const url = (path = "") => `${AUTH_SERVICE_URL}/api/v1/coins${path}`;

export const walletQuery = (userId: string | undefined) =>
  queryOptions({
    queryKey: ["coins", "wallet", userId],
    queryFn: async (): Promise<Wallet> => (await sendAsUser(url())).data,
    enabled: userId !== undefined,
  });
export const coinEntriesQuery = (userId: string, page: number) =>
  queryOptions({
    queryKey: ["coins", "list", userId, page],
    queryFn: async (): Promise<{ items: CoinEntry[]; pagination: PageInfo }> => {
      const { data, pagination } = await sendAsUser(url(`/entries?page=${page}&limit=20`));
      return { items: data, pagination };
    },
    placeholderData: sameUser(userId),
  });
export const forgetCoins = (client: QueryClient) => client.invalidateQueries({ queryKey: ["coins"] });

/** Today's visit. A second one changes nothing. */
export const countVisit = async (): Promise<Wallet> => (await sendAsUser(url("/visits"), { method: "POST" })).data;
export const buyItem = (item: BuyItem) => sendAsUser(url("/purchases"), { body: item });
