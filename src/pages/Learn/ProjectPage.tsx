import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { ProjectDetails, ProjectItem, ProjectLinks, ProjectMilestone } from "codedex-shared/contracts";
import { useState } from "react";
import { Link, useParams } from "react-router";

import { postsQuery } from "../../api/discussions";
import { projectQuery, saveItem, saveLinks } from "../../api/learn";
import { useUser } from "../../api/session";
import DifficultyChip from "../../components/DifficultyChip";
import Icon from "../../components/Icon";
import Pagination from "../../components/Pagination";
import PostRows from "../../components/PostRows";
import ProblemRows from "../../components/ProblemRows";
import Statement from "../../components/Statement";
import { Empty, Failure, Loading } from "../../components/States";
import useAction from "../../hooks/useAction";
import useTitle from "../../hooks/useTitle";
import { plural } from "../../utils/format";
import { ArticleRows, DoneMark, Progress } from "./parts";

function ProjectPage() {
  const { slug = "" } = useParams();
  const user = useUser();
  const { data, error, refetch } = useQuery(projectQuery(user === null ? null : user?.id, slug));
  useTitle(data?.title);
  return (
    <main className="page page-text">
      <Link className="ws-muted mb-4 inline-flex items-center gap-1 text-sm hover:underline" to="/projects">
        <Icon name="back" />
        All projects
      </Link>
      {data ? <Project key={data.slug} project={data} /> : error ? <Failure error={error} onRetry={refetch} /> : <Loading />}
    </main>
  );
}

const isDone = ({ checklist }: ProjectMilestone) => checklist.every(({ isChecked }) => isChecked);

function Project({ project }: { project: ProjectDetails }) {
  const { slug, title, summary, track, level, hours, skills, content, milestones, workspace, done, links, postId } = project;
  // The first one that isn't done, as it was when the page opened
  const [openAtFirst] = useState(() => milestones.find((milestone) => !isDone(milestone))?.id);
  const isFinished = done === milestones.length;
  return (
    <>
      <h1>{title}</h1>
      <p className="mt-2">{summary}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <DifficultyChip difficulty={level} />
        <span className="ws-chip">{track}</span>
        {skills.map((skill) => (
          <span key={skill} className="ws-chip">
            {skill}
          </span>
        ))}
        <span className="ws-muted text-sm">About {hours} hours</span>
      </div>
      <div className="mt-6">
        <Statement markdown={content} />
      </div>
      {workspace && (
        <Link className="btn btn-primary btn-sm mt-5" to={`/projects/${slug}/workspace`}>
          {done ? "Go on building" : "Build it here"}
        </Link>
      )}

      <section className="mt-8" aria-label="Milestones">
        <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2">
          <h2>Milestones</h2>
          {done !== undefined && (
            <>
              <span className="ws-muted text-sm">
                {done} of {milestones.length} done
              </span>
              <span className="w-40">
                <Progress done={done} total={milestones.length} />
              </span>
            </>
          )}
        </div>
        {done === undefined && (
          <p className="ws-muted mb-3 text-sm">
            <Link className="link" to="/login">
              Log in
            </Link>{" "}
            to keep track of what you have done.
          </p>
        )}
        <ol className="flex flex-col gap-3">
          {milestones.map((milestone, i) => (
            <Milestone key={milestone.id} project={slug} milestone={milestone} number={i + 1} isOpen={milestone.id === openAtFirst} isLoggedIn={done !== undefined} isTested={workspace !== undefined} />
          ))}
        </ol>
      </section>

      {links && <Links key={`${links.repoUrl} ${links.demoUrl}`} project={slug} links={links} isFinished={isFinished} postId={postId} isBuiltHere={workspace !== undefined} isPage={workspace?.sandbox === undefined} />}
      <Shown project={slug} />
    </>
  );
}

type MilestoneProps = { project: string; milestone: ProjectMilestone; number: number; isOpen: boolean; isLoggedIn: boolean; /** Then only tests can check something */ isTested: boolean };

function Milestone({ project, milestone, number, isOpen, isLoggedIn, isTested }: MilestoneProps) {
  const { title, text, hints, checklist, articles, problems } = milestone;
  const checked = checklist.filter(({ isChecked }) => isChecked).length;
  return (
    <li>
      <details className="card-box milestone" open={isOpen}>
        <summary>
          <span className="w-5 text-center font-semibold">{isLoggedIn && isDone(milestone) ? <DoneMark name="Done" /> : number}</span>
          <h3 className="min-w-0 flex-1 text-base font-semibold">{title}</h3>
          <span className="ws-muted whitespace-nowrap text-sm">{isLoggedIn ? `${checked} of ${checklist.length}` : plural(checklist.length, "goal")}</span>
        </summary>
        <div className="mt-4 flex flex-col gap-5">
          {text && <Statement markdown={text} />}
          <ul className="flex flex-col gap-1" aria-label="It is done when">
            {checklist.map((item) => (
              <Item key={item.id} project={project} item={item} isLoggedIn={isLoggedIn} isTested={isTested} />
            ))}
          </ul>
          {hints.map((hint, i) => (
            <details key={hint} className="text-sm">
              <summary className="ws-muted cursor-pointer">{hints.length > 1 ? `Hint ${i + 1}` : "Hint"}</summary>
              <div className="mt-2">
                <Statement markdown={hint} />
              </div>
            </details>
          ))}
          {articles.length > 0 && (
            <div>
              <h4 className="mb-2 font-semibold">Read</h4>
              <ArticleRows articles={articles} />
            </div>
          )}
          {problems.length > 0 && (
            <div>
              <h4 className="mb-2 font-semibold">Practise</h4>
              <ProblemRows problems={problems} />
            </div>
          )}
        </div>
      </details>
    </li>
  );
}

function Item({ project, item: { id, text, isChecked = false }, isLoggedIn, isTested }: { project: string; item: ProjectItem; isLoggedIn: boolean; isTested: boolean }) {
  const queryClient = useQueryClient();
  const { run, isBusy, error } = useAction();
  return (
    <li>
      <label className={`milestone-item ${isLoggedIn && !isTested ? "cursor-pointer" : ""}`}>
        {/* What was clicked, until the answer is there */}
        <input type="checkbox" className="checkbox checkbox-sm mt-0.5" checked={isBusy ? !isChecked : isChecked} disabled={!isLoggedIn || isTested || isBusy} onChange={() => run(() => saveItem(queryClient, project, id, !isChecked))} />
        <Statement markdown={text} />
      </label>
      {error && (
        <p role="alert" className="ws-bad text-sm">
          {error}
        </p>
      )}
    </li>
  );
}

function Links({ project, links, isFinished, postId, isBuiltHere, isPage }: { project: string; links: ProjectLinks; isFinished: boolean; postId?: string; isBuiltHere: boolean; isPage: boolean }) {
  const queryClient = useQueryClient();
  const { run, isBusy, error } = useAction();
  const [draft, setDraft] = useState(links);
  const isSaved = draft.repoUrl.trim() === links.repoUrl && draft.demoUrl.trim() === links.demoUrl;
  const field = (name: keyof ProjectLinks) => ({ value: draft[name], onChange: (e: { target: { value: string } }) => setDraft({ ...draft, [name]: e.target.value }) });
  return (
    <section className="card-box mt-8" aria-label="Your project">
      <h2>Your project</h2>
      <p className="ws-muted mb-4 mt-1 text-sm">{isBuiltHere
          ? `When you show your project, others can read ${isPage ? "and run " : ""}your files as they are then. To show newer ones, edit and save your post. Addresses are up to you.`
          : "CodeDex only keeps the addresses. It never opens or runs your code. Others see them when you show your project."}</p>
      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          run(() => saveLinks(queryClient, project, draft));
        }}
      >
        <label className="flex flex-col gap-1">
          Address of your code
          <input className="input input-bordered w-full" type="url" maxLength={300} placeholder={isBuiltHere ? "If you like" : "https://github.com/you/your-project"} {...field("repoUrl")} />
        </label>
        <label className="flex flex-col gap-1">
          Where one can try it
          <input className="input input-bordered w-full" type="url" maxLength={300} placeholder="If you like" {...field("demoUrl")} />
        </label>
        {error && (
          <p role="alert" className="ws-bad text-sm">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <button className="btn btn-sm" disabled={isBusy || isSaved}>
            Save
          </button>
          {postId ? (
            <Link className="btn btn-sm" to={`/discuss/${postId}`}>
              Your post about it
            </Link>
          ) : isFinished && (links.repoUrl || isBuiltHere) && isSaved ? (
            <Link className="btn btn-primary btn-sm" to={`/discuss/new?topic=project&project=${project}`}>
              Show it to others
            </Link>
          ) : (
            <span className="ws-muted text-sm">{isFinished ? (isBuiltHere ? "Save the addresses, then you can show your project." : "Save the address of your code, then you can show your project.") : "Finish all milestones, then you can show your project."}</span>
          )}
        </div>
      </form>
    </section>
  );
}

/** By others, and by this user. */
function Shown({ project }: { project: string }) {
  const user = useUser();
  const [page, setPage] = useState(1);
  const { data, error, refetch } = useQuery(postsQuery(user === null ? null : user?.id, { page, limit: 10, project, sort: "top" }));
  return (
    <section className="mt-8" aria-label="Built by others">
      <h2 className="mb-3">What others have built</h2>
      {data ? data.items.length > 0 ? <PostRows posts={data.items} /> : <Empty text="Nobody has shown this project yet." /> : error ? <Failure error={error} onRetry={refetch} /> : <Loading rows={2} />}
      {data && <Pagination page={page} totalPages={data.pagination.totalPages} onChange={setPage} />}
    </section>
  );
}

export default ProjectPage;
