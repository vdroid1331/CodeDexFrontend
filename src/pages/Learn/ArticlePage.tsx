import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { ArticleDetails } from "codedex-shared/contracts";
import { useState } from "react";
import { Link, useParams } from "react-router";

import { articleQuery, saveRead } from "../../api/learn";
import { problemQuery } from "../../api/queries";
import { useUser } from "../../api/session";
import Icon from "../../components/Icon";
import ProgressMark from "../../components/ProgressMark";
import Statement from "../../components/Statement";
import { Failure, Loading } from "../../components/States";
import useAction from "../../hooks/useAction";
import useTitle from "../../hooks/useTitle";
import { loginPath } from "../../utils/nextPath";
import { OwnAnswer } from "../Questions/QuestionView";

function ArticlePage() {
  const { slug = "" } = useParams();
  const user = useUser();
  const { data, error, refetch } = useQuery(articleQuery(user === null ? null : user?.id, slug));
  useTitle(data?.title);
  return (
    <main className="page page-text">
      <Link className="ws-muted mb-4 inline-flex items-center gap-1 text-sm hover:underline" to="/learn">
        <Icon name="back" />
        All articles
      </Link>
      {data ? <Article key={data.slug} article={data} /> : error ? <Failure error={error} onRetry={refetch} /> : <Loading />}
    </main>
  );
}

function Article({ article: { title, topic, minutes, content, quiz, roadmaps, next, isRead, slug } }: { article: ArticleDetails }) {
  return (
    <>
      <h1>{title}</h1>
      <p className="ws-muted mb-6 mt-2 text-sm">
        <Link className="hover:underline" to={`/learn?topic=${encodeURIComponent(topic)}`}>
          {topic}
        </Link>
        {` · ${minutes} min`}
      </p>
      <article className="card-box learn-article">
        <Statement markdown={content} />
      </article>
      {quiz.length > 0 && <Quiz quiz={quiz} />}
      <Finish slug={slug} isRead={isRead} next={next} />
      {roadmaps.length > 0 && (
        <p className="ws-muted mt-6 text-sm">
          Part of{" "}
          {roadmaps.map(({ slug, title }, i) => (
            <span key={slug}>
              {i > 0 && ", "}
              <Link className="link" to={`/roadmaps/${slug}`}>
                {title}
              </Link>
            </span>
          ))}
        </p>
      )}
    </>
  );
}

/** One question after the other. They are checked like on their own pages, and count there, too. */
function Quiz({ quiz }: { quiz: ArticleDetails["quiz"] }) {
  const [at, setAt] = useState(0);
  const { slug, _id } = quiz[at];
  const { data, error, refetch } = useQuery(problemQuery(slug ?? _id));
  return (
    <section className="card-box mt-6" aria-label="Quiz">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <h2 className="mr-auto">What do you remember?</h2>
        {quiz.map(({ _id, title, progress }, i) => (
          <button key={_id} className="ws-chip" aria-pressed={i === at} aria-label={`Question ${i + 1}: ${title}`} onClick={() => setAt(i)}>
            {i + 1}
            <ProgressMark progress={progress} />
          </button>
        ))}
      </div>
      {data?.question ? (
        <div key={data._id} className="flex flex-col gap-4">
          <Statement markdown={data.description} />
          <OwnAnswer key={data.description} problem={data} question={data.question} />
          {at + 1 < quiz.length && (
            <button className="btn btn-sm self-end" onClick={() => setAt(at + 1)}>
              Next question
            </button>
          )}
        </div>
      ) : error ? (
        <Failure error={error} onRetry={refetch} />
      ) : (
        <Loading rows={3} />
      )}
    </section>
  );
}

function Finish({ slug, isRead, next }: Pick<ArticleDetails, "slug" | "isRead" | "next">) {
  const user = useUser();
  const queryClient = useQueryClient();
  const { run, isBusy, error } = useAction();
  return (
    <div className="mt-6 flex flex-wrap items-center gap-3">
      {user ? (
        <button className={`btn btn-sm ${isRead ? "" : "btn-primary"}`} disabled={isBusy} onClick={() => run(() => saveRead(queryClient, slug, !isRead))}>
          {isRead ? "Mark as not read" : "Mark as read"}
        </button>
      ) : (
        user === null && (
          <Link className="btn btn-sm" to={loginPath(`/learn/${slug}`)}>
            Log in to keep track
          </Link>
        )
      )}
      {error && (
        <p role="alert" className="ws-bad text-sm">
          {error}
        </p>
      )}
      {next && (
        <Link className="ws-muted ml-auto inline-flex items-center gap-1 text-sm hover:underline" to={`/learn/${next.slug}`}>
          Next: {next.title}
          <Icon name="next" />
        </Link>
      )}
    </div>
  );
}

export default ArticlePage;
