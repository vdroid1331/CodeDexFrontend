import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { RoadmapDetails, RoadmapPlan, RoadmapStep } from "codedex-shared/contracts";
import { type CSSProperties, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";

import { roadmapQuery, saveKnown } from "../../api/learn";
import { useUser } from "../../api/session";
import Icon from "../../components/Icon";
import ProblemRows from "../../components/ProblemRows";
import Statement from "../../components/Statement";
import { Failure, Loading } from "../../components/States";
import useAction from "../../hooks/useAction";
import useTitle from "../../hooks/useTitle";
import { plural } from "../../utils/format";
import { ArticleRows, DoneMark, Progress, ProjectCards } from "./parts";

function RoadmapPage() {
  const { slug = "" } = useParams();
  const user = useUser();
  const { data, error, refetch } = useQuery(roadmapQuery(user === null ? null : user?.id, slug));
  useTitle(data?.title);
  return (
    <main className="page">
      <Link className="ws-muted mb-4 inline-flex items-center gap-1 text-sm hover:underline" to="/learn">
        <Icon name="back" />
        All roadmaps
      </Link>
      {data ? <Roadmap key={data.slug} roadmap={data} /> : error ? <Failure error={error} onRetry={refetch} /> : <Loading />}
    </main>
  );
}

function Roadmap({ roadmap }: { roadmap: RoadmapDetails }) {
  const { title, summary, duration, steps: count, done, stages } = roadmap;
  const { hash } = useLocation();
  const navigate = useNavigate();
  const steps = stages.flatMap(({ steps }) => steps);
  const next = steps.find(({ isDone }) => isDone === false);
  const open = steps.find(({ id }) => hash === `#${id}`);
  const show = (id?: string) => navigate(id ? `#${id}` : ".", { replace: true, preventScrollReset: true });
  return (
    <>
      <h1>{title}</h1>
      <p className="mt-2 max-w-3xl">{summary}</p>
      <p className="ws-muted mt-2 text-sm">
        {[duration, done === undefined ? plural(count, "step") : `${done} of ${plural(count, "step")} done`].join(" · ")}
      </p>
      {done !== undefined && (
        <div className="mt-3 flex max-w-md items-center gap-3">
          <Progress done={done} total={count} />
          {next && (
            <button className="btn btn-primary btn-sm" onClick={() => show(next.id)}>
              {done > 0 ? "Go on" : "Start"}
            </button>
          )}
        </div>
      )}
      <Graph roadmap={roadmap} open={open} onOpen={show} />
    </>
  );
}

/** Each stage is a row, and lines lead from a step to those that need it. On a phone, it is a list. */
function Graph({ roadmap: { slug, stages }, open, onOpen }: { roadmap: RoadmapDetails; open?: RoadmapStep; onOpen: (id?: string) => void }) {
  const graph = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState<{ path: string; isDone?: boolean }[]>([]);

  useLayoutEffect(() => {
    const element = graph.current!;
    const draw = () => {
      const origin = element.getBoundingClientRect();
      const boxOf = (id: string) => element.querySelector(`[data-step="${id}"]`)!.getBoundingClientRect();
      setLines(
        stages.flatMap(({ steps }) =>
          steps.flatMap(({ id, after }) =>
            after.map((before) => {
              const [from, to] = [boxOf(before), boxOf(id)];
              const [x1, y1] = [from.left + from.width / 2 - origin.left, from.bottom - origin.top];
              const [x2, y2] = [to.left + to.width / 2 - origin.left, to.top - origin.top];
              const half = (y2 - y1) / 2;
              return { path: `M${x1} ${y1}C${x1} ${y1 + half} ${x2} ${y2 - half} ${x2} ${y2}`, isDone: stages.some(({ steps }) => steps.some((step) => step.id === before && step.isDone)) };
            }),
          ),
        ),
      );
    };
    const observer = new ResizeObserver(draw); // also calls it at the start
    observer.observe(element);
    return () => observer.disconnect();
  }, [stages]);

  // Also after a link that leads to a step
  useLayoutEffect(() => {
    if (open) graph.current!.querySelector(`[data-step="${open.id}"]`)!.scrollIntoView({ block: "nearest" });
  }, [open]);

  return (
    <div className="roadmap" ref={graph}>
      <svg className="roadmap-lines" aria-hidden="true">
        {lines.map(({ path, isDone }, i) => (
          <path key={i} d={path} className={isDone ? "is-done" : ""} />
        ))}
      </svg>
      <ol className="flex flex-col gap-10 max-md:gap-6">
        {stages.map(({ title, steps }) => (
          <li key={title}>
            <h2 className="roadmap-stage">{title}</h2>
            <div className="roadmap-row">
              {steps.map((step, i) => (
                <StepButton key={step.id} step={step} order={i * 2} isOpen={step === open} onClick={() => onOpen(step === open ? undefined : step.id)} />
              ))}
              {open && steps.includes(open) && <StepDetails key={open.id} roadmap={slug} step={open} order={steps.indexOf(open) * 2 + 1} onClose={() => onOpen()} />}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

const orderOf = (order: number) => ({ "--order": order }) as CSSProperties;

function StepButton({ step: { id, title, total, done, isDone }, order, isOpen, onClick }: { step: RoadmapStep; order: number; isOpen: boolean; onClick: () => void }) {
  return (
    <button className={`roadmap-step ${isDone ? "is-done" : ""}`} style={orderOf(order)} data-step={id} aria-expanded={isOpen} onClick={onClick}>
      <span className="flex items-center gap-2 font-semibold">
        {isDone && <DoneMark name="Done" />}
        {title}
      </span>
      <span className="ws-muted text-xs">{done === undefined || done === 0 ? plural(total, "thing") + " to do" : `${Math.min(done, total)} of ${total} done`}</span>
    </button>
  );
}

function StepDetails({ roadmap, step: { id, title, text, articles, problems, projects, plans, isKnown, isDone }, order, onClose }: { roadmap: string; step: RoadmapStep; order: number; onClose: () => void }) {
  const queryClient = useQueryClient();
  const user = useUser();
  const { run, isBusy, error } = useAction();
  return (
    <section className="card-box roadmap-details" style={orderOf(order)} aria-label={title}>
      <div className="flex items-start gap-2">
        <h3 className="mr-auto text-lg font-semibold">{title}</h3>
        <button className="ws-icon-button" aria-label="Close" onClick={onClose}>
          <Icon name="remove" />
        </button>
      </div>
      {text && <Statement markdown={text} />}
      {articles.length > 0 && (
        <div>
          <h4 className="mb-2 font-semibold">Read</h4>
          <ArticleRows articles={articles} />
        </div>
      )}
      {problems.length > 0 && (
        <div>
          <h4 className="mb-2 font-semibold">Solve</h4>
          <ProblemRows problems={problems} />
        </div>
      )}
      {plans.length > 0 && (
        <div>
          <h4 className="mb-2 font-semibold">{problems.length > 0 ? "And some of these" : "Solve some of these"}</h4>
          <ul className="row-list">
            {plans.map((plan) => (
              <PlanRow key={`${plan.id}-${plan.section?.name}`} plan={plan} />
            ))}
          </ul>
        </div>
      )}
      {projects.length > 0 && (
        <div>
          <h4 className="mb-2 font-semibold">Build</h4>
          <ProjectCards projects={projects} />
        </div>
      )}
      {user && (isKnown || !isDone) && (
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn btn-sm" disabled={isBusy} onClick={() => run(() => saveKnown(queryClient, roadmap, id, !isKnown))}>
            {isKnown ? "I want to do it after all" : "I know this already"}
          </button>
          {error && (
            <p role="alert" className="ws-bad text-sm">
              {error}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function PlanRow({ plan: { id, title, section, goal, solved } }: { plan: RoadmapPlan }) {
  return (
    <li>
      <Link className="row-link" to={`/lists/${id}${section ? `#section-${section.start}` : ""}`}>
        {solved !== undefined && <span className="w-4">{solved >= goal && <DoneMark name="Done" />}</span>}
        <span className="min-w-0 flex-1">
          {section?.name ?? title}
          {section && <span className="ws-muted block text-sm">{title}</span>}
        </span>
        <span className="ws-muted whitespace-nowrap text-sm">{solved === undefined ? plural(goal, "problem") : `${Math.min(solved, goal)} of ${goal}`}</span>
      </Link>
    </li>
  );
}

export default RoadmapPage;
