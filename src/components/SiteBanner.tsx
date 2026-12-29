import { useQuery } from "@tanstack/react-query";

import { settingsQuery } from "../api/queries";

/** What an admin wants everyone to know. */
function SiteBanner() {
  // Without an answer there is nothing to show. The pages have errors of their own
  const { data } = useQuery(settingsQuery);
  if (!data || (!data.maintenance && !data.announcement)) return null;
  return (
    <div role="status" className="site-banner">
      {data.maintenance && <strong>CodeDex is being maintained, so code can't be run or submitted right now.</strong>} {data.announcement}
    </div>
  );
}

export default SiteBanner;
