import { useQueryClient } from "@tanstack/react-query";
import type { AdminContest } from "codedex-shared/contracts";
import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";

import { contestKey, deleteContest, publishContest, useAdminContest } from "../../../api/admin";
import { forgetContests } from "../../../api/contests";
import { useUser } from "../../../api/session";
import Icon from "../../../components/Icon";
import { Failure, Loading } from "../../../components/States";
import useTitle from "../../../hooks/useTitle";
import PhaseChip from "../../Contests/PhaseChip";
import Tabs from "../../Description/workspace/Tabs";
import { ConfirmDialog } from "../parts";
import Announcements from "./Announcements";
import DetailsForm from "./DetailsForm";
import ResultsTab from "./ResultsTab";

const TABS = [
  { id: "details", name: "Details", icon: "description" },
  { id: "announcements", name: "Announcements", icon: "comment" },
  { id: "results", name: "Matches and ratings", icon: "result" },
] as const;

/** Changes something, and shows the contest as it is afterwards. */
export type UpdateContest = (action: () => Promise<AdminContest>) => Promise<void>;

function Editor({ contest }: { contest: AdminContest }) {
  const { id, title, version, isPublished, phase, missing } = contest;
  const user = useUser();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [asking, setAsking] = useState<"publish" | "hide" | "delete" | null>(null);
  const tabs = TABS.filter((tab) => tab.id === "details" || isPublished);
  const tab = tabs.find(({ id }) => id === searchParams.get("tab"))?.id ?? "details";

  const update: UpdateContest = async (action) => {
    const key = contestKey(user?.id, id);
    await queryClient.cancelQueries({ queryKey: key }); // its answer would be older
    try {
      queryClient.setQueryData(key, await action());
    } catch (error) {
      queryClient.invalidateQueries({ queryKey: key }); // maybe somebody else changed it
      throw error;
    }
    queryClient.invalidateQueries({ queryKey: ["admin", user?.id, "contests"] });
    queryClient.invalidateQueries({ queryKey: ["admin", user?.id, "matches"] });
    forgetContests(queryClient);
  };
  const remove = async () => {
    await deleteContest(id);
    queryClient.invalidateQueries({ queryKey: ["admin", user?.id, "contests"] });
    navigate("/admin/contests");
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <h1 className="[overflow-wrap:anywhere]">{title}</h1>
        {isPublished ? <PhaseChip phase={phase} /> : <span className="ws-chip">Draft</span>}
        {isPublished && (
          <Link className="link text-sm" to={`/contests/${id}`}>
            See it as a user
          </Link>
        )}
        <span className="ml-auto flex gap-2">
          {!isPublished && (
            <>
              <button className="btn btn-error btn-outline btn-sm" onClick={() => setAsking("delete")}>
                Delete
              </button>
              <button className="btn btn-primary btn-sm" disabled={missing.length > 0} title={missing.join(". ")} onClick={() => setAsking("publish")}>
                Publish
              </button>
            </>
          )}
          {isPublished && phase === "upcoming" && (
            <button className="btn btn-sm" onClick={() => setAsking("hide")}>
              Back to a draft
            </button>
          )}
        </span>
      </div>
      {missing.length > 0 && <p className="ws-muted mb-4 text-sm">Before it can be published: {missing.join(". ")}.</p>}
      <div className="mb-5 border-b border-base-300 pb-2">
        <Tabs label="Parts of the contest" tabs={[...tabs]} active={tab} onChange={(tab) => setSearchParams({ tab }, { replace: true })} />
      </div>
      <div role="tabpanel">
        {/* Starts again from what is saved, once there is a newer version */}
        {tab === "details" && <DetailsForm key={version} contest={contest} update={update} />}
        {tab === "announcements" && <Announcements contest={contest} update={update} />}
        {tab === "results" && <ResultsTab contest={contest} update={update} />}
      </div>
      {asking === "delete" && (
        <ConfirmDialog title="Delete this draft" confirm="Delete" isDangerous onConfirm={remove} onClose={() => setAsking(null)}>
          <p>Its problems stay. This can't be undone.</p>
        </ConfirmDialog>
      )}
      {(asking === "publish" || asking === "hide") && (
        <ConfirmDialog
          title={asking === "publish" ? "Publish this contest" : "Hide this contest"}
          confirm={asking === "publish" ? "Publish" : "Hide it"}
          onConfirm={() => update(() => publishContest(id, version, asking === "publish"))}
          onClose={() => setAsking(null)}
        >
          <p>{asking === "publish" ? "Everyone can see it and register. Its problems stay a secret until the start." : "Nobody can see it until you publish it again. Those who registered stay in it."}</p>
        </ConfirmDialog>
      )}
    </>
  );
}

function ContestEditorPage() {
  const { id = "" } = useParams();
  const { data, error, refetch } = useAdminContest(id);
  useTitle(data ? `Edit ${data.title}` : "Contest");
  return (
    <>
      <Link className="ws-muted mb-4 inline-flex items-center gap-1 text-sm hover:underline" to="/admin/contests">
        <Icon name="back" />
        Contests
      </Link>
      {data ? <Editor key={id} contest={data} /> : error ? <Failure error={error} onRetry={refetch} /> : <Loading rows={8} />}
    </>
  );
}

export default ContestEditorPage;
