import { type AIFeedback, type Difficulty, type Draft } from "codedex-shared/contracts";
import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router";

import { createProblem, generateTests } from "../../api/admin";
import { AIDisclaimer, AIWaiting } from "../../components/AIFeedback";
import Dialog from "../../components/Dialog";
import DifficultyChip from "../../components/DifficultyChip";
import UserText from "../../components/UserText";
import { DIFFICULTIES } from "../../constants/Difficulties";
import useAction from "../../hooks/useAction";
import useAIFeedback from "../../hooks/useAIFeedback";
import { AskButton, Suggestions } from "./AIParts";
import { ErrorText } from "./parts";
import { toGenerators, toSuggestions } from "./suggestions";

function Preview({ draft }: { draft: Draft }) {
  const navigate = useNavigate();
  const { title, difficulty, tags, description, editorial, signature, solution } = draft;
  const [items, setItems] = useState(() => toSuggestions(draft.tests, 2));
  const { run, isBusy, error } = useAction();
  const create = () =>
    run(async () => {
      const { id, version } = await createProblem(title, { draft: { difficulty, tags, description, editorial, signature, solution } });
      const generators = toGenerators(items);
      // The draft is there by now. If its tests can't be made, they can still be added to it
      const hasTests = generators.length > 0 && (await generateTests(id, version, "PYTHON", generators).then(() => true, () => false));
      navigate(`/admin/problems/${id}${hasTests ? "" : "?tab=tests"}`);
    });
  return (
    <section aria-label="Draft" className="flex flex-col gap-4">
      <div className="card-box">
        <h3 className="flex flex-wrap items-center gap-2 !text-lg font-semibold">
          {title} <DifficultyChip difficulty={difficulty} />
          {tags.map((tag) => (
            <span key={tag} className="ws-chip">
              {tag}
            </span>
          ))}
        </h3>
        <UserText markdown={description} />
      </div>
      <details>
        <summary className="cursor-pointer font-medium">The solution in Python</summary>
        <pre className="ws-block mt-2 !whitespace-pre">{solution}</pre>
        <UserText markdown={editorial} />
      </details>
      <details>
        <summary className="cursor-pointer font-medium">{items.length} tests</summary>
        <p className="ws-muted my-2 text-sm">Python code that makes the inputs. The outputs come from the solution above.</p>
        <Suggestions items={items} onChange={setItems} />
      </details>
      <p className="text-sm">
        It becomes a draft that only you and the admins can see. Check whether the solution really does what the statement says: the tests take its answers as right. Make sure that it isn't a copy of a known problem, too. Like any other problem, it has to pass the checks before an admin can
        publish it.
      </p>
      <ErrorText>{error}</ErrorText>
      <button className="btn btn-primary btn-sm self-start" disabled={isBusy} onClick={create}>
        {isBusy && <span className="loading loading-spinner loading-xs" />}
        Use this draft
      </button>
    </section>
  );
}

const draftOf = (feedback: AIFeedback | null) => (feedback?.kind === "draft" && feedback.status === "DONE" ? feedback.content : undefined);

/** Starts a problem from a topic. */
function DraftDialog({ onClose }: { onClose: () => void }) {
  const ai = useAIFeedback({ kind: "draft" });
  const { feedback, isBusy, ask } = ai;
  const [topic, setTopic] = useState("");
  const [difficulty, setDifficulty] = useState<Difficulty>("easy");
  const draft = draftOf(feedback);
  const send = () => ask({ kind: "draft", topic: topic.trim(), difficulty });
  const onSubmit = (event: FormEvent) => event.preventDefault();
  return (
    <Dialog title="Draft a problem with AI" isWide onClose={onClose}>
      {isBusy ? (
        <AIWaiting what="writing a problem" />
      ) : (
        <>
          {draft && feedback && (
            <>
              <Preview key={feedback.id} draft={draft} />
              <AIDisclaimer model={feedback.model} note="A person has to check all of it." />
            </>
          )}
          <form className={`flex flex-col gap-4 ${draft ? "border-t border-base-300 pt-4" : ""}`} onSubmit={onSubmit}>
            <label className="flex flex-col gap-1">
              <span className="text-sm">{draft ? "Not what you want? Say what another one is about" : "What is it about?"}</span>
              <textarea className="textarea textarea-bordered" rows={2} maxLength={500} placeholder="Such as: a sliding window over the prices of a day" value={topic} onChange={(e) => setTopic(e.target.value)} />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-sm">Difficulty</span>
              <select className="select select-bordered select-sm" value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)}>
                {DIFFICULTIES.map(({ value, name }) => (
                  <option key={value} value={value}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <AskButton ai={ai} sends="This text goes" isMain={!draft} disabled={topic.trim().length < 3} onAsk={send}>
              {draft ? "Write another one" : "Write a draft"}
            </AskButton>
          </form>
        </>
      )}
    </Dialog>
  );
}

export default DraftDialog;
