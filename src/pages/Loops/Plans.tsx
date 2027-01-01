import type { LoopDetails } from "codedex-shared/contracts";
import { Link } from "react-router";

/** Study plans to prepare with. */
function Plans({ plans }: { plans: LoopDetails["rounds"][number]["plans"] }) {
  if (plans.length === 0) return null;
  return (
    <p className="mt-2 text-sm">
      Prepare with{" "}
      {plans.map(({ id, title, section }, i) => (
        <span key={title + section?.name}>
          {i > 0 && (i === plans.length - 1 ? " and " : ", ")}
          <Link className="link" to={`/lists/${id}${section ? `#section-${section.start}` : ""}`}>
            {title}
            {section && `: ${section.name}`}
          </Link>
        </span>
      ))}
    </p>
  );
}

export default Plans;
