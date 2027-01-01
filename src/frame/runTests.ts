import { PAGE_WIDTH, type PageTest } from "codedex-shared/contracts";

import compile from "./compile";
import { type Page, SANDBOX, toDocument } from "./document";

export type Log = { level: string; text: string };
export type TestResult = { isPassed: boolean; message?: string; logs: Log[] };

const MAX_MS = 8000;
const HEIGHT = 800;

export const newToken = () => crypto.getRandomValues(new Uint32Array(4)).join("-");

/** What a frame says. It runs the code of a user, so nothing about it is certain. */
export function readMessage(event: MessageEvent, frame: HTMLIFrameElement | null, token: string) {
  const { data, source } = event;
  if (!frame || source !== frame.contentWindow || typeof data !== "object" || data === null || data.token !== token) return null;
  const text = (value: unknown) => (typeof value === "string" ? value.slice(0, 2000) : undefined);
  return { type: text(data.type), text: text(data.text) ?? "", level: text(data.level) ?? "log", message: text(data.message) };
}

/** Each test has a frame of its own, so that none sees what another one left behind. */
function runTest(page: Page, test: PageTest, compiled: { code: string; libraries: string[] }, signal: AbortSignal) {
  return new Promise<TestResult>((resolve) => {
    const token = newToken();
    const logs: Log[] = [];
    const frame = document.createElement("iframe");
    frame.setAttribute("sandbox", SANDBOX);
    // Chrome lets other frames take the focus only if they may
    frame.allow = "focus-without-user-activation";
    frame.title = "Test";
    frame.tabIndex = -1;
    frame.setAttribute("aria-hidden", "true");
    // Browsers only draw what is on the screen, so it is there, but can't be seen
    frame.style.cssText = `position: fixed; top: 0; left: 0; z-index: -1; border: 0; opacity: 0; pointer-events: none; width: ${test.width ?? PAGE_WIDTH}px; height: ${HEIGHT}px; max-width: none;`;
    frame.srcdoc = toDocument(page, { ...compiled, token, test: test.code });

    const finish = (result: Omit<TestResult, "logs">) => {
      clearTimeout(timer);
      removeEventListener("message", onMessage);
      signal.removeEventListener("abort", stop);
      frame.remove();
      resolve({ ...result, logs });
    };
    const stop = () => finish({ isPassed: false, message: "Stopped" });
    const onMessage = (event: MessageEvent) => {
      const message = readMessage(event, frame, token);
      if (message?.type === "log" && logs.length < 100) logs.push({ level: message.level, text: message.text });
      if (message?.type === "result") finish({ isPassed: message.message === undefined, message: message.message });
    };
    const timer = setTimeout(() => finish({ isPassed: false, message: `It took more than ${MAX_MS / 1000} seconds. Is there a loop that never ends?` }), MAX_MS);
    addEventListener("message", onMessage);
    signal.addEventListener("abort", stop);
    document.body.append(frame);
  });
}

/** One after the other, since only one can have the focus. `onResult` hears about each. */
export default async function runTests(page: Page, tests: PageTest[], { signal, onResult }: { signal: AbortSignal; onResult?: (results: TestResult[]) => void }) {
  const compiled = await compile(page);
  const results: TestResult[] = [];
  const active = document.activeElement;
  for (const test of tests) {
    if (signal.aborted) break;
    results.push("error" in compiled ? { isPassed: false, message: compiled.error, logs: [] } : await runTest(page, test, compiled, signal));
    onResult?.([...results]);
    // A page that takes the focus shouldn't keep it from the editor
    if (active instanceof HTMLElement && document.activeElement !== active) active.focus({ preventScroll: true });
  }
  return results;
}
