import { useQuery, useQueryClient } from "@tanstack/react-query";
import { JOB_TOPICS, type Language, MAX_POST_LENGTH, MAX_POST_TAGS, type Post, type PostKind, POST_TOPICS, type PostTopic } from "codedex-shared/contracts";
import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";

import type { Problem } from "../../api";
import { createPost, forgetDiscussions, postQuery, savePost } from "../../api/discussions";
import { problemQuery, submissionQuery } from "../../api/queries";
import { useUser } from "../../api/session";
import Icon from "../../components/Icon";
import { Empty, Failure, Loading } from "../../components/States";
import Languages from "../../constants/Languages";
import { KIND_NAMES, TOPICS } from "../../constants/Topics";
import useAction from "../../hooks/useAction";
import useTitle from "../../hooks/useTitle";
import { toDraft, toJob } from "../../utils/jobDraft";
import JobFields from "./JobFields";
import { ErrorLine, TextEditor } from "./parts";
import problemName from "../../utils/problemName";

type EditorProps = { post?: Post; project?: string; problem?: Pick<Problem, "_id" | "title">; kind: PostKind; topic?: PostTopic; language?: Language; body: string };

const toTags = (text: string) => text.split(",").map((tag) => tag.trim()).filter(Boolean);

function Editor({ post, problem, project, ...given }: EditorProps) {
  const [kind, setKind] = useState(given.kind);
  const [title, setTitle] = useState(post?.title ?? "");
  const [body, setBody] = useState(given.body);
  const [language, setLanguage] = useState(given.language);
  const [topic, setTopic] = useState(given.topic ?? "general");
  const [job, setJob] = useState(() => toDraft(post?.job));
  const [tags, setTags] = useState(post?.tags.join(", ") ?? "");
  const [isAnonymous, setIsAnonymous] = useState(false);
  const hasJob = kind === "general" && JOB_TOPICS.includes(topic);
  const { run, isBusy, error } = useAction();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const choose = (next: PostTopic) => {
    setTopic(next);
    // What was written stays
    if (body === "" || body === TOPICS[topic].template) setBody(TOPICS[next].template);
  };
  const save = () =>
    run(async () => {
      const fields = { title, body, tags: toTags(tags), ...(kind === "solution" && { language }), ...(hasJob && { job: toJob(topic, job) }) };
      const { id } = post ? await savePost(post.id, fields) : await createPost({ kind, problemId: problem?._id, ...(kind === "general" && { topic }), isAnonymous, project, ...fields });
      await forgetDiscussions(queryClient);
      navigate(`/discuss/${id}`, { replace: true });
    });
  return (
    <form
      className="card-box flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        save();
      }}
    >
      {problem && (
        <p>
          About <strong>{problemName(problem)}</strong>
        </p>
      )}
      {problem && !post && (
        <div className="join" role="group" aria-label="Kind of post">
          {(["question", "solution"] as const).map((value) => (
            <button key={value} type="button" className={`btn join-item btn-sm ${value === kind ? "btn-active" : ""}`} aria-pressed={value === kind} onClick={() => setKind(value)}>
              {KIND_NAMES[value]}
            </button>
          ))}
        </div>
      )}
      {kind === "general" && !post && !project && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label="What it is about">
          {(Object.keys(TOPICS) as PostTopic[]).filter((value) => value !== "project").map((value) => (
            <button key={value} type="button" className="topic-tile" aria-pressed={value === topic} onClick={() => choose(value)}>
              <Icon name={TOPICS[value].icon} />
              <span className="min-w-0">
                <b className="block">{TOPICS[value].name}</b>
                <span className="ws-muted block text-xs">{TOPICS[value].text}</span>
              </span>
            </button>
          ))}
        </div>
      )}
      {hasJob && <JobFields topic={topic} draft={job} onChange={setJob} />}
      <label className="flex flex-col gap-1">
        Title
        <input className="input input-bordered" autoFocus required maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>
      {kind === "solution" && (
        <label className="flex flex-col gap-1">
          Language
          <select className="select select-bordered" value={language ?? ""} onChange={(e) => setLanguage(Languages.find(({ value }) => value === e.target.value)?.value)}>
            {!post?.language && <option value="">Any</option>}
            {Languages.map(({ value, languageName }) => (
              <option key={value} value={value}>
                {languageName}
              </option>
            ))}
          </select>
        </label>
      )}
      <TextEditor label="Text" value={body} onChange={setBody} maxLength={MAX_POST_LENGTH} rows={14} />
      <label className="flex flex-col gap-1">
        Tags
        <input className="input input-bordered" maxLength={200} placeholder={kind === "solution" ? "Such as two pointers, dp" : "Such as graphs, system design"} value={tags} onChange={(e) => setTags(e.target.value)} />
        <span className="ws-muted text-xs">Up to {MAX_POST_TAGS}, with commas between them.</span>
      </label>
      {!post && !project && (
        <label className="ws-check">
          <input type="checkbox" className="checkbox checkbox-sm" checked={isAnonymous} onChange={(e) => setIsAnonymous(e.target.checked)} />
          Post without my name. Only moderators see it, if somebody reports the post.
        </label>
      )}
      <ErrorLine>{error}</ErrorLine>
      <div className="flex gap-2">
        <button className="btn btn-primary btn-sm" disabled={isBusy || !title.trim() || !body.trim() || toTags(tags).length > MAX_POST_TAGS}>
          {post ? "Save" : "Post"}
        </button>
        <button type="button" className="btn btn-sm" onClick={() => navigate(-1)}>
          Cancel
        </button>
      </div>
    </form>
  );
}

/** More backticks than anywhere in the code, so that it can't end early. */
function toCodeBlock(code: string) {
  const longest = Math.max(2, ...[...code.matchAll(/`+/g)].map(([ticks]) => ticks.length));
  const fence = "`".repeat(longest + 1);
  return `${fence}\n${code}\n${fence}`;
}

/** /discuss/new, with ?topic=, with ?project= to show one, or with ?problem= and ?submission= to start from. */
export function NewPostPage() {
  useTitle("New post");
  const user = useUser();
  const [searchParams] = useSearchParams();
  const problemId = searchParams.get("problem") ?? "";
  const submissionId = searchParams.get("submission") ?? "";
  const problem = useQuery({ ...problemQuery(problemId), enabled: problemId !== "" });
  const submission = useQuery({ ...submissionQuery(user?.id, submissionId), enabled: submissionId !== "" && user !== undefined });
  const failed = [problem, submission].find(({ error, data }) => error && !data);
  const isReady = (!problemId || problem.data) && (!submissionId || submission.data);
  const code = submission.data?.code;
  const project = searchParams.get("project") ?? undefined;
  const asked = POST_TOPICS.find((topic) => topic === searchParams.get("topic")) ?? "general";
  // That topic is only for projects, which are shown from their own page
  const topic = project ? "project" : asked === "project" ? "general" : asked;
  return (
    <main className="page page-text">
      <h1 className="mb-5">{project ? "Show your project" : "New post"}</h1>
      {failed ? (
        <Failure error={failed.error} onRetry={failed.refetch} />
      ) : isReady ? (
        <Editor
          problem={problem.data}
          project={project}
          kind={!problemId ? "general" : code !== undefined || searchParams.get("kind") === "solution" ? "solution" : "question"}
          topic={topic}
          language={submission.data?.language}
          body={code === undefined ? (problemId ? "" : TOPICS[topic].template) : `## Idea\n\n\n\n## Code\n\n${toCodeBlock(code)}\n`}
        />
      ) : (
        <Loading rows={6} />
      )}
      {!problemId && !project && (
        <p className="ws-muted mt-4 text-sm">
          To ask about a problem or share a solution, open the{" "}
          <Link className="link" to="/problems">
            problem
          </Link>{" "}
          and its Discuss or Solutions tab.
        </p>
      )}
    </main>
  );
}

export function EditPostPage() {
  useTitle("Edit post");
  const { id = "" } = useParams();
  const user = useUser();
  // Once: a new version in the background must not replace what is being written
  const { data, error, refetch, isFetchedAfterMount } = useQuery({ ...postQuery(user?.id, id), refetchOnMount: "always", refetchOnWindowFocus: false, refetchOnReconnect: false });
  return (
    <main className="page page-text">
      <h1 className="mb-5">Edit post</h1>
      {error ? (
        <Failure error={error} onRetry={refetch} />
      ) : !data || !isFetchedAfterMount ? (
        <Loading rows={6} />
      ) : data.authorId === user?.id && data.kind !== "thread" ? (
        <Editor key={id} post={data} problem={data.problem} kind={data.kind} topic={data.topic} language={data.language} body={data.body} />
      ) : (
        <Empty text="Only its author can change this post." />
      )}
    </main>
  );
}
