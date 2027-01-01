import { useQuery } from "@tanstack/react-query";
import { DIFFICULTIES, PROJECT_KINDS, PROJECT_TRACKS } from "codedex-shared/contracts";
import { Link } from "react-router";

import { projectsQuery } from "../../api/learn";
import { useUser } from "../../api/session";
import Pagination from "../../components/Pagination";
import { Empty, Failure, Loading } from "../../components/States";
import useFilters from "../../hooks/useFilters";
import useTitle from "../../hooks/useTitle";
import { ProjectCards } from "./parts";

const KIND_NAMES = { guided: "On your computer", browser: "In the browser", sandbox: "In the sandbox" };
const LEVEL_NAMES = { easy: "Easy", medium: "Medium", hard: "Hard" };

function ProjectsPage() {
  useTitle("Projects");
  const user = useUser();
  const { page, oneOf, set } = useFilters();
  const kind = oneOf("kind", PROJECT_KINDS);
  const track = oneOf("track", PROJECT_TRACKS);
  const level = oneOf("level", DIFFICULTIES);
  const { data, error, isPlaceholderData, refetch } = useQuery(projectsQuery(user === null ? null : user?.id, { page, kind, track, level }));
  return (
    <main className="page">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1>Projects</h1>
          <p className="ws-muted mt-2">Build something real, on your own computer or right here, one milestone at a time, and show it when it's finished.</p>
        </div>
        <Link className="btn btn-sm" to="/discuss?topic=project">
          What others have built
        </Link>
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <select className="select select-bordered select-sm" aria-label="Where" value={kind ?? ""} onChange={(e) => set({ kind: e.target.value })}>
          <option value="">Anywhere</option>
          {PROJECT_KINDS.map((name) => (
            <option key={name} value={name}>
              {KIND_NAMES[name]}
            </option>
          ))}
        </select>
        <select className="select select-bordered select-sm" aria-label="Track" value={track ?? ""} onChange={(e) => set({ track: e.target.value })}>
          <option value="">All tracks</option>
          {PROJECT_TRACKS.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <select className="select select-bordered select-sm" aria-label="Level" value={level ?? ""} onChange={(e) => set({ level: e.target.value })}>
          <option value="">All levels</option>
          {DIFFICULTIES.map((name) => (
            <option key={name} value={name}>
              {LEVEL_NAMES[name]}
            </option>
          ))}
        </select>
      </div>
      {!data ? (
        error ? (
          <Failure error={error} onRetry={refetch} />
        ) : (
          <Loading />
        )
      ) : (
        <div className={isPlaceholderData ? "opacity-50" : ""} aria-busy={isPlaceholderData}>
          {data.projects.length > 0 ? <ProjectCards projects={data.projects} /> : <Empty text={data.pagination.total > 0 ? "There is nothing on this page." : "No project matches."} />}
          <Pagination page={page} totalPages={data.pagination.totalPages} />
        </div>
      )}
    </main>
  );
}

export default ProjectsPage;
