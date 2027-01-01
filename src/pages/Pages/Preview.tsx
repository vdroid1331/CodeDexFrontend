import { useEffect, useRef, useState } from "react";

import compile from "../../frame/compile";
import { type Page, SANDBOX, toDocument } from "../../frame/document";
import { type Log, newToken, readMessage } from "../../frame/runTests";
import { readSaved, save } from "../../utils/storage";

/** While somebody types, the page is drawn again after this time. */
const WAIT_MS = 600;
const ANSWER_MS = 4000;
/** Is there while a page starts. If it still is when CodeDex is opened, that page has stopped the whole tab */
const BUSY = "codedex.page.starting";

const WIDTHS = [
  { value: 0, name: "All the space" },
  { value: 360, name: "Phone, 360 px" },
  { value: 768, name: "Tablet, 768 px" },
  { value: 1200, name: "Big window, 1200 px" },
];

type Drawn = { html: string; token: string };

/** Shows the page of a user as it is now, in a frame that can't reach anything else. */
function Preview({ page }: { page: Page }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [drawn, setDrawn] = useState<Drawn | null>(null);
  const [logs, setLogs] = useState<Log[]>([]);
  const [width, setWidth] = useState(0);
  const [stopped, setStopped] = useState<string | null>(() => (readSaved(BUSY) ? "This page has stopped the browser the last time. Is there a loop that never ends?" : null));
  const isFirst = useRef(true);
  const { library, setup, files } = page;
  const { html, css, js } = files;
  const isPaused = stopped !== null;

  useEffect(() => {
    if (isPaused) return;
    let isOld = false;
    const draw = async () => {
      const compiled = await compile({ library, setup, files: { js } });
      if (isOld) return;
      setLogs([]);
      if ("error" in compiled) {
        setDrawn(null);
        setLogs([{ level: "error", text: compiled.error }]);
        return;
      }
      const token = newToken();
      save(BUSY, true);
      setDrawn({ token, html: toDocument({ library, setup, files: { html, css, js } }, { ...compiled, token }) });
    };
    const timer = setTimeout(draw, isFirst.current ? 0 : WAIT_MS);
    isFirst.current = false;
    return () => {
      isOld = true;
      clearTimeout(timer);
    };
  }, [library, setup, html, css, js, isPaused]);

  const token = drawn?.token;
  useEffect(() => {
    if (!token) return;
    const timer = setTimeout(() => {
      save(BUSY, null);
      setDrawn(null);
      setStopped("Your page doesn't answer. Is there a loop that never ends?");
    }, ANSWER_MS);
    const onMessage = (event: MessageEvent) => {
      const message = readMessage(event, frame.current, token);
      if (!message) return;
      if (message.type === "ready") {
        clearTimeout(timer);
        save(BUSY, null);
      }
      if (message.type === "error") setLogs((logs) => [...logs.slice(-99), { level: "error", text: message.text }]);
      if (message.type === "log") setLogs((logs) => [...logs.slice(-99), { level: message.level, text: message.text }]);
    };
    addEventListener("message", onMessage);
    return () => {
      clearTimeout(timer);
      removeEventListener("message", onMessage);
      save(BUSY, null);
    };
  }, [token]);

  return (
    <div className="flex h-full flex-col">
      <div className="ws-toolbar">
        <label className="ws-muted text-sm">
          Width{" "}
          <select className="ws-select" value={width} onChange={(e) => setWidth(Number(e.target.value))}>
            {WIDTHS.map(({ value, name }) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {stopped ? (
        <div className="p-5">
          <p role="alert" className="ws-bad mb-3">
            {stopped}
          </p>
          <button
            className="btn btn-sm"
            onClick={() => {
              isFirst.current = true;
              setStopped(null);
            }}
          >
            Draw it again
          </button>
        </div>
      ) : (
        <div className="page-frame">{drawn && <iframe key={drawn.token} ref={frame} title="Your page" sandbox={SANDBOX} srcDoc={drawn.html} style={{ width: width || "100%" }} />}</div>
      )}
      {logs.length > 0 && <Logs logs={logs} />}
    </div>
  );
}

/** What the page wrote with console.log, and its errors. */
export function Logs({ logs }: { logs: Log[] }) {
  return (
    <section className="page-logs" aria-label="Console">
      {logs.map(({ level, text }, i) => (
        <p key={i} className={level === "error" ? "ws-bad" : undefined}>
          {text}
        </p>
      ))}
    </section>
  );
}

export default Preview;
