import { useQuery, useQueryClient } from "@tanstack/react-query";

import { markWarningSeen, warningsQuery } from "../api/discussions";
import { useUser } from "../api/session";
import useAction from "../hooks/useAction";

/** What a moderator wants this user to know, until they have read it. One at a time. */
function WarningNotice() {
  const { data } = useQuery(warningsQuery(useUser()?.id));
  const queryClient = useQueryClient();
  const { run, isBusy, error } = useAction();
  const warning = data?.items[0];
  if (!warning) return null;
  const confirm = () =>
    run(async () => {
      await markWarningSeen(warning.id);
      await queryClient.invalidateQueries({ queryKey: ["warnings"] });
    });
  return (
    <div role="alert" className="site-banner flex flex-wrap items-center justify-center gap-3">
      <span>
        <strong>A moderator has warned you</strong> about “{warning.about}”: {warning.text}
      </span>
      <button className="btn btn-xs" disabled={isBusy} onClick={confirm}>
        I understand
      </button>
      {error && <span className="ws-bad">{error}</span>}
    </div>
  );
}

export default WarningNotice;
