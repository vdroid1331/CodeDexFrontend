import { type AdminProblem, type Language, type TestIdeas } from "codedex-shared/contracts";
import { useState } from "react";

import { generateTests } from "../../../api/admin";
import { AIDisclaimer, AIWaiting } from "../../../components/AIFeedback";
import Dialog from "../../../components/Dialog";
import useAction from "../../../hooks/useAction";
import useAIFeedback from "../../../hooks/useAIFeedback";
import { languageName, plural } from "../../../utils/format";
import { AskButton, Suggestions } from "../AIParts";
import { ErrorText } from "../parts";
import { toGenerators, toSuggestions } from "../suggestions";
import { solvedLanguages } from "./solvedLanguages";
import type { Update } from "./TestsTab";

function Ideas({ problem, ideas, update, onDone }: { problem: AdminProblem; ideas: TestIdeas; update: Update; onDone: () => void }) {
  const languages = solvedLanguages(problem);
  const [items, setItems] = useState(() => toSuggestions(ideas.tests));
  const [language, setLanguage] = useState<Language | undefined>(languages[0]);
  const { run, isBusy, error } = useAction();
  const generators = toGenerators(items);
  const add = async () => {
    if (await run(() => update((version) => generateTests(problem.id, version, language!, generators)))) onDone();
  };
  return (
    <>
      <p className="text-sm">
        Each one is Python code that makes one input{problem.content.signature ? ", by calling test() with the arguments of the method" : ", by printing it"}. Read it, and change or leave out what doesn't fit the constraints.
      </p>
      <Suggestions items={items} onChange={setItems} />
      <label className="flex flex-wrap items-center gap-2 text-sm">
        The expected outputs come from your solution in
        <select className="select select-bordered select-sm" value={language} onChange={(e) => setLanguage(e.target.value as Language)}>
          {languages.map((language) => (
            <option key={language} value={language}>
              {languageName(language)}
            </option>
          ))}
        </select>
      </label>
      <ErrorText>{error}</ErrorText>
      <button className="btn btn-primary btn-sm self-start" disabled={isBusy || !language || generators.length === 0} onClick={add}>
        Make {plural(generators.length, "test")}
      </button>
    </>
  );
}

/** Ideas for inputs from the AI. What the right outputs are, only the reference solution says. */
function SuggestDialog({ problem, update, onClose }: { problem: AdminProblem; update: Update; onClose: () => void }) {
  const ai = useAIFeedback({ problemId: problem.id, kind: "tests" });
  const { feedback, isBusy, ask } = ai;
  const ideas = feedback?.kind === "tests" && feedback.status === "DONE" ? feedback.content : undefined;
  const isSolved = solvedLanguages(problem).length > 0;
  return (
    <Dialog title="Suggest tests" isWide onClose={onClose}>
      {isBusy ? (
        <AIWaiting what="thinking about your problem" />
      ) : (
        <>
          {ideas ? (
            <>
              <Ideas key={feedback!.id} problem={problem} ideas={ideas} update={update} onDone={onClose} />
              <AIDisclaimer model={feedback!.model} note="Its code runs in the same sandbox as submissions." />
            </>
          ) : isSolved ? (
            <p>The AI suggests inputs that catch wrong and slow solutions. It doesn't decide what the right outputs are: your reference solution does.</p>
          ) : (
            <p className="ws-bad">Save a reference solution first. The expected outputs come from it.</p>
          )}
          <AskButton ai={ai} sends="The statement, some tests and a reference solution go" isMain={!ideas} disabled={!isSolved} onAsk={() => ask({ kind: "tests", problemId: problem.id })}>
            {ideas ? "Suggest others" : "Suggest tests"}
          </AskButton>
        </>
      )}
    </Dialog>
  );
}

export default SuggestDialog;
