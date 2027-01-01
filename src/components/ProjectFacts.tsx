import type { PostSummary } from "codedex-shared/contracts";
import { Link } from "react-router";

import Icon from "./Icon";
import ShownWorkspace from "./ShownWorkspace";

/** A link of a user, which says where it goes. Our pages never load what is behind it. */
function OutsideLink({ url }: { url: string }) {
  const { hostname, pathname } = new URL(url);
  return (
    <a className="link inline-flex max-w-full items-start gap-1" href={url} target="_blank" rel="nofollow ugc noopener noreferrer">
      <span className="min-w-0 [overflow-wrap:anywhere]">
        {hostname}
        {pathname !== "/" && pathname}
      </span>
      <span className="mt-1">
        <Icon name="open" />
      </span>
    </a>
  );
}

/** What was built, and where it can be seen. */
function ProjectFacts({ postId, project: { slug, title, kind, repoUrl, demoUrl } }: { postId: string; project: NonNullable<PostSummary["project"]> }) {
  return (
    <>
    <section className="mb-6 rounded-lg border border-base-300 p-4" aria-label="The project">
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-3">
        <div className="min-w-0">
          <dt className="ws-muted text-xs">Project</dt>
          <dd>
            <Link className="link font-semibold" to={`/projects/${slug}`}>
              {title}
            </Link>
          </dd>
        </div>
        {[
          ["Code", repoUrl],
          ["Try it", demoUrl],
        ].map(
          ([name, url]) =>
            url && (
              <div key={name} className="min-w-0">
                <dt className="ws-muted text-xs">{name}</dt>
                <dd>
                  <OutsideLink url={url} />
                </dd>
              </div>
            ),
        )}
      </dl>
    </section>
    {kind && kind !== "guided" && <ShownWorkspace postId={postId} title={title} isPage={kind === "browser"} />}
    </>
  );
}

export default ProjectFacts;
