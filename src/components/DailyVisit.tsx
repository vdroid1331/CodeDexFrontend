import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import { countVisit, forgetCoins, walletQuery } from "../api/coins";
import { useUser } from "../api/session";

/** Collects the coin for today, on whichever page the user opens first. */
function DailyVisit() {
  const queryClient = useQueryClient();
  const { data } = useQuery(walletQuery(useUser()?.id));
  const isMissing = data?.hasVisitedToday === false;
  useEffect(() => {
    if (isMissing) countVisit().then(() => forgetCoins(queryClient)).catch(() => {}); // the next page tries again
  }, [isMissing, queryClient]);
  return null;
}

export default DailyVisit;
