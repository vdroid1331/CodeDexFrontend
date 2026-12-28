import { type FormEvent, useState } from "react";

import errorMessage from "../utils/errorMessage";

/** Sends a form once at a time, and keeps what went wrong. */
export default function useForm(onSubmit: (fields: Record<string, string>) => Promise<void>) {
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSending) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    setIsSending(true);
    setError("");
    try {
      await onSubmit(fields);
    } catch (error) {
      setError(errorMessage(error));
    } finally {
      setIsSending(false);
    }
  };

  return { submit, isSending, error };
}
