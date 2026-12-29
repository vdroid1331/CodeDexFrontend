import { useState } from "react";

import errorMessage from "../utils/errorMessage";

/** Does one thing at a time, and keeps what went wrong. */
export default function useAction() {
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState("");

  /** Returns whether it worked. */
  const run = async (action: () => Promise<unknown>) => {
    if (isBusy) return false;
    setIsBusy(true);
    setError("");
    try {
      await action();
      return true;
    } catch (error) {
      setError(errorMessage(error));
      return false;
    } finally {
      setIsBusy(false);
    }
  };
  return { run, isBusy, error };
}
