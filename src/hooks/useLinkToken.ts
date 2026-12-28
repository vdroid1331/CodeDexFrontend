import { useEffect, useState } from "react";
import { useLocation } from "react-router";

/** The token of a link in an email. It is taken out of the address, so that it doesn't stay in the history. */
export default function useLinkToken() {
  const [token] = useState(new URLSearchParams(useLocation().hash.slice(1)).get("token"));
  useEffect(() => {
    window.history.replaceState(window.history.state, "", window.location.pathname);
  }, []);
  return token;
}
