import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";

import type { Problem } from "../api";
import { companiesOfQuery } from "../api/queries";
import { useUser } from "../api/session";
import { hasPremium } from "../utils/premium";

/** Who asks this problem. Without premium, only that somebody does. */
function Companies({ problem: { _id, hasCompanies } }: { problem: Problem }) {
  const user = useUser();
  const isPremium = hasPremium(user);
  const { data: companies = [] } = useQuery({ ...companiesOfQuery(_id), enabled: isPremium && hasCompanies === true });
  if (!hasCompanies || user === undefined) return null;
  if (!isPremium) {
    return (
      <Link className="ws-chip" to="/premium">
        Companies: with premium
      </Link>
    );
  }
  return companies.map((company) => (
    <Link key={company} className="ws-chip" to={`/problems?company=${encodeURIComponent(company)}`} title="Asks this in interviews">
      {company}
    </Link>
  ));
}

export default Companies;
