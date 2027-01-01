import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MAX_STORY_PART_LENGTH, type SaveStory, type Story, STORY_PART_NAMES, STORY_PARTS, type StoryPart, storyToText } from "codedex-shared/contracts";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";

import { useUser } from "../../api/session";
import { createStory, deleteStory, forgetStories, saveStory, storyQuery } from "../../api/stories";
import Coaching from "../../components/Coaching";
import Dialog from "../../components/Dialog";
import { Failure, Loading } from "../../components/States";
import useAction from "../../hooks/useAction";
import useTitle from "../../hooks/useTitle";
import LinkedQuestions from "./LinkedQuestions";

const HINTS: Record<StoryPart, string> = {
  situation: "Where and when was it, and who was involved? Two sentences are enough.",
  task: "What was your part in it, and what was at stake?",
  action: "What did you do, step by step? Say \"I\" where it was you. This is the longest part.",
  result: "How did it end? With a number, or something else that can be checked.",
  learned: "What do you do differently since then?",
};
/** Most people speak about 130 words a minute. */
const WORDS_A_MINUTE = 130;
const TOO_LONG = 3;

const EMPTY: SaveStory = { title: "", problemIds: [], ...Object.fromEntries(STORY_PARTS.map((part) => [part, ""])) };
const ID = /^[0-9a-f]{24}$/;

const toSave = ({ title, problemIds, ...story }: Story): SaveStory => ({ title, problemIds, ...Object.fromEntries(STORY_PARTS.map((part) => [part, story[part]])) });

function Editor({ id, saved }: { id?: string; saved: SaveStory }) {
  const [story, setStory] = useState(saved);
  const [isDeleting, setIsDeleting] = useState(false);
  const { run, isBusy, error } = useAction();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const set = (changes: Partial<SaveStory>) => setStory({ ...story, ...changes });
  const isChanged = JSON.stringify(story) !== JSON.stringify(saved);

  // It can take an hour to write one
  useEffect(() => {
    if (!isChanged) return;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [isChanged]);

  const save = () =>
    run(async () => {
      const { id: savedId } = await (id ? saveStory(id, story) : createStory(story));
      await forgetStories(queryClient);
      if (!id) navigate(`/stories/${savedId}`, { replace: true });
    });
  const remove = () =>
    run(async () => {
      await deleteStory(id!);
      queryClient.removeQueries({ queryKey: ["stories", "one"] });
      forgetStories(queryClient);
      navigate("/stories");
    });

  const words = storyToText(story).split(/\s+/).filter(Boolean).length;
  const minutes = words / WORDS_A_MINUTE;
  return (
    <div className="flex flex-col gap-6">
      <section className="card-box flex flex-col gap-4" aria-label="Story">
        <label className="flex flex-col gap-1">
          Title
          <input className="input input-bordered" maxLength={100} placeholder="Such as: The release that came too late" value={story.title} onChange={(e) => set({ title: e.target.value })} />
        </label>
        {STORY_PARTS.map((part) => (
          <div key={part} className="flex flex-col gap-1">
            <label htmlFor={`story-${part}`}>{STORY_PART_NAMES[part]}</label>
            <p id={`hint-${part}`} className="ws-muted text-sm">
              {HINTS[part]}
            </p>
            <textarea
              id={`story-${part}`}
              aria-describedby={`hint-${part}`}
              className="textarea textarea-bordered"
              rows={part === "action" ? 7 : 3}
              maxLength={MAX_STORY_PART_LENGTH}
              value={story[part]}
              onChange={(e) => set({ [part]: e.target.value })}
            />
          </div>
        ))}
        {words > 0 && (
          <p className="ws-muted text-sm">
            {words} words, {minutes < 1 ? "less than a minute" : `about ${Math.round(minutes)} ${Math.round(minutes) === 1 ? "minute" : "minutes"}`} if you say it aloud.{minutes > TOO_LONG && " Try to get it below three."}
          </p>
        )}
      </section>

      <LinkedQuestions ids={story.problemIds ?? []} onChange={(problemIds) => set({ problemIds })} />

      {error && (
        <p role="alert" className="ws-bad">
          {error}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button className="btn btn-primary btn-sm" disabled={isBusy || !isChanged || !story.title.trim()} onClick={save}>
          Save
        </button>
        <span role="status" className="ws-muted text-sm">
          {isChanged ? "Not saved yet" : id && "Saved"}
        </span>
        {id && (
          <button className="btn btn-outline btn-error btn-sm ml-auto" onClick={() => setIsDeleting(true)}>
            Delete this story
          </button>
        )}
      </div>

      {id && <Coaching about={{ storyId: id }} question={{ kind: "story", storyId: id }} what="Your story goes" blocked={isChanged ? "Save it first." : undefined} />}

      {isDeleting && (
        <Dialog title="Delete this story?" onClose={() => setIsDeleting(false)}>
          <p>It can't be brought back. Answers you have already sent stay as they are.</p>
          <div className="flex justify-end gap-2">
            <button className="btn btn-sm" onClick={() => setIsDeleting(false)}>
              Keep it
            </button>
            <button className="btn btn-error btn-sm" disabled={isBusy} onClick={remove}>
              Delete
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

function SavedStory({ id }: { id: string }) {
  const { data, error, refetch } = useQuery({ ...storyQuery(useUser()?.id, id), refetchOnWindowFocus: false, refetchOnReconnect: false });
  if (data) return <Editor id={id} saved={toSave(data)} />;
  return error ? <Failure error={error} onRetry={refetch} /> : <Loading rows={6} />;
}

function StoryPage() {
  const { id } = useParams();
  const [params] = useSearchParams();
  useTitle(id ? "Your story" : "New story");
  // From the page of a question
  const problemId = params.get("for") ?? "";
  return (
    <main className="page page-text">
      <Link className="link text-sm" to="/stories">
        All stories
      </Link>
      <h1 className="mt-2">{id ? "Your story" : "New story"}</h1>
      <p className="ws-muted mb-5 mt-1">Situation, task, action, result: the STAR form keeps a story short and clear. Only you can read it.</p>
      {id ? <SavedStory key={id} id={id} /> : <Editor key="new" saved={{ ...EMPTY, problemIds: ID.test(problemId) ? [problemId] : [] }} />}
    </main>
  );
}

export default StoryPage;
