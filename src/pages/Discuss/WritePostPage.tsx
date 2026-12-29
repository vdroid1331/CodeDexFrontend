import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type Language, MAX_POST_LENGTH, type Post, type PostKind } from "codedex-shared/contracts";
import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";

import type { Problem } from "../../api";
import { createPost, forgetDiscussions, postQuery, savePost } from "../../api/discussions";
import { problemQuery, submissionQuery } from "../../api/queries";
import { useUser } from "../../api/session";
import { KIND_NAMES } from "../../components/PostRows";
import { Empty, Failure, Loading } from "../../components/States";
import Languages from "../../constants/Languages";
import useAction from "../../hooks/useAction";
import useTitle from "../../hooks/useTitle";
import { ErrorLine, TextEditor } from "./parts";

type EditorProps = { post?: Post; problem?: Pick<Problem, "_id" | "title">; kind: PostKind; language?: Language; body: string };

function Editor({ post, problem, ...given }: EditorProps) {
  const [kind, setKind] = useState(given.kind);
  const [title, setTitle] = useState(post?.title ?? "");
  const [body, setBody] = useState(given.body);
  const [language, setLanguage] = useState(given.language);
  const { run, isBusy, error } = useAction();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const save = () =>
    run(async () => {
      const fields = { title, body, ...(kind === "solution" && { language }) };
      const { id } = post ? await savePost(post.id, fields) : await createPost({ kind, problemId: problem?._id, ...fields });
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
          About <strong>{problem.title}</strong>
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
      <ErrorLine>{error}</ErrorLine>
      <div className="flex gap-2">
        <button className="btn btn-primary btn-sm" disabled={isBusy || !title.trim() || !body.trim()}>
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

/** /discuss/new, with ?problem= and ?submission= to start from. */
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
  return (
    <main className="page">
      <h1 className="mb-5">New post</h1>
      {failed ? (
        <Failure error={failed.error} onRetry={failed.refetch} />
      ) : isReady ? (
        <Editor
          problem={problem.data}
          kind={!problemId ? "general" : code !== undefined || searchParams.get("kind") === "solution" ? "solution" : "question"}
          language={submission.data?.language}
          body={code === undefined ? "" : `## Idea\n\n\n\n## Code\n\n${toCodeBlock(code)}\n`}
        />
      ) : (
        <Loading rows={6} />
      )}
      {!problemId && (
        <p className="ws-muted mt-4 text-sm">
          For a question or solution, open the{" "}
          <Link className="link" to="/problems">
            problem
          </Link>{" "}
          and its Discuss tab.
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
    <main className="page">
      <h1 className="mb-5">Edit post</h1>
      {error ? (
        <Failure error={error} onRetry={refetch} />
      ) : !data || !isFetchedAfterMount ? (
        <Loading rows={6} />
      ) : data.authorId === user?.id ? (
        <Editor key={id} post={data} problem={data.problem} kind={data.kind} language={data.language} body={data.body} />
      ) : (
        <Empty text="Only its author can change this post." />
      )}
    </main>
  );
}
