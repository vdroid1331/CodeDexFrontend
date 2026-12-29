import type { AdminContest } from "codedex-shared/contracts";
import { useState } from "react";

import { announce } from "../../../api/admin";
import { Empty } from "../../../components/States";
import useAction from "../../../hooks/useAction";
import { ErrorText, Time } from "../parts";
import type { UpdateContest } from "./ContestEditorPage";

/** Short messages to everyone in the contest. They can't be taken back. */
function Announcements({ contest: { id, phase, announcements }, update }: { contest: AdminContest; update: UpdateContest }) {
  const [text, setText] = useState("");
  const { run, isBusy, error } = useAction();
  return (
    <>
      {phase !== "finished" && (
        <form
          className="card-box admin-form mb-5"
          onSubmit={async (event) => {
            event.preventDefault();
            if (await run(() => update(() => announce(id, text)))) setText("");
          }}
        >
          <label className="flex flex-col gap-1">
            <span className="font-medium">New announcement</span>
            <span className="ws-muted text-sm">It shows up for everyone within half a minute, also above the problem they are solving. It can't be changed later.</span>
            <textarea className="textarea textarea-bordered" rows={2} required maxLength={500} value={text} onChange={(e) => setText(e.target.value)} />
          </label>
          <ErrorText>{error}</ErrorText>
          <button className="btn btn-primary btn-sm self-start" disabled={isBusy || !text.trim()}>
            Announce it
          </button>
        </form>
      )}
      {announcements.length === 0 ? (
        <Empty text="Nothing was announced." />
      ) : (
        <ul className="row-list">
          {announcements.map(({ text, at }) => (
            <li key={at} className="px-4 py-3 [overflow-wrap:anywhere]">
              <span className="ws-muted mr-3 text-sm">
                <Time date={at} />
              </span>
              {text}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export default Announcements;
